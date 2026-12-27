import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildRunId,
  createDbOwnershipProof,
  ResourceRegistry,
  toDbSuffix,
  verifyDbOwnershipMarker,
  writeDbOwnershipMarker,
} from '../../../../scripts/verification/harness-lib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const m1aDir = path.join(root, 'engineering/spikes/m1a');
const evidencePath = path.join(root, 'docs/milestones/M2F_FINAL_CODEX_ACCEPTANCE/evidence/f05-independent-ownership-probes-attempt5.json');
const runId = buildRunId();
const dbName = `dineflow_verify_m1a_${toDbSuffix(runId)}`.slice(0, 58);
const container = 'dineflow-m1a-postgres';
const user = 'dineflow_spike';
const m1aSource = readFileSync(path.join(root, 'scripts/verification/verify-m1.mjs'), 'utf8');
const baseMatch = m1aSource.match(/^const M1A_DB_BASE = '([^']+)';$/m);
if (!baseMatch) throw new Error('M1A database base configuration could not be resolved.');
const m1aUrl = `${baseMatch[1]}/${dbName}?schema=public`;
const testFile = path.join(m1aDir, 'apps/api-test/src/test-records.int.test.ts');
const preloadPath = path.join(root, 'docs/milestones/M2F_FINAL_CODEX_ACCEPTANCE/probes/block-m1a-loopback.cjs');
const report = {
  runId,
  dbName,
  gitHead: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
  sourceTest: 'engineering/spikes/m1a/apps/api-test/src/test-records.int.test.ts',
  cases: [],
  observer: { mechanism: 'BEFORE STATEMENT triggers increment run-owned PostgreSQL sequences; nextval increments survive transaction rollback.', positiveControlEvents: {} },
  currentDatabaseMismatch: { status: 'SOURCE_ONLY', note: 'No local proxy/database remapping was introduced; the live positive connection exercised current_database() equality.' },
  cleanup: {},
  secretsRecorded: false,
};

const registry = new ResourceRegistry(runId);
let proof;
let markerMayBeDirty = false;
let failure;

function docker(args) {
  return execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 20_000 }).trim();
}

function sql(value) {
  return String(value).replaceAll("'", "''");
}

function runSql(statement) {
  docker(['exec', container, 'psql', '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-U', user, '-d', dbName, '-c', statement]);
}

function restoreMarker() {
  if (!proof) return;
  runSql(
    'DELETE FROM "_dineflow_verify"."_dineflow_verify_ownership"; ' +
      `INSERT INTO "_dineflow_verify"."_dineflow_verify_ownership" (run_id, db_name, proof_hash) VALUES ('${sql(runId)}', '${sql(dbName)}', '${proof.proofHash}');`,
  );
  markerMayBeDirty = false;
}

function observerCounts() {
  const values = docker([
    'exec', container, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', user, '-d', dbName,
    '-c', 'BEGIN TRANSACTION READ ONLY; ' +
      "SELECT 'INSERT|' || last_value || '|' || is_called FROM public._dineflow_f05_attempt_insert; " +
      "SELECT 'UPDATE|' || last_value || '|' || is_called FROM public._dineflow_f05_attempt_update; " +
      "SELECT 'DELETE|' || last_value || '|' || is_called FROM public._dineflow_f05_attempt_delete; COMMIT;",
  ]).split(/\r?\n/).filter(Boolean);
  return Object.fromEntries(values.map((line) => {
    const [op, value, called] = line.split('|');
    return [op, ['t', 'true'].includes(called.toLowerCase()) ? Number(value) : 0];
  }));
}

function testRecordsObserverTriggerCount() {
  return Number(docker([
    'exec', container, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', user, '-d', dbName,
    '-c', "BEGIN TRANSACTION READ ONLY; SELECT count(*) FROM pg_trigger WHERE tgrelid = 'public.test_records'::regclass AND tgname = '_dineflow_f05_observe_attempt' AND NOT tgisinternal; COMMIT;",
  ]));
}

function runIntegration(caseId, overrides = {}) {
  const env = { ...process.env };
  for (const key of ['DATABASE_URL', 'DINEFLOW_RUN_ID', 'DINEFLOW_M1A_OWNED_DB', 'DINEFLOW_M1A_OWNERSHIP_PROOF', 'NODE_OPTIONS']) delete env[key];
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) delete env[key];
    else env[key] = value;
  }
  const before = observerCounts();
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
  const after = observerCounts();
  const newEvents = Object.fromEntries(Object.keys(before).map((op) => [op, after[op] - before[op]]));
  const summary = output.match(/Tests\s+([^\r\n]+)/i)?.[1]?.trim() ?? null;
  return { caseId, exitCode, output, summary, newEvents };
}

