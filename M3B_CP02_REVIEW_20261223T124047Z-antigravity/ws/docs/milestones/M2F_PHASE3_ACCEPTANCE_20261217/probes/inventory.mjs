import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const label = process.argv[2] ?? 'checkpoint-before';
if (!/^[a-z0-9-]{3,40}$/.test(label)) throw new Error('Inventory label must be 3-40 lowercase letters, digits, or hyphens.');
const outputPath = path.join(root, 'docs/milestones/M2F_PHASE3_ACCEPTANCE_20261217/evidence', `${label}-inventory.json`);
const run = (args) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 30_000 }).trim();
const result = {
  timestamp: new Date().toISOString(),
  gitHead: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
  containers: run(['ps', '-a', '--format', '{{.ID}}|{{.Names}}|{{.Image}}|{{.State}}|{{.Status}}|{{.Ports}}']).split(/\r?\n/).filter(Boolean),
  volumes: run(['volume', 'ls', '--format', '{{.Name}}|{{.Driver}}|{{.Labels}}']).split(/\r?\n/).filter(Boolean),
  networks: run(['network', 'ls', '--format', '{{.ID}}|{{.Name}}|{{.Driver}}|{{.Scope}}']).split(/\r?\n/).filter(Boolean),
  databases: {},
};

const servers = [
  { container: 'dineflow-postgres-dev', user: 'dineflow', protected: ['dineflow_ramanam', 'dineflow_dev'] },
  { container: 'dineflow-postgres-test', user: 'dineflow_test', protected: ['dineflow_test'] },
  { container: 'dineflow-m1a-postgres', user: 'dineflow_spike', protected: ['dineflow_m1a_spike'] },
];

function query(container, user, db, sql) {
  return run(['exec', container, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', user, '-d', db, '-c', `BEGIN TRANSACTION READ ONLY; ${sql}; COMMIT;`]);
}

for (const server of servers) {
  const databases = query(server.container, server.user, 'postgres', 'SELECT datname FROM pg_database WHERE NOT datistemplate ORDER BY datname').split(/\r?\n/).filter(Boolean);
  const dbResult = { databases, protected: {} };
  for (const db of server.protected) {
    if (!databases.includes(db)) {
      dbResult.protected[db] = { absent: true };
      continue;
    }
    const names = query(server.container, server.user, db,
      "SELECT schemaname || E'\\t' || tablename FROM pg_tables WHERE schemaname NOT IN ('pg_catalog','information_schema') AND tablename <> '_dineflow_verify_ownership' ORDER BY schemaname, tablename")
      .split(/\r?\n/).filter(Boolean);
    const tables = {};
    for (const entry of names) {
      const [schema, table] = entry.split('\t');
      const ident = (value) => `"${value.replaceAll('"', '""')}"`;
      const sql = `SELECT count(*)::text || '|' || md5(COALESCE(string_agg(to_jsonb(t)::text, E'\\n' ORDER BY to_jsonb(t)::text), 'empty')) FROM ${ident(schema)}.${ident(table)} t`;
      try {
        tables[`${schema}.${table}`] = query(server.container, server.user, db, sql);
      } catch (error) {
        tables[`${schema}.${table}`] = { error: String(error.stderr || error.message).split(/\r?\n/)[0] };
      }
    }
    dbResult.protected[db] = { tables };
  }
  result.databases[server.container] = dbResult;
}

writeFileSync(outputPath, `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify(result, null, 2));
