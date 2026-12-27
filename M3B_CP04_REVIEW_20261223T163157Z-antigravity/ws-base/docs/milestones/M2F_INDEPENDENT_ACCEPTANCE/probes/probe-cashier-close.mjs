import { execFileSync, execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import {
  buildRunId,
  provisionOwnedDisposableDatabase,
  ResourceRegistry,
  toDbSuffix,
} from '../../../../scripts/verification/harness-lib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const runId = buildRunId();
const suffix = toDbSuffix(runId);
const dbName = `dineflow_verify_m2fa_${suffix}`.slice(0, 48);
const dbUrl = `postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/${dbName}?schema=public`;
const port = 3040;
const baseUrl = `http://127.0.0.1:${port}/api/v1`;
const evidenceDir = path.join(root, 'docs', 'milestones', 'M2F_INDEPENDENT_ACCEPTANCE', 'evidence', `A02-${runId}`);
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

function sessionCookie(response) {
  const cookies = response.headers.getSetCookie?.() ?? [];
  const cookie = cookies.map((entry) => entry.split(';')[0]).find((entry) => entry.startsWith('df_staff_session='));
  if (!cookie) throw new Error('Staff login did not issue the session cookie.');
  return cookie;
}

async function login(email) {
  const response = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ login: email, password }),
  });
  const body = await response.json();
  if (response.status !== 200) throw new Error(`Login failed for ${email}: HTTP ${response.status}`);
  return { cookie: sessionCookie(response), csrf: body.csrfToken };
}

async function main() {
  mkdirSync(evidenceDir, { recursive: true });
  const registry = new ResourceRegistry(runId);
  let stageError = null;
  let result = null;
  try {
    provisionOwnedDisposableDatabase({
      registry,
      container: 'dineflow-postgres-test',
      user: 'dineflow_test',
      dbName,
      runId,
    });
    run('pnpm --filter @dineflow/api prisma:migrate:deploy');
    run('pnpm --filter @dineflow/api prisma:seed');

    const api = spawn('node', ['apps/api/dist/main.js'], {
      cwd: root,
      env: { ...env, HOST: '127.0.0.1', PORT: String(port), NODE_ENV: 'development', TRUST_PROXY: 'false' },
      stdio: 'ignore',
    });
    registry.registerProcess('m2f-a02-api', api);

    let ready = false;
    for (let attempt = 0; attempt < 60; attempt += 1) {
      try {
        const health = await fetch(`${baseUrl}/health/ready`);
        if (health.ok) {
          ready = true;
          break;
        }
      } catch {
        // The process is still starting.
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    if (!ready) throw new Error('API readiness did not succeed on the probe port.');

    const waiter = await login('waiter@ramanam.demo');
    const cashier = await login('cashier@ramanam.demo');
    const floorResponse = await fetch(`${baseUrl}/staff/floor`, { headers: { cookie: waiter.cookie } });
    if (!floorResponse.ok) throw new Error(`Waiter floor failed: HTTP ${floorResponse.status}`);
    const floor = await floorResponse.json();
    const table = floor.tables.find((item) => item.tableNumber === 'T1' && item.operationalStatus === 'AVAILABLE');
    const primaryWaiter = floor.waiters[0];
    if (!table || !primaryWaiter) throw new Error('No eligible Ramanam T1/waiter was found.');

    const openResponse = await fetch(`${baseUrl}/staff/sessions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ tableId: table.id, guestCount: 2, primaryWaiterId: primaryWaiter.id }),
    });
    const opened = await openResponse.json();
    if (openResponse.status !== 201) throw new Error(`Could not open empty Ramanam visit: HTTP ${openResponse.status}`);

    const closeResponse = await fetch(`${baseUrl}/staff/sessions/${opened.id}/close`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
      body: JSON.stringify({
        departureConfirmed: true,
        outcome: 'NO_CHARGE',
        expectedVersion: opened.version,
      }),
    });
    const closeBody = await closeResponse.json();
    const dbRow = execFileSync('docker', [
      'exec', 'dineflow-postgres-test', 'psql', '-U', 'dineflow_test', '-d', dbName, '-t', '-A', '-v', 'ON_ERROR_STOP=1',
      '-c', `SELECT ds.status || '|' || ds.closure_outcome || '|' || rt.operational_status || '|' || b.status FROM dining_sessions ds JOIN restaurant_tables rt ON rt.id=ds.table_id JOIN bills b ON b.session_id=ds.id WHERE ds.id='${opened.id}';`,
    ], { encoding: 'utf8' }).trim();

    result = {
      runId,
      database: dbName,
      dataset: 'ramanam',
      request: 'Cashier POST /staff/sessions/:id/close (NO_CHARGE), no guest orders or charges',
      httpStatus: closeResponse.status,
      responseClosureOutcome: closeBody.closureOutcome ?? null,
      responseTableStatus: closeBody.tableOperationalStatus ?? null,
      persistedSessionClosureTableBill: dbRow,
      reproduced: closeResponse.status === 200 && dbRow.startsWith('CLOSED|NO_CHARGE|CLEANING|'),
    };
    if (!result.reproduced) throw new Error(`Cashier NO_CHARGE closure did not reproduce; observed ${JSON.stringify(result)}`);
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

import { spawn } from 'node:child_process';
main().catch((error) => {
  console.error(error instanceof Error ? error.stack : String(error));
  process.exitCode = 1;
});
