import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Exceptional cleanup approved by the owner for these three exact databases.
// The crashed harness lost its random ownership secret, so this records the
// independent baseline/marker proof available without claiming crypto recheck.
const ownDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(ownDir, '../../../../');
const runId = '20261221T040951Z-22203344';
const names = [
  'dineflow_verify_s3_20261221t040951z_22203344',
  'dineflow_verify_s4_20261221t040951z_22203344',
  'dineflow_verify_s5_20261221t040951z_22203344',
];
const before = JSON.parse(readFileSync(path.join(ownDir, 'resource-before.json'), 'utf8'));
const manifest = JSON.parse(readFileSync(path.join(root, 'docs/evidence/verification-runs/M1', runId, 'manifest.json'), 'utf8'));
if (manifest.runId !== runId || manifest.finalStatus !== 'FAIL' || manifest.cleanup?.ok !== false) {
  throw new Error('The failed M1 manifest does not match the expected run and cleanup state');
}
const preexisting = new Set(before.clusters['dineflow-postgres-test'].databases);
const pg = (db, sql) => execFileSync('docker', [
  'exec', 'dineflow-postgres-test', 'psql', '-U', 'dineflow_test', '-d', db,
  '-X', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-c', sql,
], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const record = { runId, authorizedException: true, cryptographicSecretRevalidated: false,
  startedAt: new Date().toISOString(), rows: [] };
const recordPath = path.join(ownDir, 'exceptional-cleanup.json');
const persist = () => writeFileSync(recordPath, JSON.stringify(record, null, 2) + '\n');
persist();

for (const name of names) {
  if (preexisting.has(name) || !name.endsWith(runId.toLowerCase().replaceAll('-', '_')) && !name.endsWith('20261221t040951z_22203344')) {
    throw new Error(`Refusing unexpected or preexisting target ${name}`);
  }
  if (!/^dineflow_verify_s[345]_20261221t040951z_22203344$/.test(name)) {
    throw new Error(`Refusing target outside exact approved names: ${name}`);
  }
  const exists = pg('postgres', `SELECT 1 FROM pg_database WHERE datname='${name}';`);
  if (exists !== '1') throw new Error(`Expected run database missing: ${name}`);
  const marker = pg(name, `SELECT current_database() || '|' || run_id || '|' || db_name || '|' ||
    (proof_hash ~ '^[a-f0-9]{64}$')::text || '|' || created_at::text
    FROM "_dineflow_verify"."_dineflow_verify_ownership" WHERE run_id='${runId}';`);
  const parts = marker.split('|');
  if (parts.length !== 5 || parts[0] !== name || parts[1] !== runId || parts[2] !== name || parts[3] !== 'true') {
    throw new Error(`Resident ownership marker mismatch: ${name}`);
  }
  const createdAt = Date.parse(parts[4]);
  if (!Number.isFinite(createdAt) || createdAt < Date.parse(manifest.startedAt) || createdAt > Date.parse(manifest.finishedAt)) {
    throw new Error(`Marker creation timestamp outside the run: ${name}`);
  }
  const sessions = pg('postgres', `SELECT count(*) FROM pg_stat_activity WHERE datname='${name}';`);
  if (sessions !== '0') throw new Error(`Active sessions prevent safe cleanup: ${name}`);
  const row = { name, absentAtBaseline: true, markerMatchesRunAndConnectedDatabase: true,
    proofHashWellFormed: true, markerCreatedAt: parts[4], activeSessionsBeforeDrop: 0,
    dropAttemptedAt: new Date().toISOString(), dropSucceeded: false };
  record.rows.push(row);
  persist();
  pg('postgres', `DROP DATABASE "${name}";`);
  row.dropSucceeded = pg('postgres', `SELECT 1 FROM pg_database WHERE datname='${name}';`) === '';
  row.checkedAt = new Date().toISOString();
  persist();
  if (!row.dropSucceeded) throw new Error(`Database remained after drop: ${name}`);
}
record.finishedAt = new Date().toISOString();
record.completed = record.rows.length === 3 && record.rows.every(row => row.dropSucceeded);
persist();
console.log(JSON.stringify({ runId, completed: record.completed, cleaned: record.rows.map(row => row.name) }, null, 2));
