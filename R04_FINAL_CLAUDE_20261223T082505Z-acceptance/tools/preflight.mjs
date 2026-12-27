// R04_I_CLAUDE independent review: read-only protected-state snapshot (adapted from R04_K preflight.mjs).
// Usage: node preflight.mjs snapshot <label> | node preflight.mjs compare <before> <after>
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const REPO = 'F:/DineFlow';
const PKG = 'F:/DineFlow-Review-Packages/R04_FINAL_CLAUDE_20261223T082505Z-acceptance';
const OUT = `${PKG}/evidence/preflight`;
const { captureResourceSnapshot, fingerprintDatabaseDual } = await import(pathToFileURL(`${REPO}/scripts/verification/m2h/resource-audit.mjs`).href);

const sha = (b) => createHash('sha256').update(b).digest('hex');
const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, ...opts });
const psql = (container, user, db, sql) =>
  sh('docker', ['exec', '-i', container, 'psql', '-U', user, '-d', db, '-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1'], { input: sql, stdio: ['pipe', 'pipe', 'pipe'] }).trim();

const NS = "NOT IN ('pg_catalog','information_schema','pg_toast','_dineflow_verify')";
const CATALOG = {
  columns: `SELECT table_schema||'.'||table_name||'.'||column_name||'|'||data_type||'|'||is_nullable||'|'||coalesce(column_default,'') FROM information_schema.columns WHERE table_schema ${NS}`,
  indexes: `SELECT schemaname||'.'||indexname||'|'||indexdef FROM pg_indexes WHERE schemaname ${NS}`,
  constraints: `SELECT n.nspname||'.'||c.conname||'|'||pg_get_constraintdef(c.oid) FROM pg_constraint c JOIN pg_namespace n ON n.oid=c.connamespace WHERE n.nspname ${NS}`,
  sequences: `SELECT schemaname||'.'||sequencename||'|'||coalesce(last_value::text,'null') FROM pg_sequences WHERE schemaname ${NS}`,
  relationAcl: `SELECT n.nspname||'.'||c.relname||'|'||c.relkind::text||'|'||pg_get_userbyid(c.relowner)||'|'||coalesce(c.relacl::text,'default') FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname ${NS}`,
  schemaAcl: `SELECT nspname||'|'||pg_get_userbyid(nspowner)||'|'||coalesce(nspacl::text,'default') FROM pg_namespace WHERE nspname ${NS}`,
  databaseAcl: `SELECT datname||'|'||pg_get_userbyid(datdba)||'|'||coalesce(datacl::text,'default') FROM pg_database WHERE datname=current_database()`,
  defaultAcl: `SELECT pg_get_userbyid(defaclrole)||'|'||defaclobjtype::text||'|'||defaclacl::text FROM pg_default_acl`,
  triggers: `SELECT c.relname||'.'||t.tgname||'|'||pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE NOT t.tgisinternal AND n.nspname ${NS}`,
  functions: `SELECT n.nspname||'.'||p.proname||'|'||md5(coalesce(p.prosrc,'')) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname ${NS}`,
  enums: `SELECT t.typname||'|'||e.enumlabel||'|'||e.enumsortorder FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid`,
};
function catalogOf(container, user, db) {
  const out = {};
  for (const [k, q] of Object.entries(CATALOG)) {
    out[k] = psql(container, user, db, `BEGIN TRANSACTION READ ONLY;\nSELECT count(*)::text||':'||md5(coalesce(string_agg(x, E'\\n' ORDER BY x),'empty')) FROM (${q}) s(x);\nCOMMIT;`);
  }
  return out;
}

const PROTECTED = [
  ['dineflow-postgres-dev', 'dineflow', 'dineflow_ramanam'],
  ['dineflow-postgres-dev', 'dineflow', 'dineflow_dev'],
  ['dineflow-postgres-test', 'dineflow_test', 'dineflow_test'],
  ['dineflow-m1a-postgres', 'dineflow_spike', 'dineflow_m1a_spike'],
];
const CLUSTERS = [['dineflow-postgres-dev', 'dineflow'], ['dineflow-postgres-test', 'dineflow_test'], ['dineflow-m1a-postgres', 'dineflow_spike']];

