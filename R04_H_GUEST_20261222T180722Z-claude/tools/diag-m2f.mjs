// DIAGNOSTIC_ONLY reproduction of the official m2f_browser stage with full Playwright tracing.
// Same fixture recipe as scripts/verification/verify-m2f-ramanam.mjs (owned disposable DB via
// harness-lib, migrate + Ramanam seed, built dist served by nginx, API from apps/api/dist),
// but loopback-only listeners and bounded action timeouts to localize a hang. Not acceptance.
// Usage: node diag-m2f.mjs <label> [--root <repoDir>] [--grep <title>] [--full-proof]
import { execFileSync, execSync, spawn } from 'node:child_process';
import { closeSync, mkdirSync, openSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

const PKG = 'F:/DineFlow-Review-Packages/R04_H_GUEST_20261222T180722Z-claude';
const args = process.argv.slice(2);
const label = args[0];
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const ROOT = opt('--root') ?? 'F:/DineFlow';
const grep = opt('--grep');
const actionTimeout = Number(opt('--action-timeout') ?? 20000);
const latency = opt('--latency'); // e.g. 150-400
const apiPort = latency ? '3001' : '3000';
if (!label) throw new Error('label required');

const H = await import(pathToFileURL(`${ROOT}/scripts/verification/harness-lib.mjs`).href);
const RUN_ID = H.buildRunId();
const DB_NAME = `dineflow_verify_r04hg_${H.toDbSuffix(RUN_ID)}`.slice(0, 48);
const CONTAINER = `dineflow-r04hg-nginx-${H.toDbSuffix(RUN_ID)}`.slice(0, 60);
const DB_URL = `postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/${DB_NAME}?schema=public`;
const OUT = `${PKG}/evidence/diag/${label}-${RUN_ID}`;
const SHOTS = `${OUT}/screenshots`;
const DEMO_PASS = process.env.DEMO_STAFF_PASSWORD || 'DineFlowDemo!2026';
mkdirSync(SHOTS, { recursive: true });
const log = (s) => { const l = `${new Date().toISOString()} ${s}`; console.log(l); appendFileSync(`${OUT}/run.log`, `${l}\n`); };

const config = `${OUT}/playwright.diag.config.mjs`;
writeFileSync(config, `import { defineConfig } from '${pathToFileURL(`${ROOT}/node_modules/@playwright/test/index.mjs`).href}';
export default defineConfig({ testDir: '${opt('--testdir') ?? `${ROOT.replace(/\\/g, '/')}/tests/e2e`}', timeout: 30000,
  reporter: [['list'], ['json', { outputFile: '${OUT}/report.json' }]],
  use: { headless: true, trace: 'on', screenshot: 'on', actionTimeout: ${actionTimeout} } });
`);

H.assertDisposableDatabaseTarget(DB_URL, { expectedDbName: DB_NAME, expectedPort: '5435' });
const registry = new H.ResourceRegistry(RUN_ID);
let stageError = null;
let proof = null;
try {
  log(`run=${RUN_ID} db=${DB_NAME} root=${ROOT} head=${execFileSync('git', ['-C', ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()}`);
  H.provisionOwnedDisposableDatabase({ registry, container: 'dineflow-postgres-test', user: 'dineflow_test', dbName: DB_NAME, runId: RUN_ID });
  const env = { DATABASE_URL: DB_URL, DEMO_SEED_ENABLED: 'true', DEMO_STAFF_PASSWORD: DEMO_PASS, DINEFLOW_DATASET: 'ramanam' };
  execSync('pnpm --filter @dineflow/api prisma:migrate:deploy', { cwd: ROOT, env: { ...process.env, ...env }, stdio: 'ignore' });
  execSync('pnpm --filter @dineflow/api prisma:seed', { cwd: ROOT, env: { ...process.env, ...env }, stdio: 'ignore' });
  const ip = execFileSync('docker', ['run', '--rm', 'nginx:alpine', 'sh', '-lc', "getent ahostsv4 host.docker.internal | awk 'NR==1{print $1}'"], { encoding: 'utf8' }).trim();
  const confPath = `${OUT}/nginx-http.conf`;
  writeFileSync(confPath, readFileSync(path.join(ROOT, 'infrastructure/verification/nginx-http.conf.template'), 'utf8').replaceAll('__API_UPSTREAM__', `${ip}:3000`));
  const fd = openSync(`${OUT}/api.log`, 'a');
  const api = spawn('node', ['apps/api/dist/main.js'], { cwd: ROOT, env: { ...process.env, ...env, HOST: '127.0.0.1', PORT: apiPort, NODE_ENV: 'development', CORS_ORIGINS: 'http://127.0.0.1:8080', TRUST_PROXY: `loopback,${ip}` }, stdio: ['ignore', fd, fd] });
  closeSync(fd);
  registry.registerProcess('r04hg-api', api);
  if (latency) {
    const [mn, mx] = latency.split('-');
    const proxy = spawn('node', [`${PKG}/tools/latency-proxy.mjs`], { env: { ...process.env, LAT_MIN: mn, LAT_MAX: mx ?? mn }, stdio: 'ignore' });
    registry.registerProcess('r04hg-latency-proxy', proxy);
    log(`latency proxy ${mn}-${mx ?? mn}ms`);
  }
  const nginx = spawn('docker', ['run', '--rm', '--name', CONTAINER, '-p', '127.0.0.1:8080:80', '-v', `${confPath}:/etc/nginx/conf.d/default.conf:ro`, '-v', `${path.join(ROOT, 'apps/guest/dist')}:/usr/share/nginx/html/guest:ro`, '-v', `${path.join(ROOT, 'apps/operations/dist')}:/usr/share/nginx/html/ops:ro`, 'nginx:alpine'], { stdio: 'ignore' });
  registry.registerContainer(CONTAINER, nginx);
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    try { ready = (await fetch('http://127.0.0.1:8080/api/v1/health/ready')).ok && (await fetch('http://127.0.0.1:8080/ops/')).ok; } catch { /* wait */ }
    if (!ready) await new Promise((r) => setTimeout(r, 500));
  }
  if (!ready) throw new Error('runtime not ready');
  log('runtime ready');
  const grepArg = grep ? ` -g "${grep}"` : '';
  execSync(`pnpm exec playwright test m2f-exceptions-recovery-closure --config "${config}" --workers=1 --output="${OUT}/playwright-artifacts"${grepArg}`, {
    cwd: ROOT,
    env: { ...process.env, BASE_URL: 'http://127.0.0.1:8080', M2F_SHOT_DIR: SHOTS, DEMO_STAFF_PASSWORD: DEMO_PASS, VERIFY_DB_NAME: DB_NAME },
    stdio: 'inherit',
  });
} catch (err) {
  stageError = err;
  log(`FAILED: ${err instanceof Error ? err.message.split('\n')[0] : String(err)}`);
} finally {
  // Snapshot final DB state before the owned DB is dropped.
  try {
    const q = `SELECT json_build_object(
      'sessions', (SELECT json_agg(x) FROM (SELECT rt.table_number t, ds.status, ds.closure_outcome o, ds.version v FROM dining_sessions ds JOIN restaurant_tables rt ON rt.id=ds.table_id ORDER BY ds.opened_at) x),
      'bills', (SELECT json_agg(x) FROM (SELECT rt.table_number t, b.status, b.total_minor::text total, b.version v FROM bills b JOIN dining_sessions ds ON ds.id=b.session_id JOIN restaurant_tables rt ON rt.id=ds.table_id ORDER BY ds.opened_at) x),
      'requests', (SELECT json_agg(x) FROM (SELECT rt.table_number t, sr.request_type, sr.status, sr.version v FROM service_requests sr JOIN dining_sessions ds ON ds.id=sr.session_id JOIN restaurant_tables rt ON rt.id=ds.table_id ORDER BY sr.created_at) x),
      'lines', (SELECT json_agg(x) FROM (SELECT rt.table_number t, oi.name_snapshot, (oi.cancelled_at IS NOT NULL) cancelled, kt.status kitchen, kt.is_blocked FROM order_items oi JOIN orders o ON o.id=oi.order_id JOIN dining_sessions ds ON ds.id=o.session_id JOIN restaurant_tables rt ON rt.id=ds.table_id LEFT JOIN kitchen_tasks kt ON kt.order_item_id=oi.id ORDER BY o.created_at) x),
      'payments', (SELECT json_agg(x) FROM (SELECT status, amount_minor::text amt, method FROM payments ORDER BY recorded_at) x));`;
    proof = execFileSync('docker', ['exec', '-i', 'dineflow-postgres-test', 'psql', '-U', 'dineflow_test', '-d', DB_NAME, '-t', '-A', '-v', 'ON_ERROR_STOP=1'], { input: q, encoding: 'utf8' }).trim();
  } catch (e) { proof = JSON.stringify({ error: String(e.stderr ?? e.message).slice(0, 300) }); }
  writeFileSync(`${OUT}/db-final.json`, proof ?? 'null');
  const cleanup = await registry.cleanupAll();
  writeFileSync(`${OUT}/manifest.json`, JSON.stringify({ scope: 'DIAGNOSTIC_ONLY', acceptanceEligible: false, runId: RUN_ID, root: ROOT, database: DB_NAME, grep, actionTimeout, latency, status: stageError ? 'FAIL' : 'PASS', cleanup }, null, 2));
  log(`status=${stageError ? 'FAIL' : 'PASS'} cleanupOk=${cleanup.ok} out=${OUT}`);
  process.exit(stageError ? 1 : 0);
}