function expectRejected(caseId, overrides, expectedText, options = {}) {
  const result = runIntegration(caseId, overrides);
  const guardMatched = result.output.includes(expectedText);
  const noTestBodies = result.summary ? /\b3 skipped\b/i.test(result.summary) && !/\b[1-3] (?:passed|failed)\b/i.test(result.summary) : false;
  const observedWriteAttempts = Object.values(result.newEvents).reduce((sum, count) => sum + count, 0);
  const passed = result.exitCode !== 0 && guardMatched && noTestBodies && observedWriteAttempts === 0;
  report.cases.push({
    id: caseId,
    verdict: passed ? 'PASS' : 'FAIL',
    exitCode: result.exitCode,
    expectedGuardMessageObserved: guardMatched,
    testsSkippedBeforeBody: noTestBodies,
    summary: result.summary,
    observedWriteAttempts,
    networkGuarded: options.networkGuarded ?? false,
  });
  assert.equal(passed, true, `${caseId} must reject before any test body or test_records write.`);
}

function validEnv() {
  return {
    DATABASE_URL: m1aUrl,
    DINEFLOW_RUN_ID: runId,
    DINEFLOW_M1A_OWNED_DB: dbName,
    DINEFLOW_M1A_OWNERSHIP_PROOF: proof.proofHash,
  };
}