function walkHashes(root, skip = () => false) {
  const out = {};
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      const rel = path.relative(root, p).split(path.sep).join('/');
      if (skip(rel)) continue;
      if (e.isDirectory()) walk(p);
      else out[rel] = sha(readFileSync(p));
    }
  };
  if (existsSync(root)) walk(root);
  return out;
}

async function snapshot(label) {
  const base = await captureResourceSnapshot(REPO);
  const snap = { label, capturedAt: new Date().toISOString(), tags: base.tags, historicalFiles: base.historicalFiles, docker: base.docker, clusters: base.clusters };
  snap.protected = {};
  for (const [c, u, d] of PROTECTED) snap.protected[`${c}/${d}`] = { data: fingerprintDatabaseDual(c, u, d), catalog: catalogOf(c, u, d) };
  snap.roles = {};
  snap.otherDatabases = {};
  for (const [c, u] of CLUSTERS) {
    snap.roles[c] = psql(c, u, 'postgres', `SELECT rolname||'|'||rolsuper||'|'||rolcreatedb||'|'||rolcreaterole||'|'||rolcanlogin||'|'||rolreplication||'|'||coalesce((SELECT string_agg(g.rolname, ',' ORDER BY g.rolname) FROM pg_auth_members m JOIN pg_roles g ON g.oid=m.roleid WHERE m.member=r.oid),'') FROM pg_roles r WHERE rolname NOT LIKE 'pg\\_%' ORDER BY 1;`);
    const dbs = psql(c, u, 'postgres', "SELECT datname FROM pg_database WHERE NOT datistemplate AND datname<>'postgres' ORDER BY 1;").split(/\r?\n/).filter(Boolean);
    for (const d of dbs) {
      if (PROTECTED.some(([pc, , pd]) => pc === c && pd === d)) continue;
      snap.otherDatabases[`${c}/${d}`] = { data: fingerprintDatabaseDual(c, u, d), catalog: catalogOf(c, u, d) };
    }
  }
  const ids = sh('docker', ['ps', '-a', '-q', '--no-trunc']).split(/\s+/).filter(Boolean);
  snap.containers = {};
  for (const id of ids) {
    const j = JSON.parse(sh('docker', ['inspect', id]))[0];
    snap.containers[j.Name] = {
      id: j.Id, image: j.Config.Image, state: j.State.Status, restart: j.HostConfig.RestartPolicy.Name,
      ports: j.HostConfig.PortBindings, mounts: j.Mounts.map((m) => `${m.Type}:${m.Name ?? m.Source}->${m.Destination}`).sort(),
    };
  }
  snap.volumes = sh('docker', ['volume', 'ls', '--format', '{{.Name}}']).split(/\r?\n/).filter(Boolean).sort();
  snap.networks = sh('docker', ['network', 'ls', '--format', '{{.ID}} {{.Name}} {{.Driver}}']).split(/\r?\n/).filter(Boolean).sort();
  snap.listeners = sh('powershell', ['-NoProfile', '-c', "Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -in 80,443,3000,3010,3046,5173,5174,5175,5433,5434,5435,5436,5446,8080,8090,8096,8098,8443,3048,5448,5468,3068,8118,8463 } | ForEach-Object { \"$($_.LocalAddress):$($_.LocalPort)\" } | Sort-Object -Unique"]).split(/\r?\n/).filter(Boolean);
  snap.git = {
    head: sh('git', ['-C', REPO, 'rev-parse', 'HEAD']).trim(),
    branch: sh('git', ['-C', REPO, 'branch', '--show-current']).trim(),
    refs: sh('git', ['-C', REPO, 'for-each-ref', '--format=%(refname) %(objecttype) %(objectname) %(*objectname)']).split(/\r?\n/).filter(Boolean),
    trackedDirty: sh('git', ['-C', REPO, 'status', '--porcelain', '--untracked-files=no']).split(/\r?\n/).filter(Boolean),
    worktrees: sh('git', ['-C', REPO, 'worktree', 'list']).split(/\r?\n/).filter(Boolean),
  };
  const untracked = sh('git', ['-C', REPO, 'ls-files', '--others', '--exclude-standard', '-z']).split('\0').filter(Boolean).sort();
  snap.untracked = Object.fromEntries(untracked.map((f) => [f, sha(readFileSync(path.join(REPO, f)))]));
  snap.dist = {};
  for (const d of ['apps/api/dist', 'apps/guest/dist', 'apps/operations/dist', 'packages/api-client/dist', 'packages/contracts/dist', 'packages/ui/dist']) snap.dist[d] = walkHashes(`${REPO}/${d}`);
  snap.packages = {};
  for (const n of ['R04P01_20261222T130500Z-r04p01', 'R04_DIAGNOSIS_20261222T141310Z-codex', 'R04_H_20261222T142458Z-r04h-claude', 'R04_H_CONT_20261222T164405Z-claude', 'R04_H_GUEST_20261222T180722Z-claude', 'R04_H_IDEM_20261222T185908Z-claude', 'R04_I_20261223T041609Z-codex', 'R04_J_ORDER_20261223T044656Z-claude', 'R04_K_20261223T053812Z-codex', 'R04_I_CLAUDE_20261223T060253Z-independent', 'R04_HANDOFF_ENV_20261223T065624Z-claude']) {
    snap.packages[n] = walkHashes(`F:/DineFlow-Review-Packages/${n}`);
  }
  mkdirSync(OUT, { recursive: true });
  const body = JSON.stringify(snap, null, 1);
  writeFileSync(`${OUT}/${label}.json`, body);
  console.log(`${label}: sha256=${sha(body)}`);
  console.log(`protected=${Object.keys(snap.protected).length} otherDbs=${Object.keys(snap.otherDatabases).length} containers=${Object.keys(snap.containers).length} volumes=${snap.volumes.length} networks=${snap.networks.length}`);
  console.log(`tags=${snap.git.refs.filter((r) => r.startsWith('refs/tags/')).length} hist=${snap.historicalFiles.checked} histMismatch=${snap.historicalFiles.mismatches.length} untracked=${untracked.length} distFiles=${Object.values(snap.dist).reduce((n, o) => n + Object.keys(o).length, 0)}`);
  console.log(`packages=${Object.entries(snap.packages).map(([k, v]) => `${k.slice(0, 8)}:${Object.keys(v).length}`).join(' ')} listeners=${snap.listeners.join(',')}`);
}

