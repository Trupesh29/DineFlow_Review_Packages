// R04-H read-only protected-resource fingerprint.
// Usage: node fingerprint.mjs <label>   (writes evidence/fingerprints/<label>.json)
// Reuses the established M2H resource-audit tooling (docker exec + READ ONLY transaction)
// and adds a DDL catalog hash per protected DB plus a read-only snapshot of the original R04 audit DB.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const REPO = 'F:/DineFlow';
const PKG = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const { captureResourceSnapshot } = await import(pathToFileURL(`${REPO}/scripts/verification/m2h/resource-audit.mjs`).href);

const label = process.argv[2];
if (!/^[a-z0-9-]+$/.test(label ?? '')) throw new Error('label required');

function psql(container, user, db, sql) {
  return execFileSync('docker', ['exec', '-i', container, 'psql', '-U', user, '-d', db, '-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1'], {
    input: sql,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
  }).trim();
}

const CATALOG_SQL = `BEGIN TRANSACTION READ ONLY;
SELECT md5(coalesce(string_agg(x, E'\\n' ORDER BY x), 'empty')) FROM (
  SELECT 'col|' || table_schema || '.' || table_name || '.' || column_name || '|' || data_type || '|' || is_nullable || '|' || coalesce(column_default,'') AS x
    FROM information_schema.columns WHERE table_schema NOT IN ('pg_catalog','information_schema','_dineflow_verify')
  UNION ALL SELECT 'idx|' || schemaname || '.' || indexname || '|' || indexdef FROM pg_indexes WHERE schemaname NOT IN ('pg_catalog','information_schema','_dineflow_verify')
  UNION ALL SELECT 'con|' || n.nspname || '.' || c.conname || '|' || pg_get_constraintdef(c.oid) FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace WHERE n.nspname NOT IN ('pg_catalog','information_schema','_dineflow_verify')
  UNION ALL SELECT 'seq|' || schemaname || '.' || sequencename || '|' || coalesce(last_value::text,'null') FROM pg_sequences WHERE schemaname NOT IN ('pg_catalog','information_schema','_dineflow_verify')
) s;
COMMIT;`;

const TARGETS = [
  ['dineflow-postgres-dev', 'dineflow', 'dineflow_ramanam'],
  ['dineflow-postgres-dev', 'dineflow', 'dineflow_dev'],
  ['dineflow-postgres-test', 'dineflow_test', 'dineflow_test'],
  ['dineflow-m1a-postgres', 'dineflow_spike', 'dineflow_m1a_spike'],
];

const snap = await captureResourceSnapshot(REPO);
snap.catalog = {};
for (const [c, u, d] of TARGETS) snap.catalog[`${c}/${d}`] = psql(c, u, d, CATALOG_SQL);

// Pre-existing verification DBs on 5435 (protected): catalog hash each.
snap.existingVerifyDbCatalog = {};
for (const d of snap.clusters['dineflow-postgres-test'].databases.filter((n) => n.startsWith('dineflow_verify_'))) {
  snap.existingVerifyDbCatalog[d] = psql('dineflow-postgres-test', 'dineflow_test', d, CATALOG_SQL);
}

// Original R04 audit DB (5436) — read only, least-privilege audit role, never written.
const R04 = ['dineflow-r04-postgres-20261222t1305', 'dineflow_r04_audit', 'dineflow_verify_r04_20261222t1305'];
try {
const r04Tables = psql(...R04, "SELECT schemaname||'.'||tablename FROM pg_tables WHERE schemaname NOT IN ('pg_catalog','information_schema') ORDER BY 1;")
  .split(/\r?\n/)
  .filter(Boolean);
const r04Rows = psql(
  ...R04,
  `BEGIN TRANSACTION READ ONLY;\n${r04Tables
    .map((t) => `SELECT '${t}|' || count(*) || '|' || md5(coalesce(string_agg(to_jsonb(x)::text, E'\\n' ORDER BY to_jsonb(x)::text),'empty')) FROM ${t} x;`)
    .join('\n')}\nCOMMIT;`,
);
snap.r04Audit = {
  identity: psql(...R04, "BEGIN READ ONLY; SELECT current_database()||'|'||current_user||'|'||(SELECT rolsuper FROM pg_roles WHERE rolname=current_user); ROLLBACK;"),
  catalog: psql(...R04, CATALOG_SQL),
  tables: Object.fromEntries(r04Rows.split(/\r?\n/).filter(Boolean).map((l) => { const [t, n, h] = l.split('|'); return [t, { rows: Number(n), md5: h }]; })),
};

} catch (e) {
  snap.r04Audit = { status: 'ABSENT', identity: null, tables: {}, error: String(e.stderr ?? e.message).trim().slice(0, 300) };
}

const outDir = path.join(PKG, 'evidence', 'fingerprints');
mkdirSync(outDir, { recursive: true });
const body = JSON.stringify(snap, null, 2);
writeFileSync(path.join(outDir, `${label}.json`), body);
console.log(`${label}: sha256=${createHash('sha256').update(body).digest('hex')} protected=${Object.keys(snap.protectedDatabases).length} verifyDbs=${Object.keys(snap.existingVerifyDbCatalog).length} r04Tables=${Object.keys(snap.r04Audit.tables).length} r04=${snap.r04Audit.identity} tags=${Object.keys(snap.tags).length} histChecked=${snap.historicalFiles.checked} histMismatch=${snap.historicalFiles.mismatches.length}`);
