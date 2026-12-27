import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRunId, ResourceRegistry, toDbSuffix, provisionOwnedDisposableDatabase } from '../../../../scripts/verification/harness-lib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const m1aDir = path.join(root, 'engineering/spikes/m1a');
const evidencePath = path.join(root, 'docs/milestones/M2F_FINAL_CODEX_ACCEPTANCE/evidence/f05-actual-connection-mismatch.json');
const container = 'dineflow-m1a-postgres';
const user = 'dineflow_spike';
const runId = buildRunId();
const suffix = toDbSuffix(runId);
const expectedDb = `dineflow_verify_m1a_${suffix}`.slice(0, 58);
const actualDb = `dineflow_verify_m1a_${suffix}_redirected`.slice(0, 58);
const source = execFileSync('git', ['show', 'HEAD:scripts/verification/verify-m1.mjs'], { cwd: root, encoding: 'utf8' });
const baseMatch = source.match(/^const M1A_DB_BASE = '([^']+)';$/m);
if (!baseMatch) throw new Error('M1A connection base could not be resolved.');
const expectedUrl = `${baseMatch[1]}/${expectedDb}?schema=public`;
const preload = path.join(root, 'docs/milestones/M2F_FINAL_CODEX_ACCEPTANCE/probes/route-m1a-to-other-owned-db.cjs').replaceAll('\\', '/');
const registry = new ResourceRegistry(runId);
const report = {
  runId,
  gitHead: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
  case: 'OWN-08 actual PostgreSQL connection resolves to a different run-owned database than DATABASE_URL and claims',
  expectedIdentityRejected: false,
  testsSkippedBeforeBody: false,
  writeAttemptsOnRedirectTarget: null,
  cleanup: {},
  secretsRecorded: false,
};
let failure;

function docker(args) {
  return execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 20_000 }).trim();
}

function runSql(db, statement) {
  docker(['exec', container, 'psql', '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-U', user, '-d', db, '-c', statement]);
}

function installAttemptObserver(db) {
  runSql(db,
    'CREATE SEQUENCE public._dineflow_f05_attempt_insert; ' +
      'CREATE SEQUENCE public._dineflow_f05_attempt_update; ' +
      'CREATE SEQUENCE public._dineflow_f05_attempt_delete; ' +
      'CREATE OR REPLACE FUNCTION public._dineflow_f05_observe_attempt() RETURNS trigger AS $$ BEGIN ' +
      "IF TG_OP = 'INSERT' THEN PERFORM nextval('public._dineflow_f05_attempt_insert'); " +
      "ELSIF TG_OP = 'UPDATE' THEN PERFORM nextval('public._dineflow_f05_attempt_update'); " +
      "ELSIF TG_OP = 'DELETE' THEN PERFORM nextval('public._dineflow_f05_attempt_delete'); END IF; RETURN NULL; END; $$ LANGUAGE plpgsql; " +
      'DO $block$ DECLARE r record; BEGIN FOR r IN SELECT schemaname, tablename FROM pg_tables WHERE schemaname = \'public\' LOOP ' +
      "EXECUTE format('CREATE TRIGGER _dineflow_f05_observe_attempt BEFORE INSERT OR UPDATE OR DELETE ON %I.%I FOR EACH STATEMENT EXECUTE FUNCTION public._dineflow_f05_observe_attempt()', r.schemaname, r.tablename); " +
      'END LOOP; END $block$;');
}

function readInsertAttempts(db) {
  const output = docker(['exec', container, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', user, '-d', db, '-c',
    'BEGIN TRANSACTION READ ONLY; SELECT last_value::text || \'|\' || is_called::text FROM public._dineflow_f05_attempt_insert; COMMIT;']);
  const [value, called] = output.split('|');
  return ['t', 'true'].includes((called ?? '').toLowerCase()) ? Number(value) : 0;
}

try {
  const a = provisionOwnedDisposableDatabase({ registry, container, user, dbName: expectedDb, runId });
  const b = provisionOwnedDisposableDatabase({ registry, container, user, dbName: actualDb, runId });
  const migrate = (db) => execFileSync('pnpm', ['--filter', '@dineflow/api-test', 'exec', 'prisma', 'migrate', 'deploy'], {
    cwd: m1aDir,
    env: { ...process.env, DATABASE_URL: `${baseMatch[1]}/${db}?schema=public` },
    stdio: 'pipe',
    shell: process.platform === 'win32',
    timeout: 60_000,
  });
  migrate(expectedDb);
  migrate(actualDb);
  installAttemptObserver(actualDb);

  const env = { ...process.env };
  for (const key of ['DATABASE_URL', 'DINEFLOW_RUN_ID', 'DINEFLOW_M1A_OWNED_DB', 'DINEFLOW_M1A_OWNERSHIP_PROOF', 'NODE_OPTIONS']) delete env[key];
  Object.assign(env, {
    DATABASE_URL: expectedUrl,
    DINEFLOW_RUN_ID: runId,
    DINEFLOW_M1A_OWNED_DB: expectedDb,
    DINEFLOW_M1A_OWNERSHIP_PROOF: a.proofHash,
    DINEFLOW_F05_REWRITE_DB_FROM: expectedDb,
    DINEFLOW_F05_REWRITE_DB_TO: actualDb,
    DINEFLOW_F05_PG_RESOLVE_DIR: path.join(m1aDir, 'apps/api-test'),
    NODE_OPTIONS: `--require=${preload}`,
  });
  const before = readInsertAttempts(actualDb);
  let exitCode = 0;
  let output = '';
  try {
    output = execFileSync('pnpm', ['--filter', '@dineflow/api-test', 'test:int'], {
      cwd: m1aDir,
      env,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: process.platform === 'win32',
      timeout: 60_000,
    });
  } catch (error) {
    exitCode = error.status ?? 1;
    output = `${error.stdout ?? ''}\n${error.stderr ?? ''}`;
  }
  const after = readInsertAttempts(actualDb);
  report.exitCode = exitCode;
  report.expectedIdentityRejected = exitCode !== 0 && output.includes('does not match owned target');
  report.testsSkippedBeforeBody = /Tests\s+[^\r\n]*\b3 skipped\b/i.test(output);
  report.writeAttemptsOnRedirectTarget = after - before;
  assert.equal(report.expectedIdentityRejected, true);
  assert.equal(report.testsSkippedBeforeBody, true);
  assert.equal(report.writeAttemptsOnRedirectTarget, 0);
  report.proofsOmitted = true;
  report.databaseIdentitiesRecorded = 'redacted';
} catch (error) {
  failure = error;
  report.verdict = 'FAIL';
  report.error = error instanceof Error ? error.message.split(/\r?\n/)[0] : 'Unknown probe failure';
} finally {
  const cleanup = await registry.cleanupAll();
  report.cleanup = { ok: cleanup.ok, databaseCount: cleanup.cleaned.databases.length, errorCount: cleanup.errors.length };
  writeFileSync(evidencePath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
  if (!cleanup.ok && !failure) failure = new Error('Owned database cleanup did not complete.');
}

if (failure) process.exitCode = 1;
