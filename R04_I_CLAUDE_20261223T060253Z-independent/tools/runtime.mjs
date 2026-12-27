// R04-H run-owned disposable runtime. Usage: node runtime.mjs up | down | status
// Resources (all named dineflow-r04h-*, labelled dineflow.r04iclaude.run): one Postgres container + volume on
// 127.0.0.1:PG_PORT, a least-privilege role owning only the fixture DB, an API process on 127.0.0.1:API_PORT
// and a static/proxy process on 127.0.0.1:WEB_PORT. Secrets live only in the owner-only RUNTIME dir.
import { execFileSync, execSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';

const REPO = 'F:\\DineFlow';
const RUN = '20261223T061500Z-r04iclaude';
const SHORT = '0615';
const RUNTIME = 'F:/DineFlow-Review-Packages/R04_I_CLAUDE_20261223T060253Z-independent/runtime';
const PKG_TOOLS = 'F:/DineFlow-Review-Packages/R04_I_CLAUDE_20261223T060253Z-independent/tools';
const PG = `dineflow-r04ic-pg-${SHORT}`;
const VOL = `dineflow_r04ic_pgdata_${SHORT}`;
const DB = `dineflow_verify_r04ic_${SHORT}`;
const ROLE = 'dineflow_r04ic_rt';
const PG_IMAGE = 'postgres:17-alpine@sha256:f9cf3e1f0066f0eb0c48707d864f0ac5941e9ff454a072077d97a4d278d07d73';
const PORTS = { pg: 5458, api: 3058, web: 8108 };
const STATE = path.join(RUNTIME, 'state.json');
const SECRETS = path.join(RUNTIME, 'secrets.json');

const isFree = (port) => new Promise((r) => { const s = net.createServer(); s.once('error', () => r(false)); s.listen(port, '127.0.0.1', () => s.close(() => r(true))); });
const psqlSuper = (sql) => execFileSync('docker', ['exec', '-i', PG, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'], { input: sql, encoding: 'utf8' }).trim();
const psqlRole = (sql, pass) => execFileSync('docker', ['exec', '-i', '-e', `PGPASSWORD=${pass}`, PG, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-h', '127.0.0.1', '-U', ROLE, '-d', DB], { input: sql, encoding: 'utf8' }).trim();
const dockerNames = (args) => execFileSync('docker', args, { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean);

async function up() {
  if (existsSync(STATE)) throw new Error(`State exists at ${STATE}; run down first`);
  if (dockerNames(['ps', '-a', '--format', '{{.Names}}']).includes(PG)) throw new Error(`Container ${PG} pre-exists; refusing to adopt`);
  if (dockerNames(['volume', 'ls', '--format', '{{.Name}}']).includes(VOL)) throw new Error(`Volume ${VOL} pre-exists; refusing to adopt`);
  for (const [k, p] of Object.entries(PORTS)) if (!(await isFree(p))) throw new Error(`Port ${k}=${p} busy`);
  mkdirSync(RUNTIME, { recursive: true });
  execFileSync('icacls', [RUNTIME, '/inheritance:r', '/grant:r', `${process.env.USERNAME}:(OI)(CI)F`, 'SYSTEM:(OI)(CI)F', 'Administrators:(OI)(CI)F'], { stdio: 'ignore' });

  const secrets = { pgSuper: randomBytes(20).toString('base64url'), role: randomBytes(20).toString('base64url'), staff: `R04H!${randomBytes(8).toString('hex')}` };
  writeFileSync(SECRETS, JSON.stringify(secrets, null, 2), { mode: 0o600 });
  const state = { run: RUN, created: [], ports: PORTS, pids: {} };
  const save = () => writeFileSync(STATE, JSON.stringify(state, null, 2));

  execFileSync('docker', ['volume', 'create', '--label', `dineflow.r04iclaude.run=${RUN}`, VOL], { stdio: 'ignore' });
  state.created.push(`volume:${VOL}`); save();
  execFileSync('docker', ['run', '-d', '--name', PG, '--label', `dineflow.r04iclaude.run=${RUN}`, '-e', 'POSTGRES_USER=postgres', '-e', `POSTGRES_PASSWORD=${secrets.pgSuper}`, '-e', 'POSTGRES_DB=postgres', '-p', `127.0.0.1:${PORTS.pg}:5432`, '-v', `${VOL}:/var/lib/postgresql/data`, PG_IMAGE], { stdio: 'ignore' });
  state.created.push(`container:${PG}`); save();
  for (let i = 0; ; i++) {
    try { execFileSync('docker', ['exec', PG, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres'], { stdio: 'ignore' }); psqlSuper('SELECT 1;'); break; } catch { if (i > 80) throw new Error('pg not ready'); await new Promise((r) => setTimeout(r, 500)); }
  }
  psqlSuper(`CREATE ROLE ${ROLE} WITH LOGIN PASSWORD '${secrets.role}' NOSUPERUSER NOCREATEDB NOCREATEROLE;
CREATE DATABASE ${DB} OWNER ${ROLE};
REVOKE ALL ON DATABASE postgres FROM PUBLIC; REVOKE ALL ON DATABASE template1 FROM PUBLIC;`);
  const identity = psqlRole("SELECT current_database()||'|'||current_user||'|'||(SELECT rolsuper FROM pg_roles WHERE rolname=current_user)::text;", secrets.role);
  if (identity !== `${DB}|${ROLE}|false`) throw new Error(`fail-closed identity mismatch: ${identity}`);
  psqlRole(`CREATE SCHEMA IF NOT EXISTS r04h_owner; CREATE TABLE r04h_owner.marker(run_id text primary key, created_at timestamptz default now()); INSERT INTO r04h_owner.marker(run_id) VALUES ('${RUN}');`, secrets.role);
  state.identity = identity; save();

  const dbUrl = `postgresql://${ROLE}:${secrets.role}@127.0.0.1:${PORTS.pg}/${DB}?schema=public`;
  const env = { ...process.env, NODE_ENV: 'development', DATABASE_URL: dbUrl, DEMO_SEED_ENABLED: 'true', DEMO_STAFF_PASSWORD: secrets.staff, DINEFLOW_DATASET: 'ramanam' };
  execSync('pnpm --filter @dineflow/api prisma:migrate:deploy', { cwd: REPO, env, stdio: 'inherit' });
  execSync('pnpm --filter @dineflow/api prisma:seed', { cwd: REPO, env, stdio: 'inherit' });
  // Audit-equivalent fixture chef (sixth account), scoped to Dosa only; canonical kitchen user loses Dosa.
  psqlRole(`WITH r AS (SELECT id FROM restaurants WHERE slug='ramanam'), k_role AS (SELECT id FROM roles WHERE key='KITCHEN'),
k_main AS (SELECT u.id,u.password_hash,u.restaurant_id FROM users u JOIN r ON u.restaurant_id=r.id WHERE u.login='kitchen@ramanam.demo'),
ins_user AS (INSERT INTO users (id,restaurant_id,name,login,password_hash,active,version,created_at,updated_at)
  SELECT gen_random_uuid(),k_main.restaurant_id,'Fixture Dosa Chef','kitchen-dosa@ramanam.demo',k_main.password_hash,true,1,NOW(),NOW() FROM k_main RETURNING id,restaurant_id),
ins_role AS (INSERT INTO user_roles (user_id,role_id) SELECT ins_user.id,k_role.id FROM ins_user,k_role),
st AS (SELECT ks.id FROM kitchen_stations ks JOIN r ON ks.restaurant_id=r.id WHERE ks.name='Dosa'),
del AS (DELETE FROM kitchen_staff_assignments ksa USING k_main,st WHERE ksa.user_id=k_main.id AND ksa.station_id=st.id)
INSERT INTO kitchen_staff_assignments (user_id,station_id,restaurant_id) SELECT ins_user.id,st.id,ins_user.restaurant_id FROM ins_user,st;`, secrets.role);
  state.seedCounts = JSON.parse(psqlRole(`SELECT json_build_object('categories',(SELECT count(*) FROM menu_categories),'items',(SELECT count(*) FROM menu_items),'fixed',(SELECT count(*) FROM menu_items WHERE pricing_status='FIXED'),'priceRequired',(SELECT count(*) FROM menu_items WHERE pricing_status='PRICE_REQUIRED'),'stations',(SELECT count(*) FROM kitchen_stations WHERE active),'areas',(SELECT count(*) FROM dining_areas),'tables',(SELECT count(*) FROM restaurant_tables),'users',(SELECT count(*) FROM users))::text;`, secrets.role));
  save();

  const origin = `http://127.0.0.1:${PORTS.web}`;
  const apiLog = openSync(path.join(RUNTIME, 'api.log'), 'a');
  const api = spawn(process.execPath, ['apps/api/dist/main.js'], { cwd: REPO, detached: true, stdio: ['ignore', apiLog, apiLog], env: { ...process.env, NODE_ENV: 'development', DATABASE_URL: dbUrl, HOST: '127.0.0.1', PORT: String(PORTS.api), CORS_ORIGINS: `${origin},http://localhost:${PORTS.web}`, TRUST_PROXY: 'loopback', DEMO_SEED_ENABLED: 'false' } });
  closeSync(apiLog); api.unref(); state.pids.api = api.pid; state.created.push(`process:api:${api.pid}`); save();
  const webLog = openSync(path.join(RUNTIME, 'web.log'), 'a');
  const web = spawn(process.execPath, [path.join(PKG_TOOLS, 'web-proxy.mjs'), String(PORTS.web), String(PORTS.api), REPO], { detached: true, stdio: ['ignore', webLog, webLog] });
  closeSync(webLog); web.unref(); state.pids.web = web.pid; state.created.push(`process:web:${web.pid}`); save();
  for (let i = 0; ; i++) {
    try { const r = await fetch(`${origin}/api/v1/health/ready`); if (r.ok) break; } catch { /* retry */ }
    if (i > 120) throw new Error('runtime not ready'); await new Promise((r) => setTimeout(r, 500));
  }
  console.log(JSON.stringify({ ready: true, origin, identity, seedCounts: state.seedCounts, pids: state.pids }));
}

function pidAlive(pid) { try { process.kill(pid, 0); return true; } catch { return false; } }
function cmdline(pid) { try { return execFileSync('powershell', ['-NoProfile', '-c', `(Get-CimInstance Win32_Process -Filter "ProcessId=${pid}").CommandLine`], { encoding: 'utf8' }).trim(); } catch { return ''; } }

async function down() {
  if (!existsSync(STATE)) throw new Error('no state');
  const state = JSON.parse(readFileSync(STATE, 'utf8'));
  const errors = [];
  for (const [name, pid] of Object.entries(state.pids)) {
    if (!pidAlive(pid)) continue;
    const cl = cmdline(pid);
    const expected = name === 'api' ? 'apps/api/dist/main.js' : 'web-proxy.mjs';
    if (!cl.includes(expected)) { errors.push(`refusing to stop pid ${pid}: command line mismatch`); continue; }
    try { execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' }); } catch (e) { errors.push(`kill ${pid}: ${e.message}`); }
  }
  const label = execFileSync('docker', ['inspect', PG, '--format', '{{index .Config.Labels "dineflow.r04iclaude.run"}}'], { encoding: 'utf8' }).trim();
  if (label !== RUN) errors.push(`container label mismatch: ${label}`);
  else {
    try { execFileSync('docker', ['rm', '-f', PG], { stdio: 'ignore' }); } catch (e) { errors.push(`rm container: ${e.message}`); }
    try { execFileSync('docker', ['volume', 'rm', VOL], { stdio: 'ignore' }); } catch (e) { errors.push(`rm volume: ${e.message}`); }
  }
  const residual = {
    container: dockerNames(['ps', '-a', '--format', '{{.Names}}']).includes(PG),
    volume: dockerNames(['volume', 'ls', '--format', '{{.Name}}']).includes(VOL),
    api: pidAlive(state.pids.api), web: pidAlive(state.pids.web),
    ports: { pg: !(await isFree(PORTS.pg)), api: !(await isFree(PORTS.api)), web: !(await isFree(PORTS.web)) },
  };
  const ok = errors.length === 0 && !residual.container && !residual.volume && !residual.api && !residual.web && !Object.values(residual.ports).some(Boolean);
  console.log(JSON.stringify({ cleanupOk: ok, errors, residual }));
  if (!ok) process.exit(1);
  writeFileSync(STATE.replace('.json', '.closed.json'), JSON.stringify({ ...state, closedAt: new Date().toISOString(), residual }, null, 2));
  unlinkSync(STATE);
}

const cmd = process.argv[2];
if (cmd === 'up') await up();
else if (cmd === 'down') await down();
else console.log(existsSync(STATE) ? readFileSync(STATE, 'utf8') : 'no state');

