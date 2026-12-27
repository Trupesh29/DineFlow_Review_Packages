import { execFileSync, execSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  assertDisposableDatabaseTarget,
  buildRunId,
  provisionOwnedDisposableDatabase,
  ResourceRegistry,
  toDbSuffix,
} from '../../../../scripts/verification/harness-lib.mjs';

const probeDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(probeDir, '../../../..');
const RUN_ID = buildRunId();
const DB_NAME = `dineflow_verify_m2fr_${toDbSuffix(RUN_ID)}`.slice(0, 48);
const CONTAINER_NAME = `dineflow-m2f-stale-${toDbSuffix(RUN_ID)}`.slice(0, 48);
const EVIDENCE_DIR = path.join(root, 'docs/milestones/M2F_FINAL_INDEPENDENT_CLOSURE/evidence');
const SCREENSHOT_DIR = path.join(root, 'docs/milestones/M2F_FINAL_INDEPENDENT_CLOSURE/screenshots');
const DB_URL = (() => {
  const source = readFileSync(path.join(root, 'scripts/verification/verify-m2f-ramanam.mjs'), 'utf8');
  const line = source.split(/\r?\n/).find((entry) => entry.startsWith('const DB_URL = '));
  const literal = line?.slice('const DB_URL = '.length).replace(/;\s*$/, '').trim();
  const quote = literal?.[0];
  if (!literal || !['\'', '"', '`'].includes(quote) || literal.at(-1) !== quote) {
    throw new Error('Could not locate the committed M2F database URL template.');
  }
  const url = new URL(literal.slice(1, -1));
  url.pathname = `/${DB_NAME}`;
  return url.toString();
})();
const appScript = readFileSync(path.join(root, 'scripts/verification/verify-m2f-ramanam.mjs'), 'utf8');
const passwordMatch = appScript.match(/^const DEMO_PASS = process\.env\.DEMO_STAFF_PASSWORD \|\| '([^']+)';$/m);
if (!passwordMatch) throw new Error('Could not locate the committed M2F demo-seed password source.');
const DEMO_PASS = process.env.DEMO_STAFF_PASSWORD || passwordMatch[1];
const CONF_PATH = path.join(EVIDENCE_DIR, `nginx-stale-${RUN_ID}.conf`);
const RESULT_PATH = path.join(EVIDENCE_DIR, `stale-close-result-${RUN_ID}.json`);
const SHOT_PATH = path.join(SCREENSHOT_DIR, `stale-close-family-b-overwritten-${RUN_ID}.png`);
const HISTORICAL_SHOT_PATH = path.join(SCREENSHOT_DIR, `historical-unpaid-manager-ui-${RUN_ID}.png`);
const HISTORICAL_SETTLED_SHOT_PATH = path.join(SCREENSHOT_DIR, `historical-settled-manager-ui-${RUN_ID}.png`);
const HISTORICAL_RESULT_PATH = path.join(EVIDENCE_DIR, `historical-settlement-result-${RUN_ID}.json`);
const PLAYWRIGHT_OUTPUT = path.join(EVIDENCE_DIR, `stale-close-playwright-${RUN_ID}`);
const registry = new ResourceRegistry(RUN_ID);
let apiProc;
let nginxProc;
let testOutput = '';
let testStatus = 'NOT_RUN';
let databaseProof = null;
let stageError = null;

function runDocker(args, encoding = 'utf8') {
  return execFileSync('docker', args, { encoding, stdio: ['ignore', 'pipe', 'pipe'] });
}

function assertPortFree(port) {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => server.close((error) => error ? reject(error) : resolve()));
  });
}

async function waitForHttp(url, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // API and nginx are being started by this run.
    }
    await new Promise((resolve) => setTimeout(resolve, 350));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function sanitizedLines(text) {
  return String(text)
    .replace(/postgres(?:ql)?:\/\/[^\s@]+@/gi, 'postgresql://<redacted>@')
    .replaceAll(DEMO_PASS, '[REDACTED DEMO PASSWORD]')
    .split(/\r?\n/)
    .filter((line) => /passed|failed|error|timeout|stale-close-mutation|reproduction/i.test(line))
    .slice(-30);
}

