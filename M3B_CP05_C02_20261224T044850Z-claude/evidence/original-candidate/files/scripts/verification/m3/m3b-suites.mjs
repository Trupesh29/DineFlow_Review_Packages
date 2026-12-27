/** Running the suites of the M3B gate, each in resources that belong to the run and carry its label. */
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import net from 'node:net';
import path from 'node:path';
import process from 'node:process';
import { clearTimeout, setTimeout } from 'node:timers';
import { URL } from 'node:url';
import { provisionOwnedDisposableDatabase, toDbSuffix, waitForProcessExit } from '../harness-lib.mjs';
import { fingerprintDatabaseDual, listClusterDatabases, reconcileResourceSnapshots } from '../m2h/resource-audit.mjs';

export const LABEL = 'dineflow.m3b.gate';
const POSTGRES = 'postgres:17-alpine@sha256:f9cf3e1f0066f0eb0c48707d864f0ac5941e9ff454a072077d97a4d278d07d73';
const TEST_SERVER = { container: 'dineflow-postgres-test', user: 'dineflow_test' };
const SUITE_LIMIT_MS = 20 * 60_000;

const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const lines = (text) => text.split(/\r?\n/).filter(Boolean);
const apiDatabase = (runId) => `dineflow_verify_m3b_${toDbSuffix(runId)}`;

/** Ends with the program's exit code; its output is only kept to be read here. */
function run(file, args, { cwd, env = {}, limit = SUITE_LIMIT_MS } = {}) {
  return new Promise((resolve, reject) => {
    const inherited = { ...process.env };
    delete inherited.NODE_TEST_CONTEXT; // set when the gate itself runs inside a test; it would silence the tests started here
    const child = spawn(file, args, { cwd, windowsHide: true, env: { ...inherited, FORCE_COLOR: '0', ...env } });
    let out = '';
    const timer = setTimeout(() => child.kill('SIGKILL'), limit);
    for (const s of [child.stdout, child.stderr]) s.on('data', (d) => (out += d));
    child.once('error', reject);
    child.once('close', (code) => {
      clearTimeout(timer);
      resolve({ exit: code ?? 1, out });
    });
  });
}
const node = (args, o) => run(process.execPath, args, o);

