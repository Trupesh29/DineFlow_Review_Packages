import { execFileSync, execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  assertDisposableDatabaseTarget,
  buildRunId,
  provisionOwnedDisposableDatabase,
  ResourceRegistry,
  toDbSuffix,
} from '../../../../../../scripts/verification/harness-lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../../');
const RUN_ID = buildRunId();
const DB_NAME = `dineflow_verify_m2ei_${toDbSuffix(RUN_ID)}`.slice(0, 56);
const DB_USER = process.env.DINEFLOW_TEST_DB_USER;
const DB_PASSWORD = process.env.DINEFLOW_TEST_DB_PASSWORD;
if (!DB_USER || !DB_PASSWORD) {
  throw new Error('Set DINEFLOW_TEST_DB_USER and DINEFLOW_TEST_DB_PASSWORD for the disposable probe database.');
}
const DB_URL = 'postgresql://' + encodeURIComponent(DB_USER) + ':' + encodeURIComponent(DB_PASSWORD) + '@127.0.0.1:5435/' + DB_NAME + '?schema=public';
const OUT = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_SUITE = 'src/modules/billing/tests/m2e.int.test.ts';
const suite = process.argv[2] ?? DEFAULT_SUITE;
const ALLOWED_SUITES = new Set([
  DEFAULT_SUITE,
  '../../docs/milestones/M2E_INDEPENDENT_ACCEPTANCE/evidence/independent-20261214T1957Z/probes/zero-total.int.test.ts',
]);
if (!ALLOWED_SUITES.has(suite)) throw new Error('Probe suite is outside the audit evidence allowlist');
const registry = new ResourceRegistry(RUN_ID);
const result = { runId: RUN_ID, database: DB_NAME, suite, migration: 'NOT_RUN', tests: 'NOT_RUN', cleanup: null, finalStatus: 'FAIL' };

function run(command, env) {
  execSync(command, { cwd: ROOT, env: { ...process.env, ...env }, stdio: 'inherit' });
}

try {
  assertDisposableDatabaseTarget(DB_URL, { expectedDbName: DB_NAME, expectedPort: '5435' });
  const proof = provisionOwnedDisposableDatabase({
    registry,
    container: 'dineflow-postgres-test',
    user: 'dineflow_test',
    dbName: DB_NAME,
    runId: RUN_ID,
  });
  const ownedEnv = {
    DATABASE_URL: DB_URL,
    TEST_DATABASE_URL: DB_URL,
    DINEFLOW_VERIFY_RUN_ID: RUN_ID,
    DINEFLOW_VERIFY_OWNED_DB: DB_NAME,
    DINEFLOW_VERIFY_OWNERSHIP_SECRET: proof.secret,
    DINEFLOW_DATASET: 'ramanam',
  };
  run('pnpm --filter @dineflow/api prisma:migrate:deploy', ownedEnv);
  result.migration = 'PASS';
  const testCommand = suite === DEFAULT_SUITE
    ? `pnpm --filter @dineflow/api exec vitest run --no-file-parallelism ${suite}`
    : `pnpm --filter @dineflow/api exec vitest run --globals --no-file-parallelism --root "${OUT}" zero-total.int.test.ts`;
  run(testCommand, ownedEnv);
  result.tests = 'PASS';
  result.finalStatus = 'PASS';
} catch (error) {
  result.error = error instanceof Error ? error.message : String(error);
} finally {
  result.cleanup = await registry.cleanupAll();
  if (!result.cleanup.ok) result.finalStatus = 'FAIL';
  mkdirSync(OUT, { recursive: true });
  writeFileSync(path.join(OUT, `m2e-int-probe-${RUN_ID}.json`), `${JSON.stringify(result, null, 2)}\n`, 'utf8');
  console.log(`[m2e-int-probe] ${JSON.stringify(result)}`);
}

if (result.finalStatus !== 'PASS') process.exitCode = 1;
