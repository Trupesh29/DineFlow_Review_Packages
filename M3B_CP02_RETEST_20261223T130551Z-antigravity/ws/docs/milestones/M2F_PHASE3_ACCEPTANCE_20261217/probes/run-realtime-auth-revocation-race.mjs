import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildRunId,
  createDbOwnershipProof,
  provisionOwnedDisposableDatabase,
  ResourceRegistry,
  toDbSuffix,
} from '../../../../scripts/verification/harness-lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const PACKAGE = path.join(ROOT, 'docs/milestones/M2F_PHASE3_ACCEPTANCE_20261217');
const CANDIDATE_SHA = execSync('git rev-parse HEAD', { cwd: ROOT, encoding: 'utf8' }).trim();
const runId = buildRunId();
const dbName = `dineflow_verify_m2f3_${toDbSuffix(runId).slice(0, 20)}`;
const runDir = path.join(PACKAGE, 'evidence', 'realtime-auth-race', runId);
const evidenceFile = path.join(runDir, 'race-result.json');
const registry = new ResourceRegistry(runId);
const status = { migrationExitCode: null, probeExitCode: null, cleanup: null, databaseAbsentAfterCleanup: false };

if (existsSync(runDir)) throw new Error(`Refusing to overwrite evidence run directory: ${runDir}`);
mkdirSync(runDir, { recursive: true });

function run(command, env, logPath, exitKey) {
  let output = '';
  let exitCode = 0;
  try {
    output = execSync(command, { cwd: ROOT, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 32 * 1024 * 1024 });
  } catch (error) {
    output = `${error.stdout?.toString?.() ?? ''}${error.stderr?.toString?.() ?? ''}`;
    exitCode = Number.isInteger(error.status) ? error.status : 1;
  }
  writeFileSync(logPath, output, { flag: 'wx' });
  status[exitKey] = exitCode;
  return exitCode;
}

let proof;
let failure;
try {
  proof = provisionOwnedDisposableDatabase({
    registry,
    container: 'dineflow-postgres-test',
    user: 'dineflow_test',
    dbName,
    runId,
  });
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
    PHASE3_CANDIDATE_SHA: CANDIDATE_SHA,
    PHASE3_EVIDENCE_FILE: evidenceFile,
  };
  if (run('pnpm --filter @dineflow/api prisma:migrate:deploy', env, path.join(runDir, 'migration.log'), 'migrationExitCode') !== 0) {
    throw new Error('Disposable database migration failed; see migration.log');
  }
  status.probeExitCode = run(
    'pnpm --filter @dineflow/api exec vitest run --root ../.. --config docs/milestones/M2F_PHASE3_ACCEPTANCE_20261217/probes/vitest.audit.config.mjs docs/milestones/M2F_PHASE3_ACCEPTANCE_20261217/probes/realtime-auth-revocation-race.audit.test.ts --maxWorkers=1 --testTimeout=60000 --hookTimeout=120000',
    env,
    path.join(runDir, 'vitest.log'),
    'probeExitCode',
  );
  if (status.probeExitCode !== 0) throw new Error('Realtime race measurement did not complete successfully; see vitest.log');
} catch (error) {
  failure = error instanceof Error ? error.message : String(error);
} finally {
  const cleanup = await registry.cleanupAll();
  status.cleanup = cleanup;
  const existsOut = execSync(
    `docker exec dineflow-postgres-test psql -U dineflow_test -d postgres -t -A -v ON_ERROR_STOP=1 -c "SELECT 1 FROM pg_database WHERE datname = '${dbName}'"`,
    { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ).trim();
  status.databaseAbsentAfterCleanup = existsOut === '';
  status.runId = runId;
  status.database = dbName;
  status.candidateSha = CANDIDATE_SHA;
  status.durationSeconds = null;
  status.secretsRecorded = false;
  status.verdict = status.cleanup.ok && status.databaseAbsentAfterCleanup && status.probeExitCode === 0 ? 'MEASURED' : 'FAILED';
  if (failure) status.failure = failure;
  writeFileSync(path.join(runDir, 'manifest.json'), `${JSON.stringify(status, null, 2)}\n`, { flag: 'wx' });
}

console.log(JSON.stringify({ ...status, ownershipSecretRecorded: false }, null, 2));
if (failure || !status.cleanup?.ok || !status.databaseAbsentAfterCleanup || status.probeExitCode !== 0) process.exitCode = 1;