function compare(a, b) {
  const A = JSON.parse(readFileSync(`${OUT}/${a}.json`, 'utf8'));
  const B = JSON.parse(readFileSync(`${OUT}/${b}.json`, 'utf8'));
  const J = JSON.stringify;
  const diffKeys = (x = {}, y = {}) => [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((k) => J(x[k]) !== J(y[k]));
  const result = {
    protected: diffKeys(A.protected, B.protected),
    otherDatabases: diffKeys(A.otherDatabases, B.otherDatabases),
    roles: diffKeys(A.roles, B.roles),
    clusters: diffKeys(A.clusters, B.clusters),
    containers: diffKeys(A.containers, B.containers),
    volumesRemoved: A.volumes.filter((v) => !B.volumes.includes(v)),
    volumesAdded: B.volumes.filter((v) => !A.volumes.includes(v)),
    networksChanged: [...A.networks.filter((v) => !B.networks.includes(v)), ...B.networks.filter((v) => !A.networks.includes(v))],
    listeners: J(A.listeners) === J(B.listeners) ? [] : { before: A.listeners, after: B.listeners },
    tags: J(A.git.refs.filter((r) => r.startsWith('refs/tags/'))) === J(B.git.refs.filter((r) => r.startsWith('refs/tags/'))) ? [] : ['CHANGED'],
    refs: [...A.git.refs.filter((r) => !B.git.refs.includes(r)), ...B.git.refs.filter((r) => !A.git.refs.includes(r))],
    historicalMismatches: B.historicalFiles.mismatches,
    untracked: diffKeys(A.untracked, B.untracked),
    dist: Object.fromEntries(Object.keys(A.dist).map((d) => [d, diffKeys(A.dist[d], B.dist[d])]).filter(([, v]) => v.length)),
    packages: Object.fromEntries(Object.keys(A.packages).map((d) => [d, diffKeys(A.packages[d], B.packages[d])]).filter(([, v]) => v.length)),
  };
  writeFileSync(`${OUT}/compare-${a}-vs-${b}.json`, J(result, null, 2));
  console.log(J(result, null, 1));
}

const [cmd, x, y] = process.argv.slice(2);
if (cmd === 'snapshot') await snapshot(x);
else if (cmd === 'compare') compare(x, y);
else throw new Error('usage');