async function main() {
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
  mkdirSync(PLAYWRIGHT_OUTPUT, { recursive: true });
  assertDisposableDatabaseTarget(DB_URL, { expectedDbName: DB_NAME, expectedPort: '5435' });
  await assertPortFree(3000);
  await assertPortFree(8080);

  try {
    provisionOwnedDisposableDatabase({
      registry,
      container: 'dineflow-postgres-test',
      user: 'dineflow_test',
      dbName: DB_NAME,
      runId: RUN_ID,
    });
    const appEnv = {
      DATABASE_URL: DB_URL,
      DEMO_SEED_ENABLED: 'true',
      DEMO_STAFF_PASSWORD: DEMO_PASS,
      DINEFLOW_DATASET: 'ramanam',
    };
    execSync('pnpm.cmd --filter @dineflow/api prisma:migrate:deploy', {
      cwd: root, env: { ...process.env, ...appEnv }, stdio: 'pipe', timeout: 120_000,
    });
    execSync('pnpm.cmd --filter @dineflow/api prisma:seed', {
      cwd: root, env: { ...process.env, ...appEnv }, stdio: 'pipe', timeout: 120_000,
    });

    const upstreamIp = runDocker([
      'run', '--rm', 'nginx:alpine', 'sh', '-lc', "getent ahostsv4 host.docker.internal | awk 'NR==1{print $1}'",
    ]).trim();
    const nginxTemplate = readFileSync(path.join(root, 'infrastructure/verification/nginx-http.conf.template'), 'utf8');
    writeFileSync(CONF_PATH, nginxTemplate.replaceAll('__API_UPSTREAM__', `${upstreamIp}:3000`), 'utf8');

    apiProc = spawn('node', ['apps/api/dist/main.js'], {
      cwd: root,
      env: {
        ...process.env,
        ...appEnv,
        HOST: '0.0.0.0',
        PORT: '3000',
        NODE_ENV: 'development',
        CORS_ORIGINS: 'http://127.0.0.1:8080',
        TRUST_PROXY: `loopback,${upstreamIp}`,
      },
      stdio: 'ignore',
    });
    registry.registerProcess('m2f-stale-close-api', apiProc);
    nginxProc = spawn('docker', [
      'run', '--rm', '--name', CONTAINER_NAME, '-p', '8080:80',
      '-v', `${CONF_PATH}:/etc/nginx/conf.d/default.conf:ro`,
      '-v', `${path.join(root, 'apps/guest/dist')}:/usr/share/nginx/html/guest:ro`,
      '-v', `${path.join(root, 'apps/operations/dist')}:/usr/share/nginx/html/ops:ro`,
      'nginx:alpine',
    ], { cwd: root, stdio: 'ignore' });
    registry.registerContainer(CONTAINER_NAME);
    registry.registerProcess('m2f-stale-close-nginx', nginxProc);

    await waitForHttp('http://127.0.0.1:8080/api/v1/health/ready');
    await waitForHttp('http://127.0.0.1:8080/ops/');
    try {
      testOutput = execSync(
        `pnpm.cmd exec playwright test --config "${path.join(probeDir, 'playwright.stale-close.config.mjs')}" --workers=1 --output="${PLAYWRIGHT_OUTPUT}"`,
        {
          cwd: root,
          env: {
            ...process.env,
            BASE_URL: 'http://127.0.0.1:8080',
            DEMO_STAFF_PASSWORD: DEMO_PASS,
            M2F_STALE_SHOT: SHOT_PATH,
            M2F_STALE_RESULT: RESULT_PATH,
            M2F_HISTORICAL_SHOT: HISTORICAL_SHOT_PATH,
            M2F_HISTORICAL_SETTLED_SHOT: HISTORICAL_SETTLED_SHOT_PATH,
            M2F_HISTORICAL_RESULT: HISTORICAL_RESULT_PATH,
          },
          encoding: 'utf8',
          stdio: 'pipe',
          timeout: 360_000,
        },
      );
      testStatus = 'PASS_REPRODUCED';
    } catch (error) {
      testStatus = `FAIL_${error.status ?? error.code ?? 'UNKNOWN'}`;
      testOutput = `${error.stdout ?? ''}\n${error.stderr ?? ''}`;
      throw error;
    }

    const proofSql = `SELECT json_build_object(
      'table_number', rt.table_number,
      'table_status', rt.operational_status,
      'table_version', rt.version,
      'session_id', ds.id,
      'session_status', ds.status,
      'session_version', ds.version,
      'closure_outcome', ds.closure_outcome,
      'bill_id', b.id,
      'bill_status', b.status,
      'bill_total_minor', b.total_minor::text,
      'current_revision_id', b.current_revision_id,
      'revisions', (SELECT json_agg(json_build_object('id', br.id, 'bill_id', br.bill_id, 'revision_number', br.revision_number, 'status', br.status, 'total_minor', br.total_minor::text) ORDER BY br.revision_number) FROM bill_revisions br WHERE br.bill_id=b.id),
      'payments', (SELECT json_agg(json_build_object('id', p.id, 'bill_id', p.bill_id, 'bill_revision_id', p.bill_revision_id, 'status', p.status, 'amount_minor', p.amount_minor::text, 'method', p.method) ORDER BY p.recorded_at) FROM payments p WHERE p.bill_id=b.id),
      'receipts', (SELECT json_agg(json_build_object('id', r.id, 'bill_id', r.bill_id, 'payment_id', r.payment_id, 'status', r.status) ORDER BY r.issued_at) FROM receipts r WHERE r.bill_id=b.id)
    ) FROM restaurant_tables rt JOIN dining_sessions ds ON ds.table_id=rt.id JOIN bills b ON b.session_id=ds.id
      WHERE rt.table_number='T3' ORDER BY ds.created_at DESC LIMIT 1;`;
    databaseProof = JSON.parse(runDocker(['exec', 'dineflow-postgres-test', 'psql', '-U', 'dineflow_test', '-d', DB_NAME, '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-c', proofSql]).trim());
    if (databaseProof.table_status !== 'CLEANING' || databaseProof.session_status !== 'CLOSED' || databaseProof.closure_outcome !== 'UNPAID_EXCEPTION' || databaseProof.bill_status !== 'SETTLED') {
      throw new Error(`Unexpected final T3 database state: ${JSON.stringify(databaseProof)}`);
    }
  } catch (error) {
    stageError = error instanceof Error ? error.message : String(error);
  } finally {
    if (apiProc && apiProc.exitCode === null && apiProc.signalCode === null) {
      try { apiProc.kill('SIGTERM'); } catch {}
    }
    if (nginxProc && nginxProc.exitCode === null && nginxProc.signalCode === null) {
      try { nginxProc.kill('SIGTERM'); } catch {}
    }
  }
}

