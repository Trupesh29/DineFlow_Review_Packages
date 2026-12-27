// R04 focused manual retest environment (Skydive browser + owner phone). Owned, disposable, STOP-ONLY.
// Usage: node env.mjs up | status | verify | backup <label> | restore <label> | stop | start | expose-lan <ipv4>
//   up        : precondition checks, back up repo build output, build the accepted candidate, provision labelled
//               Postgres (loopback) + non-superuser role + Ramanam seed + audit fixture chef, start API + proxies.
//   backup    : pg_dump -Fc of the fixture DB into backups/<label>.dump (+ SHA256SUMS, verified by pg_restore --list).
//   restore   : restore the fixture DB from backups/<label>.dump (API paused during restore). Fixture DB only.
//   stop      : STOP-ONLY. Stops this run's API/proxy processes (command line verified) and `docker stop` of the
//               labelled container. Never removes a container, volume, backup, evidence or build output.
//   start     : restart a stopped environment (label + build-output hash verified). LAN is never re-exposed.
//   expose-lan: REFUSES unless env DINEFLOW_R04_LAN_APPROVED equals the given IPv4 (explicit owner approval).
// No destroy mode exists. Deleting the container/volume needs a separate owner decision.
import { execFileSync, execSync, spawn } from 'node:child_process';
import { createHash, randomBytes, X509Certificate, createPrivateKey } from 'node:crypto';
import { appendFileSync, closeSync, copyFileSync, cpSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const REPO = 'F:\\DineFlow';
const ACCEPTED = '469ebadd5271a622ea0c83f8c7517f015b1380f7';
const PKG = 'F:/DineFlow-Review-Packages/R04_HANDOFF_ENV_20261223T065624Z-claude';
const RUN = '20261223T065624Z-r04env';
const LABEL = 'dineflow.r04env.run';
const PG = 'dineflow-r04env-pg-0656';
const VOL = 'dineflow_r04env_pgdata_0656';
const DB = 'dineflow_verify_r04env_0656';
const ROLE = 'dineflow_r04env_rt';
const PG_IMAGE = 'postgres:17-alpine@sha256:f9cf3e1f0066f0eb0c48707d864f0ac5941e9ff454a072077d97a4d278d07d73';
const PORTS = { pg: 5468, api: 3068, http: 8118, https: 8463 };
const RT = `${PKG}/runtime`;
const STATE = `${RT}/state.json`;
const SECRETS = `${RT}/secrets.json`;
const LOG = `${PKG}/logs/env-actions.log`;
const DIST_DIRS = ['apps/api/dist', 'apps/guest/dist', 'apps/operations/dist', 'packages/api-client/dist', 'packages/contracts/dist', 'packages/ui/dist'];

const note = (m) => { const line = `[${new Date().toISOString()}] ${m}`; appendFileSync(LOG, line + '\n'); console.log(line); };
const sha = (b) => createHash('sha256').update(b).digest('hex');
const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: 'utf8', ...opts });
const isFree = (port, host = '127.0.0.1') => new Promise((r) => { const s = net.createServer(); s.once('error', () => r(false)); s.listen(port, host, () => s.close(() => r(true))); });
const loadState = () => JSON.parse(readFileSync(STATE, 'utf8'));
const saveState = (s) => writeFileSync(STATE, JSON.stringify(s, null, 2));
const secrets = () => JSON.parse(readFileSync(SECRETS, 'utf8'));
const label = () => { try { return sh('docker', ['inspect', PG, '--format', `{{index .Config.Labels "${LABEL}"}}`]).trim(); } catch { return null; } };
const psqlSuper = (sql) => sh('docker', ['exec', '-i', PG, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'], { input: sql }).trim();
const psqlRole = (sql) => sh('docker', ['exec', '-i', '-e', `PGPASSWORD=${secrets().role}`, PG, 'psql', '-X', '-q', '-A', '-t', '-F', '|', '-v', 'ON_ERROR_STOP=1', '-h', '127.0.0.1', '-U', ROLE, '-d', DB], { input: sql }).trim();
const dbUrl = () => `postgresql://${ROLE}:${secrets().role}@127.0.0.1:${PORTS.pg}/${DB}?schema=public`;

function distManifest() {
  const out = {};
  for (const d of DIST_DIRS) {
    const root = path.join(REPO, d);
    const walk = (dir) => { for (const e of readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p); else out[path.relative(REPO, p).split(path.sep).join('/')] = sha(readFileSync(p)); } };
    if (existsSync(root)) walk(root);
  }
  return out;
}
const manifestHash = (m) => sha(JSON.stringify(Object.entries(m).sort()));

function assertCandidate() {
  const head = sh('git', ['-C', REPO, 'rev-parse', 'HEAD']).trim();
  if (head !== ACCEPTED) throw new Error(`HEAD ${head} is not the accepted candidate ${ACCEPTED}`);
  const appChanges = sh('git', ['-C', REPO, 'status', '--porcelain', '--', 'apps', 'packages', 'pnpm-lock.yaml', 'package.json']).trim();
  if (appChanges) throw new Error(`application tree differs from the accepted candidate:\n${appChanges}`);
}

function makeCert(ips) {
  const tlsDir = `${RT}/tls`;
  mkdirSync(tlsDir, { recursive: true });
  // Host OpenSSL resolved by the repository's fail-closed helper (OpenSSL >= 3).
  return import(pathToFileURL(`${REPO}/scripts/verification/m1-tls.mjs`).href).then(({ resolveOpenssl }) => {
    const ossl = resolveOpenssl();
    const tag = ips.join('_').replace(/[^0-9_]/g, '-');
    const cert = `${tlsDir}/cert-${tag}.pem`;
    const key = `${tlsDir}/key-${tag}.pem`;
    const san = ['DNS:localhost', ...ips.map((ip) => `IP:${ip}`)].join(',');
    execFileSync(ossl.path, ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '3', '-subj', '/CN=DineFlow R04 handoff (disposable)', '-addext', `subjectAltName=${san}`], { stdio: 'ignore' });
    const x = new X509Certificate(readFileSync(cert));
    if (!x.checkPrivateKey(createPrivateKey(readFileSync(key)))) throw new Error('cert/key mismatch');
    for (const ip of ips) if (!x.subjectAltName.includes(`IP Address:${ip}`)) throw new Error(`SAN missing ${ip}`);
    const days = (new Date(x.validTo) - new Date(x.validFrom)) / 86400000;
    if (days > 3.01) throw new Error('validity too long');
    return { cert, key, fingerprint256: x.fingerprint256, validTo: x.validTo, san: x.subjectAltName, openssl: ossl.versionText };
  });
}