try {
  proof = createDbOwnershipProof(runId, dbName);
  const target = { container, user, dbName, ownershipSecret: proof.secret, expectedProofHash: proof.proofHash };
  // Register before DB creation so a post-create interruption can still use marker-aware cleanup.
  registry.registerDatabase(target);
  docker(['exec', container, 'psql', '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-U', user, '-d', 'postgres', '-c', `CREATE DATABASE "${dbName}";`]);
  writeDbOwnershipMarker({ container, user, dbName, runId, proofHash: proof.proofHash });
  const ownership = verifyDbOwnershipMarker({ container, user, dbName, runId, ownershipSecret: proof.secret, expectedProofHash: proof.proofHash });
  assert.deepEqual(ownership, { exists: true, verified: true });

  const migrateEnv = { ...process.env, DATABASE_URL: m1aUrl };
  execFileSync('pnpm', ['--filter', '@dineflow/api-test', 'exec', 'prisma', 'migrate', 'deploy'], {
    cwd: m1aDir,
    env: migrateEnv,
    stdio: 'pipe',
    shell: process.platform === 'win32',
    timeout: 60_000,
  });

  runSql(
    'CREATE SEQUENCE public._dineflow_f05_attempt_insert; ' +
      'CREATE SEQUENCE public._dineflow_f05_attempt_update; ' +
      'CREATE SEQUENCE public._dineflow_f05_attempt_delete; ' +
      'CREATE OR REPLACE FUNCTION public._dineflow_f05_observe_attempt() RETURNS trigger AS $$ BEGIN ' +
      "IF TG_OP = 'INSERT' THEN PERFORM nextval('public._dineflow_f05_attempt_insert'); " +
      "ELSIF TG_OP = 'UPDATE' THEN PERFORM nextval('public._dineflow_f05_attempt_update'); " +
      "ELSIF TG_OP = 'DELETE' THEN PERFORM nextval('public._dineflow_f05_attempt_delete'); END IF; RETURN NULL; END; $$ LANGUAGE plpgsql; " +
      'DO $block$ DECLARE r record; BEGIN ' +
      "FOR r IN SELECT schemaname, tablename FROM pg_tables WHERE schemaname = 'public' LOOP " +
      "EXECUTE format('CREATE TRIGGER _dineflow_f05_observe_attempt BEFORE INSERT OR UPDATE OR DELETE ON %I.%I FOR EACH STATEMENT EXECUTE FUNCTION public._dineflow_f05_observe_attempt()', r.schemaname, r.tablename); " +
      'END LOOP; END $block$;',
  );

  report.observer.testRecordsTriggerCount = testRecordsObserverTriggerCount();
  const beforeRollbackSmoke = observerCounts();
  runSql(`BEGIN; INSERT INTO public.test_records(id, label) VALUES ('codex-${sql(runId)}', 'rollback observer control'); ROLLBACK;`);
  const afterRollbackSmoke = observerCounts();
  report.observer.rollbackSmokeCounts = { before: beforeRollbackSmoke, after: afterRollbackSmoke };
  report.observer.rolledBackInsertAttemptDetected = afterRollbackSmoke.INSERT === beforeRollbackSmoke.INSERT + 1;
  report.observer.rollbackSmokeLeftNoTestRecord = queryCount() === 0;
  assert.equal(report.observer.testRecordsTriggerCount, 1);
  assert.equal(report.observer.rolledBackInsertAttemptDetected, true, 'Sequence observer must preserve a rolled-back write attempt.');
  assert.equal(report.observer.rollbackSmokeLeftNoTestRecord, true);

  const base = validEnv();
  const blocked = `--require=${preloadPath.replaceAll('\\', '/')}`;
  expectRejected('OWN-01 missing DATABASE_URL (loopback 5433 blocked)', { ...base, DATABASE_URL: undefined, NODE_OPTIONS: blocked }, 'explicit disposable DATABASE_URL', { networkGuarded: true });
  expectRejected('OWN-02 missing DINEFLOW_RUN_ID', { ...base, DINEFLOW_RUN_ID: undefined }, 'DINEFLOW_RUN_ID');
  expectRejected('OWN-02 missing DINEFLOW_M1A_OWNED_DB', { ...base, DINEFLOW_M1A_OWNED_DB: undefined }, 'DINEFLOW_M1A_OWNED_DB');
  expectRejected('OWN-02 missing DINEFLOW_M1A_OWNERSHIP_PROOF', { ...base, DINEFLOW_M1A_OWNERSHIP_PROOF: undefined }, 'DINEFLOW_M1A_OWNERSHIP_PROOF');
  expectRejected('OWN-02 blank run claim', { ...base, DINEFLOW_RUN_ID: ' ' }, 'DINEFLOW_RUN_ID');
  expectRejected('OWN-02 blank owned database claim', { ...base, DINEFLOW_M1A_OWNED_DB: ' ' }, 'DINEFLOW_M1A_OWNED_DB');
  expectRejected('OWN-02 blank proof claim', { ...base, DINEFLOW_M1A_OWNERSHIP_PROOF: ' ' }, 'DINEFLOW_M1A_OWNERSHIP_PROOF');
  expectRejected('OWN-02 malformed proof claim', { ...base, DINEFLOW_M1A_OWNERSHIP_PROOF: 'not-hex' }, 'DINEFLOW_M1A_OWNERSHIP_PROOF');
  expectRejected('OWN-03 malformed URL', { ...base, DATABASE_URL: 'not-a-database-url' }, 'valid DATABASE_URL');
  const protectedUrl = base.DATABASE_URL.replace(dbName, 'dineflow_m1a_spike');
  expectRejected('OWN-03 protected database URL', { ...base, DATABASE_URL: protectedUrl, DINEFLOW_M1A_OWNED_DB: 'dineflow_m1a_spike' }, 'persistent or non-disposable');
  const remoteUrl = base.DATABASE_URL.replace('127.0.0.1:5433', 'database.example.invalid:5433');
  expectRejected('OWN-03 remote database URL', { ...base, DATABASE_URL: remoteUrl }, 'non-local or wrong-port');
  const wrongPortUrl = base.DATABASE_URL.replace(':5433', ':5434');
  expectRejected('OWN-03 wrong-port database URL', { ...base, DATABASE_URL: wrongPortUrl }, 'non-local or wrong-port');
  const ambiguousUrl = base.DATABASE_URL.replace(`/${dbName}?`, `/${dbName}/extra?`);
  expectRejected('OWN-03 multi-segment database path', { ...base, DATABASE_URL: ambiguousUrl }, 'persistent or non-disposable');
  expectRejected('OWN-07 wrong owned database claim', { ...base, DINEFLOW_M1A_OWNED_DB: 'dineflow_verify_m1a_other_run' }, 'DINEFLOW_M1A_OWNED_DB matching');
  expectRejected('OWN-07 incorrect expected proof', { ...base, DINEFLOW_M1A_OWNERSHIP_PROOF: 'a'.repeat(64) }, 'Ownership proof mismatch');

  markerMayBeDirty = true;
  runSql(`UPDATE "_dineflow_verify"."_dineflow_verify_ownership" SET run_id = 'foreign-run';`);
  expectRejected('OWN-05 original foreign marker and absent ownership claims', { DATABASE_URL: m1aUrl }, 'DINEFLOW_M1A_OWNED_DB matching');
  restoreMarker();

  markerMayBeDirty = true;
  runSql(`UPDATE "_dineflow_verify"."_dineflow_verify_ownership" SET run_id = 'foreign-run';`);
  expectRejected('OWN-07 wrong resident run identity', base, 'run/database mismatch');
  restoreMarker();

  markerMayBeDirty = true;
  runSql(`UPDATE "_dineflow_verify"."_dineflow_verify_ownership" SET db_name = 'dineflow_verify_m1a_other_run';`);
  expectRejected('OWN-07 wrong resident database identity', base, 'run/database mismatch');
  restoreMarker();

  markerMayBeDirty = true;
  runSql(`UPDATE "_dineflow_verify"."_dineflow_verify_ownership" SET proof_hash = '${'b'.repeat(64)}';`);
  expectRejected('OWN-06 fabricated resident proof', base, 'Ownership proof mismatch');
  restoreMarker();

  markerMayBeDirty = true;
  runSql('DELETE FROM "_dineflow_verify"."_dineflow_verify_ownership";');
  expectRejected('OWN-04 missing ownership marker', base, 'Missing or ambiguous _dineflow_verify_ownership marker');
  restoreMarker();

  const valid = runIntegration('OWN-09 valid current-run positive control', base);
  const positivePassed = valid.exitCode === 0 && /Tests\s+3 passed/i.test(valid.output);
  report.observer.positiveControlEvents = valid.newEvents;
  report.observer.positiveControlCoversInsertAndDelete = valid.newEvents.INSERT > 0 && valid.newEvents.DELETE > 0;
  report.positiveControl = { verdict: positivePassed && report.observer.positiveControlCoversInsertAndDelete ? 'PASS' : 'FAIL', exitCode: valid.exitCode, summary: valid.summary, testRecordsAfter: Number(queryCount()) };
  assert.equal(report.positiveControl.verdict, 'PASS', 'Valid current-run context must run all three integration tests and record both INSERT and DELETE attempts.');

  markerMayBeDirty = true;
  runSql(`UPDATE "_dineflow_verify"."_dineflow_verify_ownership" SET run_id = 'foreign-cleanup';`);
  const failedCleanup = await registry.cleanupAll();
  const retained = databaseExists();
  report.cleanup.tamperedMarkerRejected = failedCleanup.ok === false;
  report.cleanup.databaseRetainedAfterRejectedCleanup = retained;
  assert.equal(report.cleanup.tamperedMarkerRejected, true);
  assert.equal(retained, true);
  restoreMarker();
  const cleanup = await registry.cleanupAll();
  report.cleanup.restoredOwnedMarkerCleanupOk = cleanup.ok;
  report.cleanup.databaseAbsentAfterAuthorizedCleanup = !databaseExists();
  assert.equal(cleanup.ok, true);
  assert.equal(report.cleanup.databaseAbsentAfterAuthorizedCleanup, true);
} catch (error) {
  failure = error;
  report.verdict = 'FAIL';
  report.error = error instanceof Error ? error.message.split(/\r?\n/)[0].replaceAll(proof?.secret ?? ' ', '[REDACTED]').replaceAll(proof?.proofHash ?? ' ', '[REDACTED]') : 'Unknown probe failure';
} finally {
  if (proof && markerMayBeDirty) {
    try { restoreMarker(); } catch { report.cleanup.markerRestoration = 'FAILED'; }
  }
  if (registry.databases.size) {
    const cleanup = await registry.cleanupAll();
    report.cleanup.finallyCleanupOk = cleanup.ok;
    report.cleanup.finallyCleanupErrors = cleanup.errors.length;
  }
  if (proof) report.proofHashRecorded = false;
  report.verdict ??= failure ? 'FAIL' : 'PASS';
  writeFileSync(evidencePath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
}

function queryCount() {
  return Number(docker(['exec', container, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', user, '-d', dbName, '-c', 'BEGIN TRANSACTION READ ONLY; SELECT count(*) FROM public.test_records; COMMIT;']));
}

function databaseExists() {
  return docker(['exec', container, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', user, '-d', 'postgres', '-c', `BEGIN TRANSACTION READ ONLY; SELECT count(*) FROM pg_database WHERE datname = '${sql(dbName)}'; COMMIT;`]) === '1';
}

if (failure) process.exitCode = 1;
