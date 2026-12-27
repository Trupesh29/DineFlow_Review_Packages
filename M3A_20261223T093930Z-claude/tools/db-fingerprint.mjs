// Read-only database fingerprints, R04 method. node db-fingerprint.mjs <out.json> <r04-after-a13.json>
// Every session is opened with default_transaction_read_only=on; output holds counts and hashes only, no row data.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const REPO = 'F:/DineFlow'; const [out, r04Path] = process.argv.slice(2);
const { fingerprintDatabaseDual } = await import(`file:///${REPO}/scripts/verification/m2h/resource-audit.mjs`);
const src = readFileSync('F:/DineFlow-Review-Packages/R04_FINAL_CLAUDE_20261223T082505Z-acceptance/tools/preflight.mjs', 'utf8');
// Reuse R04's catalog queries verbatim so the hashes are comparable.
const block = src.slice(src.indexOf('const NS ='), src.indexOf('function catalogOf')); const CATALOG = new Function(`${block}; return CATALOG;`)();
const psql = (c, u, d, sql) => execFileSync('docker', ['exec', '-i', '-e', 'PGOPTIONS=-c default_transaction_read_only=on', c, 'psql', '-U', u, '-d', d, '-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1'], { input: sql, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'pipe'] }).trim();
const clusters = [['dineflow-postgres-dev', 'dineflow'], ['dineflow-postgres-test', 'dineflow_test'], ['dineflow-m1a-postgres', 'dineflow_spike']];
const PROT = new Set(['dineflow-postgres-dev/dineflow_ramanam', 'dineflow-postgres-dev/dineflow_dev', 'dineflow-postgres-test/dineflow_test', 'dineflow-m1a-postgres/dineflow_m1a_spike']);
const snap = { capturedAt: new Date().toISOString(), sessionReadOnly: {}, protected: {}, otherDatabases: {}, clusters: {} };
for (const [c, u] of clusters) {
  snap.sessionReadOnly[c] = psql(c, u, 'postgres', 'SHOW transaction_read_only;'); if (snap.sessionReadOnly[c] !== 'on') throw new Error(`${c}: session is not read-only`);
  const dbs = psql(c, u, 'postgres', 'SELECT datname FROM pg_database WHERE datistemplate = false ORDER BY 1;').split(/\r?\n/).filter(Boolean); snap.clusters[c] = { databases: dbs };
  for (const d of dbs.filter((x) => x !== 'postgres')) { const k = `${c}/${d}`; const catalog = {}; const data = fingerprintDatabaseDual(c, u, d, { execPsql: (s) => psql(c, u, d, s) });
    for (const [n, q] of Object.entries(CATALOG)) catalog[n] = psql(c, u, d, `BEGIN TRANSACTION READ ONLY;\nSELECT count(*)::text||':'||md5(coalesce(string_agg(x, E'\\n' ORDER BY x),'empty')) FROM (${q}) s(x);\nCOMMIT;`);
    snap[PROT.has(k) ? 'protected' : 'otherDatabases'][k] = { data, catalog }; } }
const r04 = JSON.parse(readFileSync(r04Path)); const diffs = [];
for (const g of ['protected', 'otherDatabases']) for (const k of new Set([...Object.keys(r04[g]), ...Object.keys(snap[g])])) { const a = r04[g][k], b = snap[g][k]; if (!a || !b) { diffs.push(`${k}: ${a ? 'missing now' : 'new since R04'}`); continue; }
  for (const t of new Set([...Object.keys(a.data.tables), ...Object.keys(b.data.tables)])) { const x = a.data.tables[t], y = b.data.tables[t]; if (!x || !y || x.methodV1Pre !== y.methodV1Pre || x.methodV2Post !== y.methodV2Post) diffs.push(`${k} table ${t}`); }
  for (const n of Object.keys(CATALOG)) if (a.catalog[n] !== b.catalog[n]) diffs.push(`${k} catalog ${n}`); }
for (const c of Object.keys(snap.clusters)) if (JSON.stringify(snap.clusters[c].databases) !== JSON.stringify(r04.clusters[c].databases)) diffs.push(`${c}: database list`);
const files = readdirSync(`${REPO}/apps/api/prisma/migrations`).filter((f) => /^\d/.test(f)).sort(); const applied = new Map(psql('dineflow-postgres-dev', 'dineflow', 'dineflow_ramanam', `SELECT migration_name||'|'||checksum FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL;`).split(/\r?\n/).map((l) => l.split('|')));
const mig = files.map((f) => ({ migration: f, state: !applied.has(f) ? 'NOT_APPLIED' : applied.get(f) === createHash('sha256').update(readFileSync(`${REPO}/apps/api/prisma/migrations/${f}/migration.sql`)).digest('hex') ? 'APPLIED_CHECKSUM_MATCH' : 'APPLIED_CHECKSUM_DIFFERS' }));
snap.ramanamMigrations = { files: mig, appliedWithoutFile: [...applied.keys()].filter((n) => !files.includes(n)) };
const n = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Object.keys(v.data.tables).length])); const rt = snap.protected['dineflow-postgres-dev/dineflow_ramanam'].data.tables; const rows = (t) => Number(rt[`public.${t}`]?.methodV1Pre.split('|')[0]);
snap.ramanamRowCounts = Object.fromEntries(['restaurant_tables', 'dining_areas', 'menu_categories', 'menu_items', 'kitchen_stations', 'users', 'dining_sessions', 'orders', 'payments', 'receipts'].map((t) => [t, rows(t)]));
snap.comparison = { against: 'R04 final acceptance after-a13.json', r04CapturedAt: r04.capturedAt, diffs, protectedTables: n(snap.protected), protectedTableTotal: Object.values(n(snap.protected)).reduce((a, b) => a + b, 0), otherDatabaseTables: n(snap.otherDatabases) };
writeFileSync(out, JSON.stringify(snap, null, 1) + '\n'); console.log(JSON.stringify({ at: snap.capturedAt, ro: snap.sessionReadOnly, ...snap.comparison, rows: snap.ramanamRowCounts, mig: snap.ramanamMigrations }, null, 1)); process.exit(diffs.length ? 3 : 0);
