import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildRunId,
  provisionOwnedDisposableDatabase,
  ResourceRegistry,
  toDbSuffix,
} from '../../../../scripts/verification/harness-lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const PACKAGE = path.join(ROOT, 'docs/milestones/M2F_PHASE3_ACCEPTANCE_20261217');
const candidateSha = execSync('git rev-parse HEAD', { cwd: ROOT, encoding: 'utf8' }).trim();
const runId = buildRunId();
const dbName = `dineflow_verify_m2fd_${toDbSuffix(runId).slice(0, 22)}`;
const runDir = path.join(PACKAGE, 'evidence', 'm2d-live-revocation', runId);
const registry = new ResourceRegistry(runId);
const result = { runId, database: dbName, candidateSha, migrationExitCode: null, testExitCode: null, cleanup: null, databaseAbsentAfterCleanup: false, secretsRecorded: false };
let failure;

if (existsSync(runDir)) throw new Error(`Refusing to overwrite evidence directory ${runDir}`);
mkdirSync(runDir, { recursive: true });

function run(command, env, logPath, key) {
  try {
    const output = execSync(command, { cwd: ROOT, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 32 * 1024 * 1024 });
    writeFileSync(logPath, output, { flag: 'wx' });
    result[key] = 0;
  } catch (error) {
    writeFileSync(logPath, `${error.stdout?.toString?.() ?? ''}${error.stderr?.toString?.() ?? ''}`, { flag: 'wx' });
    result[key] = Number.isInteger(error.status) ? error.status : 1;
  }
  return result[key];
}

try {
  const proof = provisionOwnedDisposableDatabase({ registry, container: 'dineflow-postgres-test', user: 'dineflow_test', dbName, runId });
  const databaseUrl = `postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/${dbName}?schema=public`;
  const env = {
    ...process.env,
    NODE_ENV: 'test',
    DATABASE_URL: databaseUrl,
    TEST_DATABASE_URL: databaseUrl,
    DINEFLOW_VERIFY_RUN_ID: runId,
    DINEFLOW_VERIFY_OWNED_DB: dbName,
    DINEFLOW_VERIFY_OWNERSHIP_SECRET: proof.secret,
    DINEFLOW_DATASET: 'ramanam',
    DEMO_SEED_ENABLED: 'true',
    PHASE3_CANDIDATE_SHA: candidateSha,
  };
  if (run('pnpm --filter @dineflow/api prisma:migrate:deploy', env, path.join(runDir, 'migration.log'), 'migrationExitCode') !== 0) {
    throw new Error('Owned disposable database migration failed');
  }
  const testCommand = 'pnpm --filter @dineflow/api exec vitest run src/modules/kitchen/tests/m2d.int.test.ts --maxWorkers=1 --testNamePattern "post-revocation queued delivery"';
  if (run(testCommand, env, path.join(runDir, 'vitest.log'), 'testExitCode') !== 0) {
    throw new Error('Committed M2D live revocation/queued delivery integration case did not pass');
  }
} catch (error) {
  failure = error instanceof Error ? error.message : String(error);
} finally {
  const cleanup = await registry.cleanupAll();
  result.cleanup = cleanup;
  const existsOut = execSync(`docker exec dineflow-postgres-test psql -U dineflow_test -d postgres -t -A -v ON_ERROR_STOP=1 -c "SELECT 1 FROM pg_database WHERE datname = '${dbName}'"`, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  result.databaseAbsentAfterCleanup = existsOut === '';
  result.verdict = !failure && result.testExitCode === 0 && cleanup.ok && result.databaseAbsentAfterCleanup ? 'PASS' : 'FAIL';
  if (failure) result.failure = failure;
  writeFileSync(path.join(runDir, 'manifest.json'), `${JSON.stringify(result, null, 2)}\n`, { flag: 'wx' });
}

console.log(JSON.stringify(result, null, 2));
if (result.verdict !== 'PASS') process.exitCode = 1;
