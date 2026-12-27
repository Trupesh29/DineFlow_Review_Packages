import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import path from 'node:path';

const phase = process.argv[2];
if (!['before', 'after'].includes(phase)) throw new Error('Expected before or after');
const targets = [
  ['dineflow-postgres-dev', 'dineflow', 'dineflow_ramanam'],
  ['dineflow-postgres-dev', 'dineflow', 'dineflow_dev'],
  ['dineflow-postgres-test', 'dineflow_test', 'dineflow_test'],
  ['dineflow-m1a-postgres', 'dineflow_spike', 'dineflow_m1a_spike'],
];
const sql = `SELECT json_build_object(
  'objects', (SELECT coalesce(json_agg(row_to_json(x) ORDER BY x.schema_name, x.object_name), '[]'::json) FROM (
    SELECT n.nspname AS schema_name, c.relname AS object_name, c.relkind AS kind,
      pg_get_userbyid(c.relowner) AS owner_name, c.relacl::text AS acl
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname NOT IN ('pg_catalog','information_schema','_dineflow_verify')
      AND c.relkind IN ('r','p','S','v','m')
  ) x),
  'columns', (SELECT coalesce(json_agg(row_to_json(x) ORDER BY x.schema_name, x.table_name, x.ordinal), '[]'::json) FROM (
    SELECT n.nspname AS schema_name, c.relname AS table_name, a.attnum AS ordinal,
      a.attname AS column_name, format_type(a.atttypid,a.atttypmod) AS type_name,
      a.attnotnull AS not_null, a.attidentity AS identity_kind, a.attgenerated AS generated_kind,
      pg_get_expr(d.adbin,d.adrelid) AS default_expr
    FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum
    WHERE a.attnum>0 AND NOT a.attisdropped
      AND n.nspname NOT IN ('pg_catalog','information_schema','_dineflow_verify')
      AND c.relkind IN ('r','p','v','m')
  ) x),
  'constraints', (SELECT coalesce(json_agg(row_to_json(x) ORDER BY x.schema_name, x.table_name, x.constraint_name), '[]'::json) FROM (
    SELECT n.nspname AS schema_name, c.relname AS table_name, con.conname AS constraint_name,
      pg_get_constraintdef(con.oid,true) AS definition
    FROM pg_constraint con JOIN pg_class c ON c.oid=con.conrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname NOT IN ('pg_catalog','information_schema','_dineflow_verify')
  ) x),
  'indexes', (SELECT coalesce(json_agg(row_to_json(x) ORDER BY x.schemaname, x.tablename, x.indexname), '[]'::json)
    FROM pg_indexes x WHERE x.schemaname NOT IN ('pg_catalog','information_schema','_dineflow_verify')),
  'sequences', (SELECT coalesce(json_agg(row_to_json(x) ORDER BY x.schemaname, x.sequencename), '[]'::json)
    FROM pg_sequences x WHERE x.schemaname NOT IN ('pg_catalog','information_schema','_dineflow_verify')),
  'schema_acl', (SELECT coalesce(json_agg(row_to_json(x) ORDER BY x.schema_name), '[]'::json) FROM (
    SELECT n.nspname AS schema_name, pg_get_userbyid(n.nspowner) AS owner_name, n.nspacl::text AS acl
    FROM pg_namespace n WHERE n.nspname NOT IN ('pg_catalog','information_schema','_dineflow_verify')
  ) x)
)::text;`;

const records = {};
for (const [container, user, db] of targets) {
  const raw = execFileSync('docker', ['exec', '-i', container, 'psql', '-U', user, '-d', db, '-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1'],
    { input: sql, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
  const catalog = JSON.parse(raw);
  records[`${container}/${db}`] = {
    sha256: createHash('sha256').update(JSON.stringify(catalog)).digest('hex'),
    counts: Object.fromEntries(Object.entries(catalog).map(([key, value]) => [key, value.length])),
    catalog,
  };
}
const out = { capturedAt: new Date().toISOString(), phase, records };
const file = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(?:[A-Za-z]:)/, (m) => m.slice(1))), `schema-${phase}.json`);
writeFileSync(file, JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify({ phase, records: Object.fromEntries(Object.entries(records).map(([key, value]) => [key, { sha256: value.sha256, counts: value.counts }])) }, null, 2));