await main();
const cleanup = await registry.cleanupAll();
const browserResult = (() => {
  try { return JSON.parse(readFileSync(RESULT_PATH, 'utf8')); }
  catch { return null; }
})();
const historicalBrowserResult = (() => {
  try { return JSON.parse(readFileSync(HISTORICAL_RESULT_PATH, 'utf8')); }
  catch { return null; }
})();
const manifest = {
  runId: RUN_ID,
  gitSha: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
  dataset: 'ramanam',
  database: DB_NAME,
  target: 'run-owned disposable M2F reproduction database on test server port 5435',
  browserTestStatus: testStatus,
  browserResult,
  historicalBrowserResult,
  testOutput: sanitizedLines(testOutput),
  actualDatabaseProof: databaseProof,
  cleanup,
  stageError: stageError ? String(stageError).replace(/postgres(?:ql)?:\/\/[^\s@]+@/gi, 'postgresql://<redacted>@').replaceAll(DEMO_PASS, '[REDACTED DEMO PASSWORD]') : null,
};
const manifestPath = path.join(EVIDENCE_DIR, `stale-close-run-${RUN_ID}.json`);
writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(JSON.stringify(manifest, null, 2));
if (stageError || !cleanup.ok || testStatus !== 'PASS_REPRODUCED') process.exitCode = 1;
