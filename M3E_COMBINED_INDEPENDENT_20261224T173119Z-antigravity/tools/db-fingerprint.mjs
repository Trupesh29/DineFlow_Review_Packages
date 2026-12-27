import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const outFile = process.argv[2];
if (!outFile) throw new Error('usage: node db-fingerprint.mjs <out.json>');

function inspectEnv(container) {
  const env = JSON.parse(
    execFileSync('docker', ['inspect', '--format', '{{json .Config.Env}}', container]).toString('utf8')
  );
  const map = {};
  for (const e of env) {
    const i = e.indexOf('=');
    if (i > 0) map[e.slice(0, i)] = e.slice(i + 1);
  }
  return map;
}

function psql(container, user, db, sql) {
  return execFileSync(
    'docker',
    ['exec', '-e', 'PGOPTIONS=-c default_transaction_read_only=on', container, 'psql', '-U', user, '-d', db, '-AtF', '|', '-c', sql],
    { maxBuffer: 64 * 1024 * 1024 }
  )
    .toString('utf8')
    .replace(/\r\n/g, '\n')
    .trim();
}

function queryDb(container, db, user) {
  const sql = [
    'SELECT table_schema, table_name,',
    "  (xpath('/row/cnt/text()', query_to_xml(format('SELECT count(*) AS cnt FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text::int AS row_count,",
    "  (xpath('/row/h/text()', query_to_xml(format('SELECT coalesce(md5(string_agg(t::text, ''|'' ORDER BY t::text)), ''EMPTY'') AS h FROM %I.%I t', table_schema, table_name), false, true, '')))[1]::text AS row_hash",
    'FROM information_schema.tables',
    "WHERE table_schema = 'public' AND table_type = 'BASE TABLE'",
    'ORDER BY table_name;',
  ].join(' ');

  const out = psql(container, user, db, sql);
  const tables = out
    ? out.split('\n').map((l) => {
        const [schema, name, count, hash] = l.split('|');
        return { schema, name, count: Number(count), hash };
      })
    : [];
  const seqs = psql(
    container,
    user,
    db,
    "SELECT sequence_name FROM information_schema.sequences WHERE sequence_schema='public' ORDER BY sequence_name;"
  );
  let migrations = [];
  if (tables.some((t) => t.name === '_prisma_migrations')) {
    const mOut = psql(
      container,
      user,
      db,
      'SELECT migration_name, checksum FROM _prisma_migrations ORDER BY migration_name;'
    );
    migrations = mOut
      ? mOut.split('\n').map((l) => {
          const [name, checksum] = l.split('|');
          return { name, checksum };
        })
      : [];
  }
  return {
    container,
    db,
    tableCount: tables.length,
    publicSequences: seqs ? seqs.split('\n') : [],
    migrationsCount: migrations.length,
    migrations,
    tables,
  };
}

const devEnv = inspectEnv('dineflow-postgres-dev');
const testEnv = inspectEnv('dineflow-postgres-test');
const m1aEnv = inspectEnv('dineflow-m1a-postgres');

const dbs = [
  queryDb('dineflow-postgres-dev', 'dineflow_ramanam', devEnv.POSTGRES_USER),
  queryDb('dineflow-postgres-dev', 'dineflow_dev', devEnv.POSTGRES_USER),
  queryDb('dineflow-postgres-test', 'dineflow_test', testEnv.POSTGRES_USER),
  queryDb('dineflow-m1a-postgres', 'dineflow_m1a_spike', m1aEnv.POSTGRES_USER),
];
const testDbList = psql(
  'dineflow-postgres-test',
  testEnv.POSTGRES_USER,
  'postgres',
  'SELECT datname FROM pg_database WHERE NOT datistemplate ORDER BY datname;'
)
  .split('\n')
  .filter(Boolean);

const totalTables = dbs.reduce((s, d) => s + d.tableCount, 0);
const doc = {
  capturedAt: new Date().toISOString(),
  readOnly: true,
  totalTables,
  testContainerDbCount: testDbList.length,
  testContainerDbs: testDbList,
  dbs,
};
writeFileSync(outFile, JSON.stringify(doc, null, 2), 'utf8');
console.log(
  JSON.stringify(
    {
      totalTables,
      counts: dbs.map((d) => ({
        db: d.db,
        tables: d.tableCount,
        migs: d.migrationsCount,
        seqs: d.publicSequences.length,
      })),
      testContainerDbCount: testDbList.length,
    },
    null,
    2
  )
);