async function nodeTests(suite, { root }) {
  const checks = [];
  let exit = 0;
  for (const file of Object.keys(suite.files)) {
    const r = await node(['--test', '--test-reporter=tap', path.join(root, file)], { cwd: root, env: suite.env });
    exit ||= r.exit;
    for (const [, not, name] of r.out.matchAll(/^(not )?ok \d+ - ([^\r\n]*)/gm)) {
      const skipped = / # (SKIP|TODO)\b.*$/i.test(name);
      checks.push({ file, name: name.replace(/ # (SKIP|TODO)\b.*$/i, ''), status: not ? 'failed' : skipped ? 'skipped' : 'passed' });
    }
  }
  return { exit, checks };
}

async function vitest(suite, { root, dir, runId, registry }) {
  const cwd = path.join(root, suite.cwd);
  const env = {};
  if (suite.database) {
    const dbName = apiDatabase(runId);
    const proof = provisionOwnedDisposableDatabase({ registry, ...TEST_SERVER, dbName, runId });
    const url = `postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/${dbName}?schema=public`;
    Object.assign(env, {
      DATABASE_URL: url, TEST_DATABASE_URL: url, DINEFLOW_DATASET: 'ramanam', DINEFLOW_VERIFY_RUN_ID: runId,
      DINEFLOW_VERIFY_OWNED_DB: dbName, DINEFLOW_VERIFY_OWNERSHIP_SECRET: proof.secret, CHECKPOINT_DISABLE: '1',
    });
    const migrated = await node(['node_modules/prisma/build/index.js', 'migrate', 'deploy'], { cwd, env });
    if (migrated.exit !== 0) throw new Error('the database could not be migrated');
  }
  const report = path.join(dir, `${suite.id}.report.json`);
  const files = Object.keys(suite.files).map((f) => path.posix.relative(suite.cwd, f));
  const r = await node(['node_modules/vitest/vitest.mjs', 'run', '--cache=false', '--no-file-parallelism', '--reporter=json', `--outputFile.json=${report}`, ...files], { cwd, env });
  const checks = JSON.parse(readFileSync(report, 'utf8')).testResults.flatMap((t) => {
    const file = path.relative(root, t.name).replaceAll('\\', '/');
    return t.assertionResults.map((a) => ({ file, name: a.fullName, status: a.status === 'passed' || a.status === 'failed' ? a.status : 'skipped' }));
  });
  return { exit: r.exit, checks };
}

/** M3-G-DEP-01, as far as it can be repeated without the network: the approved QR library, exactly, and nothing new with it. */
function dependency({ root }) {
  const json = (f) => JSON.parse(readFileSync(path.join(root, f), 'utf8'));
  const wanted = json('apps/operations/package.json').dependencies['qrcode.react'];
  const installed = json('apps/operations/node_modules/qrcode.react/package.json');
  const lock = readFileSync(path.join(root, 'pnpm-lock.yaml'), 'utf8');
  const react = json('apps/operations/node_modules/react/package.json').version;
  const check = (name, ok) => ({ file: 'dependency', name, status: ok ? 'passed' : 'failed' });
  const checks = [
    check('qrcode.react is pinned to exactly 4.2.0 and installed as such', wanted === '4.2.0' && installed.version === '4.2.0'),
    check('its licence is ISC', installed.license === 'ISC'),
    check('it brings no dependencies of its own', Object.keys(installed.dependencies ?? {}).length === 0),
    check('it supports the installed React', react.startsWith('19.') && installed.peerDependencies.react.split('||').some((r) => r.trim() === '^19.0.0')),
    check('the lockfile holds the reviewed package', lock.includes('qrcode.react@4.2.0:') && lock.includes('sha512-QpgqWi8rD9DsS9EP3z7BT+5lY5SFhsqGjpgW5DY/i3mK4M9DTBNz3ErMi8BWYEfI3L0d8GIbGmcdFAS1uIRGjA==')),
  ];
  return { exit: checks.every((c) => c.status === 'passed') ? 0 : 1, checks };
}

const freePort = () =>
  new Promise((resolve) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });

/** A PostgreSQL server of this run with one migrated and seeded database, from which every browser test gets a copy. */
async function browserDatabase({ root, runId, registry }) {
  const name = `dineflow-m3b-gate-${runId.toLowerCase()}`;
  const template = apiDatabase(runId);
  const [password, staffPassword] = [randomBytes(18).toString('hex'), randomBytes(12).toString('hex')];
  const port = await freePort();
  const label = ['--label', `${LABEL}=${runId}`];
  registry.registerContainer(name);
  registry.registerVolume(name);
  registry.registerNetwork(name);
  docker('network', 'create', ...label, name);
  docker('volume', 'create', ...label, name);
  execFileSync(
    'docker',
    ['run', '-d', '--name', name, ...label, '--network', name, '--restart', 'no', '-p', `127.0.0.1:${port}:5432`, '-v', `${name}:/var/lib/postgresql/data`, '-e', 'POSTGRES_USER=dineflow', '-e', 'POSTGRES_DB=postgres', '-e', 'POSTGRES_PASSWORD', POSTGRES],
    { stdio: 'ignore', env: { ...process.env, POSTGRES_PASSWORD: password } },
  );
  const sql = (statement) => docker('exec', name, 'psql', '-h', '127.0.0.1', '-U', 'dineflow', '-d', 'postgres', '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-c', statement);
  for (let i = 0; ; i += 1) {
    try {
      sql('SELECT 1');
      break;
    } catch (err) {
      if (i >= 120) throw err;
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  const url = (db) => `postgresql://dineflow:${password}@127.0.0.1:${port}/${db}?schema=public`;
  sql(`CREATE DATABASE "${template}"`);
  const env = { DATABASE_URL: url(template), NODE_ENV: 'test', CHECKPOINT_DISABLE: '1', DEMO_SEED_ENABLED: 'true', DEMO_STAFF_PASSWORD: staffPassword, DINEFLOW_DATASET: 'ramanam' };
  if ((await node(['node_modules/prisma/build/index.js', 'migrate', 'deploy'], { cwd: path.join(root, 'apps/api'), env })).exit !== 0) throw new Error('the browser database could not be migrated');
  if ((await node(['scripts/dev/run-seed.mjs'], { cwd: root, env })).exit !== 0) throw new Error('the browser database could not be seeded');
  let copies = 0;
  return {
    container: name,
    staffPassword,
    url,
    copy() {
      const db = `${template}_${(copies += 1)}`;
      sql(`CREATE DATABASE "${db}" TEMPLATE "${template}"`);
      return db;
    },
  };
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json' };

/** The built API and both built sites behind one address, as in a deployment. */
async function startApplication({ root, databaseUrl, registry, guestSite }) {
  const [apiPort, webPort] = [await freePort(), await freePort()];
  const address = `http://127.0.0.1:${webPort}`;
  const site = guestSite === undefined ? address : guestSite;
  const env = {
    ...process.env, DATABASE_URL: databaseUrl, NODE_ENV: 'development', HOST: '127.0.0.1', PORT: String(apiPort), CORS_ORIGINS: address, TRUST_PROXY: 'loopback',
    GUEST_PUBLIC_BASE_URL: site ?? '', GUEST_PUBLIC_ADDRESS_PERMANENT: '',
  };
  if (site === null) delete env.GUEST_PUBLIC_BASE_URL;
  delete env.GUEST_PUBLIC_ADDRESS_PERMANENT;
  return { address, apiPort, webPort, env, start: () => launch({ root, apiPort, webPort, address, env, registry }) };
}
async function launch({ root, apiPort, webPort, address, env, registry }) {
  const api = spawn(process.execPath, ['dist/main.js'], { cwd: path.join(root, 'apps/api'), windowsHide: true, stdio: 'ignore', env });
  registry.registerProcess('browser test API', api);
  const pages = { ops: path.join(root, 'apps/operations/dist'), guest: path.join(root, 'apps/guest/dist') };
  const web = http.createServer((q, r) => {
    const { pathname } = new URL(q.url, address);
    if (pathname.startsWith('/api/v1/') || pathname.startsWith('/socket.io/')) {
      const onward = http.request({ host: '127.0.0.1', port: apiPort, method: q.method, path: q.url, headers: { ...q.headers, 'x-forwarded-for': '127.0.0.1' } }, (a) => {
        r.writeHead(a.statusCode, a.headers);
        a.pipe(r);
      });
      onward.on('error', () => (r.headersSent ? r.end() : r.writeHead(502).end()));
      q.pipe(onward);
      return;
    }
    const isOps = pathname === '/ops' || pathname.startsWith('/ops/');
    const base = isOps ? pages.ops : pages.guest;
    let file = path.normalize(path.join(base, isOps ? pathname.slice(4) : pathname));
    if (!file.startsWith(base) || !existsSync(file) || statSync(file).isDirectory()) {
      if (pathname.includes('/assets/')) return void r.writeHead(404).end();
      file = path.join(base, 'index.html');
    }
    r.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(r);
  });
  web.keepAliveTimeout = 120_000;
  web.on('upgrade', (q, socket, head) => {
    const up = net.connect(apiPort, '127.0.0.1', () => {
      up.write(`${q.method} ${q.url} HTTP/1.1\r\n${Object.entries(q.headers).map(([k, v]) => `${k}: ${v}`).join('\r\n')}\r\n\r\n`);
      up.write(head);
      up.pipe(socket);
      socket.pipe(up);
    });
    const end = () => {
      up.destroy();
      socket.destroy();
    };
    for (const s of [up, socket]) s.on('error', end);
    socket.on('close', end);
  });
  await new Promise((r) => web.listen(webPort, '127.0.0.1', r));
  const stop = async () => {
    web.closeAllConnections();
    web.close();
    await waitForProcessExit(api);
    // Stopped here already; the cleanup at the end would wait for each one again.
    registry.processes = registry.processes.filter((p) => p.child !== api);
  };
  for (let i = 0; i < 160; i += 1) {
    if (api.exitCode !== null) break;
    if (await globalThis.fetch(`${address}/api/v1/health/ready`).then((x) => x.ok, () => false)) return stop;
    await new Promise((r) => setTimeout(r, 250));
  }
  await stop();
  throw new Error('the application did not start');
}

async function playwright(suite, { root, dir, runId, registry }) {
  if (!process.env.M3B_QR_DECODER || !existsSync(process.env.M3B_QR_DECODER)) throw new Error('M3B_QR_DECODER does not name a module; the QR codes cannot be read back');
  const { cli } = { cli: createRequire(path.join(root, 'package.json')).resolve('@playwright/test/cli') };
  const database = await browserDatabase({ root, runId, registry });
  const checks = [];
  let exit = 0;
  for (const [file, tags] of Object.entries(suite.tags)) {
    for (const tag of tags) {
      const db = database.copy();
      const isQr = file.endsWith('qr-management.spec.ts');
      const app = await startApplication({ root, databaseUrl: database.url(db), registry, guestSite: isQr ? suite.guestSite[tag] : undefined });
      if (isQr && tag === 'permanent') app.env.GUEST_PUBLIC_ADDRESS_PERMANENT = 'true';
      const stop = await app.start();
      const name = `${path.basename(file, '.spec.ts')}-${tag}`;
      const report = path.join(dir, 'browser', `${name}.json`);
      mkdirSync(path.join(dir, 'browser', name), { recursive: true });
      try {
        const r = await node([cli, 'test', file, '--workers=1', '--retries=0', '--reporter=json', `--grep=@${tag}\\b`, `--output=${path.join(dir, 'browser', name)}`], {
          cwd: root,
          env: {
            PLAYWRIGHT_JSON_OUTPUT_FILE: report, BASE_URL: app.address, M3B_DB_CONTAINER: database.container, VERIFY_DB_NAME: db, DEMO_STAFF_PASSWORD: database.staffPassword,
            M3B_REPORT_DIR: path.join(dir, 'browser', name), M3B_GUEST_SITE: suite.guestSite.test,
          },
        });
        exit ||= r.exit;
        const visit = (s) => [...(s.specs ?? []), ...(s.suites ?? []).flatMap(visit)];
        for (const spec of JSON.parse(readFileSync(report, 'utf8')).suites.flatMap(visit)) {
          const results = spec.tests.flatMap((t) => t.results.map((x) => x.status));
          checks.push({ file, name: spec.title, status: results.length === 0 || results.includes('skipped') ? 'skipped' : spec.ok ? 'passed' : 'failed' });
        }
      } finally {
        await stop();
      }
    }
  }
  return { exit, checks };
}

export async function runSuite(suite, context) {
  if (suite.kind === 'node') return nodeTests(suite, context);
  if (suite.kind === 'vitest') return vitest(suite, context);
  if (suite.kind === 'static') return dependency(context);
  if (suite.kind === 'playwright') return playwright(suite, context);
  throw new Error(`unknown kind "${suite.kind}"`);
}

/** Whatever still carries this run's label or name after the cleanup. */
export function leftovers(runId) {
  const filter = ['--filter', `label=${LABEL}=${runId}`];
  const found = [
    ...lines(docker('ps', '-a', ...filter, '--format', '{{.Names}}')).map((n) => `container ${n}`),
    ...lines(docker('volume', 'ls', ...filter, '--format', '{{.Name}}')).map((n) => `volume ${n}`),
    ...lines(docker('network', 'ls', ...filter, '--format', '{{.Name}}')).map((n) => `network ${n}`),
  ];
  const databases = listClusterDatabases(TEST_SERVER.container, TEST_SERVER.user).filter((d) => d.includes(toDbSuffix(runId)));
  return [...found, ...databases.map((d) => `database ${d}`)];
}

const PROTECTED = [
  { container: 'dineflow-postgres-dev', user: 'dineflow', databases: ['dineflow_ramanam', 'dineflow_dev'] },
  { container: 'dineflow-postgres-test', user: 'dineflow_test', databases: ['dineflow_test'] },
  { container: 'dineflow-m1a-postgres', user: 'dineflow_spike', databases: ['dineflow_m1a_spike'] },
];

/** Read-only picture of everything the run must not touch. The repository may be another folder than the source under test. */
export async function captureProtected(repository) {
  try {
    const git = (...args) => execFileSync('git', ['-C', repository, ...args], { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } }).trim();
    const picture = {
      docker: {
        containers: lines(docker('ps', '-a', '--format', '{{.Names}}|{{.Image}}|{{.State}}')).sort(),
        volumes: lines(docker('volume', 'ls', '--format', '{{.Name}}')).sort(),
        networks: lines(docker('network', 'ls', '--format', '{{.Name}}')).sort(),
      },
      clusters: {},
      protectedDatabases: {},
      git: { head: git('rev-parse', 'HEAD'), refs: git('for-each-ref', '--format=%(refname) %(objectname)'), status: git('status', '--porcelain=v1', '--untracked-files=all') },
    };
    for (const { container, user, databases } of PROTECTED) {
      picture.clusters[container] = { databases: listClusterDatabases(container, user) };
      for (const db of databases) {
        const execPsql = (sql) =>
          execFileSync('docker', ['exec', '-i', '-e', 'PGOPTIONS=-c default_transaction_read_only=on', container, 'psql', '-U', user, '-d', db, '-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1'], { input: sql, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
        picture.protectedDatabases[`${container}/${db}`] = fingerprintDatabaseDual(container, user, db, { execPsql });
      }
    }
    if (Object.values(picture.protectedDatabases).some((d) => Object.keys(d.tables).length === 0)) throw new Error('a protected database shows no tables');
    return picture;
  } catch (err) {
    return { problem: `the protected resources could not be read: ${err instanceof Error ? err.message.split('\n')[0] : 'unknown'}` };
  }
}

export function compareProtected(before, after) {
  if (after.problem) return [after.problem];
  const differences = [...reconcileResourceSnapshots(before, after).diffs];
  for (const key of ['head', 'refs', 'status']) if (before.git[key] !== after.git[key]) differences.push(`REPOSITORY_${key.toUpperCase()}_CHANGED`);
  return differences;
}
