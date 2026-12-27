import { execFileSync, execSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildRunId,
  provisionOwnedDisposableDatabase,
  ResourceRegistry,
  toDbSuffix,
} from '../../../../scripts/verification/harness-lib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const runId = buildRunId();
const dbName = `dineflow_verify_m2fx_${toDbSuffix(runId)}`.slice(0, 48);
const dbUrl = `postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/${dbName}?schema=public`;
const port = 3041;
const baseUrl = `http://127.0.0.1:${port}/api/v1`;
const evidenceDir = path.join(root, 'docs', 'milestones', 'M2F_INDEPENDENT_ACCEPTANCE', 'evidence', `A06-${runId}`);
const password = process.env.DEMO_STAFF_PASSWORD || 'DineFlowDemo!2026';
const env = {
  ...process.env,
  DATABASE_URL: dbUrl,
  DEMO_SEED_ENABLED: 'true',
  DEMO_STAFF_PASSWORD: password,
  DINEFLOW_DATASET: 'ramanam',
};

function run(command) {
  execSync(command, { cwd: root, env, stdio: 'inherit' });
}

function sql(query) {
  return execFileSync('docker', [
    'exec', 'dineflow-postgres-test', 'psql', '-U', 'dineflow_test', '-d', dbName, '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-c', query,
  ], { encoding: 'utf8' }).trim();
}

async function login(email) {
  const response = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ login: email, password }),
  });
  const body = await response.json();
  if (response.status !== 200) throw new Error(`Login failed for ${email}: HTTP ${response.status}`);
  const cookie = (response.headers.getSetCookie?.() ?? [])
    .map((entry) => entry.split(';')[0])
    .find((entry) => entry.startsWith('df_staff_session='));
  if (!cookie) throw new Error('Staff login did not issue its session cookie.');
  return { cookie, csrf: body.csrfToken };
}

async function main() {
  mkdirSync(evidenceDir, { recursive: true });
  const registry = new ResourceRegistry(runId);
  let stageError = null;
  let result = null;
  try {
    provisionOwnedDisposableDatabase({ registry, container: 'dineflow-postgres-test', user: 'dineflow_test', dbName, runId });
    run('pnpm --filter @dineflow/api prisma:migrate:deploy');
    run('pnpm --filter @dineflow/api prisma:seed');

    const api = spawn('node', ['apps/api/dist/main.js'], {
      cwd: root,
      env: { ...env, HOST: '127.0.0.1', PORT: String(port), NODE_ENV: 'development', TRUST_PROXY: 'false' },
      stdio: 'ignore',
    });
    registry.registerProcess('m2f-a06-api', api);
    let ready = false;
    for (let attempt = 0; attempt < 60; attempt += 1) {
      try {
        if ((await fetch(`${baseUrl}/health/ready`)).ok) { ready = true; break; }
      } catch { /* process is still starting */ }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    if (!ready) throw new Error('API readiness did not succeed on the probe port.');

    const waiter = await login('waiter@ramanam.demo');
    const floorResponse = await fetch(`${baseUrl}/staff/floor`, { headers: { cookie: waiter.cookie } });
    if (!floorResponse.ok) throw new Error(`Waiter floor failed: HTTP ${floorResponse.status}`);
    const floor = await floorResponse.json();
    const waiterId = floor.waiters[0]?.id;
    const availableTables = ['T1', 'T2'].map((number) => floor.tables.find((table) => table.tableNumber === number && table.operationalStatus === 'AVAILABLE'));
    if (!waiterId || availableTables.some((table) => !table)) throw new Error('Eligible waiter or disposable probe tables unavailable.');

    const menuItemId = sql("SELECT id FROM menu_items WHERE restaurant_id=(SELECT id FROM restaurants WHERE slug='ramanam') AND name='Masala Dosa' LIMIT 1");
    const sessionIds = [];
    for (const table of availableTables) {
      const open = await fetch(`${baseUrl}/staff/sessions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
        body: JSON.stringify({ tableId: table.id, guestCount: 2, primaryWaiterId: waiterId }),
      });
      const session = await open.json();
      if (open.status !== 201) throw new Error(`Could not open probe visit: HTTP ${open.status}`);
      const order = await fetch(`${baseUrl}/staff/sessions/${session.id}/pos-orders`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: waiter.cookie,
          'x-csrf-token': waiter.csrf,
          'idempotency-key': crypto.randomUUID(),
        },
        body: JSON.stringify({ items: [{ menuItemId, quantity: 1, modifierOptionIds: [] }] }),
      });
      if (order.status !== 201) throw new Error(`Could not create probe BillItem: HTTP ${order.status}`);
      sessionIds.push(session.id);
    }

    const quote = (value) => `'${value.replaceAll("'", "''")}'`;
    const details = sql(`SELECT
      (SELECT restaurant_id FROM bills WHERE session_id=${quote(sessionIds[0])}) || '|' ||
      (SELECT id FROM bills WHERE session_id=${quote(sessionIds[0])}) || '|' ||
      (SELECT id FROM bill_items WHERE bill_id=(SELECT id FROM bills WHERE session_id=${quote(sessionIds[1])}) LIMIT 1) || '|' ||
      (SELECT id FROM users WHERE login='manager@ramanam.demo')`);
    const [restaurantId, billA, itemFromBillB, managerId] = details.split('|');
    if (![restaurantId, billA, itemFromBillB, managerId].every(Boolean)) throw new Error('Could not resolve distinct same-restaurant Bill and BillItem identifiers.');

    const insertedOutput = sql(`INSERT INTO bill_adjustments
      (id, restaurant_id, bill_id, bill_item_id, adjustment_type, amount_minor, reason, adjusted_by_user_id)
      VALUES (gen_random_uuid()::text, ${quote(restaurantId)}, ${quote(billA)}, ${quote(itemFromBillB)},
      'SERVED_WAIVER', 1, 'Independent cross-bill relationship probe', ${quote(managerId)});
      SELECT count(*) FROM bill_adjustments ba JOIN bill_items bi ON bi.id=ba.bill_item_id
      WHERE ba.bill_id=${quote(billA)} AND bi.bill_id<>ba.bill_id;`);
    const inserted = insertedOutput.split(/\r?\n/).at(-1);

    result = {
      runId,
      database: dbName,
      dataset: 'ramanam',
      source: 'Two actual Ramanam POS visits on T1/T2 in this disposable database',
      probe: 'SQL insert BillAdjustment(bill_id from T1, bill_item_id from T2, same restaurant, positive amount)',
      crossBillRowsInserted: Number(inserted),
      reproduced: Number(inserted) === 1,
    };
    if (!result.reproduced) throw new Error(`Cross-bill reference probe did not reproduce: ${JSON.stringify(result)}`);
  } catch (error) {
    stageError = error;
  } finally {
    const cleanup = await registry.cleanupAll();
    const finalStatus = !stageError && cleanup.ok && result?.reproduced ? 'REPRODUCED' : 'INCOMPLETE';
    const evidence = { ...result, runId, cleanup, finalStatus, error: stageError instanceof Error ? stageError.message : null };
    writeFileSync(path.join(evidenceDir, 'result.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
    console.log(JSON.stringify(evidence, null, 2));
    if (stageError || !cleanup.ok || finalStatus !== 'REPRODUCED') process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack : String(error));
  process.exitCode = 1;
});