function spawnDetached(name, args, env) {
  const fd = openSync(`${RT}/${name}.log`, 'a');
  const child = spawn(process.execPath, args, { cwd: REPO, detached: true, stdio: ['ignore', fd, fd], env });
  closeSync(fd); child.unref();
  return child.pid;
}

function startProcesses(state, lanIp = null) {
  const origins = [`http://127.0.0.1:${PORTS.http}`, `http://localhost:${PORTS.http}`, `https://127.0.0.1:${PORTS.https}`, `https://localhost:${PORTS.https}`];
  if (lanIp) origins.push(`https://${lanIp}:${PORTS.https}`);
  state.pids = {};
  state.pids.api = spawnDetached('api', ['apps/api/dist/main.js'], { ...process.env, NODE_ENV: 'development', DATABASE_URL: dbUrl(), HOST: '127.0.0.1', PORT: String(PORTS.api), CORS_ORIGINS: origins.join(','), TRUST_PROXY: 'loopback', DEMO_SEED_ENABLED: 'false' });
  const proxy = `${PKG}/tools/web-proxy-env.mjs`;
  state.pids.webHttp = spawnDetached('web-http', [proxy, '127.0.0.1', String(PORTS.http), String(PORTS.api), REPO], process.env);
  state.pids.webHttps = spawnDetached('web-https', [proxy, '127.0.0.1', String(PORTS.https), String(PORTS.api), REPO, state.tls.loopback.cert, state.tls.loopback.key], process.env);
  if (lanIp) state.pids.webLan = spawnDetached('web-lan', [proxy, lanIp, String(PORTS.https), String(PORTS.api), REPO, state.tls.lan.cert, state.tls.lan.key], process.env);
  state.corsOrigins = origins;
  saveState(state);
}

