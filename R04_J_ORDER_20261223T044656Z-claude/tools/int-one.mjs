// Run chosen API integration test files against a run-owned disposable database (same harness functions
// as scripts/verification/run-int-tests.mjs). Diagnostic only. Usage: node int-one.mjs <file...>
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const ROOT = 'F:/DineFlow';
const H = await import(pathToFileURL(`${ROOT}/scripts/verification/harness-lib.mjs`).href);
const runId = H.buildRunId();
const dbName = `dineflow_verify_diag_${H.toDbSuffix(runId)}`.slice(0, 58);
const dbUrl = `postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/${dbName}?schema=public`;
H.assertDisposableDatabaseTarget(dbUrl, { expectedDbName: dbName, expectedPort: '5435' });
const registry = new H.ResourceRegistry(runId);
let code = 0;
try {
  const proof = H.provisionOwnedDisposableDatabase({ registry, container: 'dineflow-postgres-test', user: 'dineflow_test', dbName, runId });
  const env = { ...process.env, DATABASE_URL: dbUrl, TEST_DATABASE_URL: dbUrl, DINEFLOW_VERIFY_RUN_ID: runId, DINEFLOW_VERIFY_OWNED_DB: dbName, DINEFLOW_DATASET: 'ramanam' };
  execSync('pnpm --filter @dineflow/api prisma:migrate:deploy', { cwd: ROOT, env, stdio: 'ignore' });
  execSync(`pnpm --filter @dineflow/api exec vitest run --no-file-parallelism ${process.argv.slice(2).join(' ')}`, { cwd: ROOT, env: { ...env, DINEFLOW_VERIFY_OWNERSHIP_SECRET: proof.secret }, stdio: 'inherit' });
} catch (err) {
  code = err.status || 1;
} finally {
  const cleanup = await registry.cleanupAll();
  console.log(`[int-one] db=${dbName} exit=${code} cleanupOk=${cleanup.ok}`);
  process.exit(code || (cleanup.ok ? 0 : 1));
}