async function waitReady() {
  for (let i = 0; i < 120; i++) {
    try { const r = await fetch(`http://127.0.0.1:${PORTS.http}/api/v1/health/ready`); if (r.ok) return true; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('environment not ready');
}

function cmdline(pid) { try { return sh('powershell', ['-NoProfile', '-c', `(Get-CimInstance Win32_Process -Filter "ProcessId=${pid}").CommandLine`]).trim(); } catch { return ''; } }
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

function stopProcesses(state) {
  for (const [name, pid] of Object.entries(state.pids ?? {})) {
    if (!pid || !alive(pid)) continue;
    const cl = cmdline(pid);
    const ok = name === 'api' ? cl.includes('apps/api/dist/main.js') : cl.includes('web-proxy-env.mjs');
    if (!ok) { note(`REFUSED to stop pid ${pid} (${name}): command line mismatch`); continue; }
    execFileSync('taskkill', ['/PID', String(pid), '/F'], { stdio: 'ignore' });
    note(`stopped ${name} pid ${pid}`);
  }
}

async function up() {
  if (existsSync(STATE)) throw new Error('state exists: use start/status');
  assertCandidate();
  if (sh('docker', ['ps', '-a', '--format', '{{.Names}}']).split(/\r?\n/).includes(PG)) throw new Error(`${PG} pre-exists; refusing to adopt`);
  if (sh('docker', ['volume', 'ls', '--format', '{{.Name}}']).split(/\r?\n/).includes(VOL)) throw new Error(`${VOL} pre-exists; refusing to adopt`);
  for (const [k, p] of Object.entries(PORTS)) if (!(await isFree(p))) throw new Error(`port ${k}=${p} busy`);
  mkdirSync(RT, { recursive: true });
  // 1. Back up the repository's current build output, then build the accepted candidate.
  const before = distManifest();
  const bk = `${PKG}/dist-backup-original`;
  for (const d of DIST_DIRS) if (existsSync(path.join(REPO, d))) cpSync(path.join(REPO, d), path.join(bk, d), { recursive: true });
  writeFileSync(`${PKG}/dist-backup-original.manifest.json`, JSON.stringify(before, null, 1));
  note(`backed up repo build output: ${Object.keys(before).length} files, manifest ${manifestHash(before)}`);
  execSync('pnpm build', { cwd: REPO, stdio: ['ignore', openSync(`${PKG}/logs/build.log`, 'w'), openSync(`${PKG}/logs/build.log`, 'a')] });
  const built = distManifest();
  note(`built accepted candidate ${ACCEPTED}: ${Object.keys(built).length} files, manifest ${manifestHash(built)}`);
  // 2. Owned Postgres, loopback only.
  const s = { pgSuper: randomBytes(24).toString('base64url'), role: randomBytes(24).toString('base64url'), staff: `R04env!${randomBytes(9).toString('hex')}` };
  writeFileSync(SECRETS, JSON.stringify(s, null, 2));
  const state = { run: RUN, label: `${LABEL}=${RUN}`, accepted: ACCEPTED, ports: PORTS, created: [], distManifestHash: manifestHash(built), originalDistManifestHash: manifestHash(before) };
  saveState(state);
  sh('docker', ['volume', 'create', '--label', `${LABEL}=${RUN}`, VOL]); state.created.push(`volume:${VOL}`); saveState(state);
  sh('docker', ['run', '-d', '--name', PG, '--label', `${LABEL}=${RUN}`, '--restart', 'no', '-e', 'POSTGRES_USER=postgres', '-e', `POSTGRES_PASSWORD=${s.pgSuper}`, '-e', 'POSTGRES_DB=postgres', '-p', `127.0.0.1:${PORTS.pg}:5432`, '-v', `${VOL}:/var/lib/postgresql/data`, PG_IMAGE]);
  state.created.push(`container:${PG}`); saveState(state);
  for (let i = 0; ; i++) { try { sh('docker', ['exec', PG, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres'], { stdio: 'ignore' }); psqlSuper('SELECT 1;'); break; } catch { if (i > 80) throw new Error('pg not ready'); await new Promise((r) => setTimeout(r, 500)); } }
  psqlSuper(`CREATE ROLE ${ROLE} WITH LOGIN PASSWORD '${s.role}' NOSUPERUSER NOCREATEDB NOCREATEROLE;\nCREATE DATABASE ${DB} OWNER ${ROLE};\nREVOKE ALL ON DATABASE postgres FROM PUBLIC; REVOKE ALL ON DATABASE template1 FROM PUBLIC;`);
  const identity = psqlRole("SELECT current_database()||'|'||current_user||'|'||(SELECT rolsuper FROM pg_roles WHERE rolname=current_user)::text;");
  if (identity !== `${DB}|${ROLE}|false`) throw new Error(`identity mismatch ${identity}`);
  psqlRole(`CREATE SCHEMA r04env_owner; CREATE TABLE r04env_owner.marker(run_id text primary key, created_at timestamptz default now()); INSERT INTO r04env_owner.marker(run_id) VALUES ('${RUN}');`);
  state.identity = identity;
  saveState(state);
  await finishProvision(state);
}

/** Seed, fixture chef, TLS and processes. Also the `resume` path after an interrupted `up` (same labelled container). */
async function finishProvision(state) {
  if (label() !== RUN) throw new Error('container label mismatch');
  const marker = psqlRole('SELECT run_id FROM r04env_owner.marker;');
  if (marker !== RUN) throw new Error(`ownership marker mismatch: ${marker}`);
  const identity = psqlRole("SELECT current_database()||'|'||current_user||'|'||(SELECT rolsuper FROM pg_roles WHERE rolname=current_user)::text;");
  if (identity !== `${DB}|${ROLE}|false`) throw new Error(`identity mismatch ${identity}`);
  state.identity = identity;
  const s = secrets();
  const env = { ...process.env, NODE_ENV: 'development', DATABASE_URL: dbUrl(), DEMO_SEED_ENABLED: 'true', DEMO_STAFF_PASSWORD: s.staff, DINEFLOW_DATASET: 'ramanam' };
  execSync('pnpm --filter @dineflow/api prisma:migrate:deploy', { cwd: REPO, env, stdio: 'ignore' });
  execSync('pnpm --filter @dineflow/api prisma:seed', { cwd: REPO, env, stdio: 'ignore' });
  // Audit-equivalent fixture chef (sixth account) owning the Dosa station, as in the accepted review runs.
  psqlRole(`WITH r AS (SELECT id FROM restaurants WHERE slug='ramanam'), k_role AS (SELECT id FROM roles WHERE key='KITCHEN'),
k_main AS (SELECT u.id,u.password_hash,u.restaurant_id FROM users u JOIN r ON u.restaurant_id=r.id WHERE u.login='kitchen@ramanam.demo'),
ins_user AS (INSERT INTO users (id,restaurant_id,name,login,password_hash,active,version,created_at,updated_at)
  SELECT gen_random_uuid(),k_main.restaurant_id,'Fixture Dosa Chef','kitchen-dosa@ramanam.demo',k_main.password_hash,true,1,NOW(),NOW() FROM k_main RETURNING id,restaurant_id),
ins_role AS (INSERT INTO user_roles (user_id,role_id) SELECT ins_user.id,k_role.id FROM ins_user,k_role),
st AS (SELECT ks.id FROM kitchen_stations ks JOIN r ON ks.restaurant_id=r.id WHERE ks.name='Dosa'),
del AS (DELETE FROM kitchen_staff_assignments ksa USING k_main,st WHERE ksa.user_id=k_main.id AND ksa.station_id=st.id)
INSERT INTO kitchen_staff_assignments (user_id,station_id,restaurant_id) SELECT ins_user.id,st.id,ins_user.restaurant_id FROM ins_user,st;`);
  state.seedCounts = JSON.parse(psqlRole(`SELECT json_build_object('categories',(SELECT count(*) FROM menu_categories),'items',(SELECT count(*) FROM menu_items),'fixed',(SELECT count(*) FROM menu_items WHERE pricing_status='FIXED'),'priceRequired',(SELECT count(*) FROM menu_items WHERE pricing_status='PRICE_REQUIRED'),'stations',(SELECT count(*) FROM kitchen_stations WHERE active),'areas',(SELECT count(*) FROM dining_areas),'tables',(SELECT count(*) FROM restaurant_tables),'users',(SELECT count(*) FROM users))::text;`));
  // 3. Loopback TLS certificate, then API + HTTP + HTTPS proxies (all 127.0.0.1).
  state.tls = { loopback: await makeCert(['127.0.0.1']) };
  saveState(state);
  startProcesses(state);
  await waitReady();
  note(`UP ${JSON.stringify({ identity, seedCounts: state.seedCounts, pids: state.pids, tls: state.tls.loopback.fingerprint256 })}`);
}

function backup(lbl) {
  if (!/^[a-z0-9-]+$/.test(lbl)) throw new Error('label must be [a-z0-9-]+');
  const file = `${PKG}/backups/${lbl}.dump`;
  if (existsSync(file)) throw new Error(`${file} exists; backups are never overwritten`);
  const dump = execFileSync('docker', ['exec', '-e', `PGPASSWORD=${secrets().role}`, PG, 'pg_dump', '-h', '127.0.0.1', '-U', ROLE, '-d', DB, '-Fc'], { maxBuffer: 1 << 30 });
  writeFileSync(file, dump);
  const list = execFileSync('docker', ['exec', '-i', PG, 'pg_restore', '--list'], { input: dump, encoding: 'utf8', maxBuffer: 1 << 28 });
  const entries = list.split(/\r?\n/).filter((l) => /^\d+;/.test(l)).length;
  const counts = psqlRole("SELECT (SELECT count(*) FROM orders)||'|'||(SELECT count(*) FROM dining_sessions)||'|'||(SELECT count(*) FROM payments)||'|'||(SELECT count(*) FROM receipts);");
  appendFileSync(`${PKG}/backups/SHA256SUMS`, `${sha(dump)}  ${lbl}.dump\n`);
  note(`backup ${lbl}: ${dump.length} bytes sha256 ${sha(dump)} toc=${entries} orders|sessions|payments|receipts=${counts}`);
}

async function restore(lbl) {
  const file = `${PKG}/backups/${lbl}.dump`;
  const dump = readFileSync(file);
  const sums = readFileSync(`${PKG}/backups/SHA256SUMS`, 'utf8');
  if (!sums.includes(`${sha(dump)}  ${lbl}.dump`)) throw new Error('backup hash mismatch; refusing to restore');
  if (label() !== RUN) throw new Error('container label mismatch');
  const state = loadState();
  stopProcesses(state);
  execFileSync('docker', ['exec', '-i', '-e', `PGPASSWORD=${secrets().role}`, PG, 'pg_restore', '-h', '127.0.0.1', '-U', ROLE, '-d', DB, '--clean', '--if-exists', '--no-owner', '--single-transaction'], { input: dump, stdio: ['pipe', 'ignore', 'pipe'] });
  note(`restored ${DB} from ${lbl} (${sha(dump)})`);
  startProcesses(state);
  await waitReady();
  note(`restarted after restore: ${JSON.stringify(state.pids)}`);
}

function stop() {
  const state = loadState();
  stopProcesses(state);
  if (label() === RUN) { sh('docker', ['stop', PG]); note(`docker stop ${PG} (container and volume retained)`); }
  else note(`container label mismatch or absent; nothing stopped in Docker`);
  state.stoppedAt = new Date().toISOString(); state.lanExposed = false; saveState(state);
}

async function start() {
  assertCandidate();
  const state = loadState();
  if (label() !== RUN) throw new Error('container label mismatch');
  const now = manifestHash(distManifest());
  if (now !== state.distManifestHash) throw new Error(`build output changed since up (${now}); rebuild/restore the candidate build first`);
  sh('docker', ['start', PG]);
  for (let i = 0; ; i++) { try { sh('docker', ['exec', PG, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres'], { stdio: 'ignore' }); break; } catch { if (i > 80) throw new Error('pg not ready'); await new Promise((r) => setTimeout(r, 500)); } }
  startProcesses(state);
  await waitReady();
  delete state.stoppedAt; state.lanExposed = false; saveState(state);
  note(`started (loopback only): ${JSON.stringify(state.pids)}`);
}

async function exposeLan(ip) {
  const privateIp = /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(ip) || /^192\.168\.\d{1,3}\.\d{1,3}$/.test(ip) || /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(ip);
  if (!privateIp) throw new Error('only a private RFC1918 IPv4 is allowed');
  if (process.env.DINEFLOW_R04_LAN_APPROVED !== ip) throw new Error('REFUSED: LAN exposure needs explicit owner approval (set DINEFLOW_R04_LAN_APPROVED to the approved IPv4)');
  const local = sh('powershell', ['-NoProfile', '-c', '(Get-NetIPAddress -AddressFamily IPv4).IPAddress']).split(/\r?\n/).map((x) => x.trim());
  if (!local.includes(ip)) throw new Error(`${ip} is not an address of this host`);
  if (!(await isFree(PORTS.https, ip))) throw new Error(`${ip}:${PORTS.https} busy`);
  const state = loadState();
  state.tls.lan = await makeCert(['127.0.0.1', ip]);
  stopProcesses(state);
  startProcesses(state, ip);
  await waitReady();
  state.lanExposed = { ip, port: PORTS.https, at: new Date().toISOString() }; saveState(state);
  note(`LAN EXPOSED (owner-approved) https://${ip}:${PORTS.https} only; API and Postgres remain loopback; cert ${state.tls.lan.fingerprint256}`);
}

function status() {
  const st = existsSync(STATE) ? loadState() : null;
  const c = (() => { try { return sh('docker', ['inspect', PG, '--format', '{{.State.Status}}']).trim(); } catch { return 'absent'; } })();
  console.log(JSON.stringify({ container: c, label: label(), pids: st?.pids, alive: Object.fromEntries(Object.entries(st?.pids ?? {}).map(([k, p]) => [k, alive(p)])), lanExposed: st?.lanExposed ?? false, stoppedAt: st?.stoppedAt, distUnchanged: st ? manifestHash(distManifest()) === st.distManifestHash : null }, null, 1));
}

const [cmd, arg] = process.argv.slice(2);
mkdirSync(`${PKG}/logs`, { recursive: true });
if (cmd === 'up') await up();
else if (cmd === 'resume') { assertCandidate(); const st = loadState(); if (st.pids) throw new Error('already provisioned'); if (manifestHash(distManifest()) !== st.distManifestHash) throw new Error('build output changed'); await finishProvision(st); }
else if (cmd === 'restore-dist') {
  // Only once the environment is stopped: put back the repository build output that `up` backed up.
  const st = loadState();
  if (!st.stoppedAt || Object.values(st.pids ?? {}).some(alive)) throw new Error('stop the environment first');
  const want = JSON.parse(readFileSync(`${PKG}/dist-backup-original.manifest.json`, 'utf8'));
  for (const d of DIST_DIRS) { const src = path.join(`${PKG}/dist-backup-original`, d); if (!existsSync(src)) continue; rmSync(path.join(REPO, d), { recursive: true, force: true }); cpSync(src, path.join(REPO, d), { recursive: true }); }
  const now = distManifest();
  if (manifestHash(now) !== manifestHash(want)) throw new Error('restored build output does not match the backup manifest');
  note(`restored original repo build output (${Object.keys(now).length} files, ${manifestHash(now)})`);
}
else if (cmd === 'backup') backup(arg);
else if (cmd === 'restore') await restore(arg);
else if (cmd === 'stop') stop();
else if (cmd === 'start') await start();
else if (cmd === 'expose-lan') await exposeLan(arg);
else status();
