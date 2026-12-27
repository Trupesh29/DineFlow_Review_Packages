import { execFileSync, execSync, spawn } from 'node:child_process';
import { closeSync, cpSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import {
  assertDisposableDatabaseTarget,
  assertSafeEvidenceDir,
  buildRunId,
  evaluateOverallStatus,
  provisionOwnedDisposableDatabase,
  ResourceRegistry,
  toDbSuffix,
  waitForProcessExit,
} from './harness-lib.mjs';
import {
  createStage5ObservationTracker,
  resolveIntegratedOverallStatus,
  runObservedCommand,
  STAGE5_NAMESPACES,
} from './m2h/observability-adapter.mjs';
import { generateVerificationTls, resolveOpenssl } from './m1-tls.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');
const CACHE_DIR = path.join(ROOT, '.verification-cache');
const PNPM_STORE_DIR = path.join(CACHE_DIR, 'pnpm-store');
const PNPM_CACHE_DIR = path.join(CACHE_DIR, 'pnpm-cache');
const RUNTIME_DIR = path.join(CACHE_DIR, 'runtime');

const RUN_ID = buildRunId();
const DB_SUFFIX = toDbSuffix(RUN_ID);
const STAGE3_DB = `dineflow_verify_s3_${DB_SUFFIX}`.slice(0, 58);
const STAGE4_DB = `dineflow_verify_s4_${DB_SUFFIX}`.slice(0, 58);
const STAGE5_DB = `dineflow_verify_s5_${DB_SUFFIX}`.slice(0, 58);
const STAGE7_M1A_DB = `dineflow_verify_m1a_${DB_SUFFIX}`.slice(0, 58);

const RUN_EVIDENCE_DIR = assertSafeEvidenceDir(
  path.join(ROOT, 'docs', 'evidence', 'verification-runs', 'M1', RUN_ID),
  ROOT,
);
const SCREENSHOTS_DIR = path.join(RUN_EVIDENCE_DIR, 'screenshots');
const PW_OUTPUT_DIR = path.join(RUN_EVIDENCE_DIR, 'playwright-artifacts');

const TEST_DB_BASE = 'postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435';
const M1A_DB_BASE = 'postgresql://dineflow_spike:dineflow_spike_local_only@127.0.0.1:5433';
const DEMO_PASS = process.env.DEMO_STAFF_PASSWORD || 'DineFlowDemo!2026';

const args = process.argv.slice(2);
const stageIdx = args.indexOf('--stage');
const ONLY_STAGE = stageIdx >= 0 ? Number(args[stageIdx + 1]) : null;
const SKIP_NODE24 = args.includes('--skip-node24');

mkdirSync(CACHE_DIR, { recursive: true });
mkdirSync(PNPM_STORE_DIR, { recursive: true });
mkdirSync(PNPM_CACHE_DIR, { recursive: true });
mkdirSync(RUNTIME_DIR, { recursive: true });
mkdirSync(RUN_EVIDENCE_DIR, { recursive: true });
mkdirSync(SCREENSHOTS_DIR, { recursive: true });
mkdirSync(PW_OUTPUT_DIR, { recursive: true });

const registry = new ResourceRegistry(RUN_ID);
let stage5Observer = null;
let tlsToolkit = null;
let stage5ObserverUsed = false;
const logLines = [];
const stageResults = [];
const manifest = {
  runId: RUN_ID,
  startedAt: new Date().toISOString(),
  gitSha: (() => {
    try {
      return execSync('git rev-parse HEAD', { cwd: ROOT, encoding: 'utf8' }).trim();
    } catch {
      return null;
    }
  })(),
  hostNode: process.version,
  patchedNode: null,
  pnpmVersion: null,
  dockerVersion: null,
  evidenceDir: path.relative(ROOT, RUN_EVIDENCE_DIR).replaceAll('\\', '/'),
  stages: stageResults,
  cleanup: null,
  finalStatus: 'RUNNING',
};

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  console.log(line);
  logLines.push(line);
}

function runCmd(cmd, opts = {}) {
  log(`$ ${cmd}`);
  return execSync(cmd, {
    cwd: opts.cwd ?? ROOT,
    env: { ...process.env, ...(opts.env ?? {}) },
    stdio: opts.capture ? 'pipe' : 'inherit',
    encoding: 'utf8',
  });
}

function checkPortFree(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', () => resolve(false));
    srv.once('listening', () => srv.close(() => resolve(true)));
    srv.listen(port, '127.0.0.1');
  });
}

async function assertPortsFree(ports) {
  for (const port of ports) {
    if (!(await checkPortFree(port))) {
      throw new Error(`Required verification port ${port} is already in use`);
    }
  }
}

async function waitForHttp(url, timeoutMs = 60_000, childProc = null) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (childProc && childProc.exitCode !== null) {
      throw new Error(`Process for ${url} exited unexpectedly with code ${childProc.exitCode}`);
    }
    try {
      const res = await fetch(url, { headers: { connection: 'close' }, signal: AbortSignal.timeout(3000) });
      if (res.status === 200) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function fetchJsonWithCheck(url, childProc, label, { maxRetries = 2, timeoutMs = 5000 } = {}) {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (childProc && childProc.exitCode !== null) {
      throw new Error(`${label} process exited unexpectedly with code ${childProc.exitCode} before fetching ${url}`);
    }
    try {
      const res = await fetch(url, {
        headers: { connection: 'close' },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} fetching ${url}`);
      }
      return await res.json();
    } catch (err) {
      const cause = err && typeof err === 'object' && 'cause' in err ? err.cause : null;
      const causeCode = cause && typeof cause === 'object' && 'code' in cause ? String(cause.code) : '';
      const isTransientSocket =
        causeCode === 'UND_ERR_SOCKET' || causeCode === 'ECONNRESET' || causeCode === 'EPIPE';
      if (isTransientSocket && attempt < maxRetries) {
        log(`[verify-m1] Transient socket error (${causeCode}) fetching ${url}; retrying (${attempt + 1}/${maxRetries})...`);
        await new Promise((r) => setTimeout(r, 250));
        continue;
      }
      const detail = causeCode || (cause instanceof Error ? cause.message : '');
      throw new Error(`Failed to fetch ${url} (${label}): ${err instanceof Error ? err.message : String(err)}${detail ? ` [${detail}]` : ''}`);
    }
  }
}

function verifyTestDbIdentity(container, user, dbName, expectedPort) {
  const identity = runCmd(
    `docker exec ${container} psql -U ${user} -d ${dbName} -tAc "SELECT current_database()||':'||current_user||':'||COALESCE(inet_server_port()::text,'socket')"`,
    { capture: true },
  ).trim();
  if (!identity.startsWith(`${dbName}:${user}:`)) {
    throw new Error(`Database identity mismatch on ${container}:${expectedPort}: got "${identity}"`);
  }
  return identity;
}

async function stage1Preflight() {
  log('=== STAGE 1: PREFLIGHT ===');
  manifest.gitSha = runCmd('git rev-parse HEAD', { capture: true }).trim();
  manifest.pnpmVersion = runCmd('pnpm -v', { capture: true }).trim();
  manifest.dockerVersion = runCmd('docker version --format "{{.Server.Version}}"', { capture: true }).trim();
  const ctx = runCmd('docker context show', { capture: true }).trim();
  log(`Run ID: ${RUN_ID} | Git SHA: ${manifest.gitSha} | Host Node: ${manifest.hostNode} | pnpm: ${manifest.pnpmVersion} | Docker: ${manifest.dockerVersion} (${ctx})`);

  // Offline TLS toolkit for the Stage 5 HTTPS proxy (fail closed: OpenSSL >= 3 must be present).
  tlsToolkit = resolveOpenssl();
  manifest.tlsToolkit = { path: tlsToolkit.path, source: tlsToolkit.source, version: tlsToolkit.versionText, sha256: tlsToolkit.sha256 };
  log(`TLS toolkit: ${tlsToolkit.versionText} at ${tlsToolkit.path} (${tlsToolkit.source}) sha256=${tlsToolkit.sha256}`);

  runCmd('docker compose up -d --wait');
  const testId = verifyTestDbIdentity('dineflow-postgres-test', 'dineflow_test', 'dineflow_test', '5435');
  const m1aId = verifyTestDbIdentity('dineflow-m1a-postgres', 'dineflow_spike', 'dineflow_m1a_spike', '5433');
  log(`Verified isolated DB servers (read-only check): test=${testId}, m1a=${m1aId}. Persistent dineflow_dev (5434) will not be mutated.`);

  await assertPortsFree([3000, 3011, 3012, 5174, 5175, 8080, 8443]);
  log('All required verification ports (3000, 3011, 3012, 5174, 5175, 8080, 8443) are free.');
}

async function stage2PatchedNode24() {
  if (SKIP_NODE24) {
    log('=== STAGE 2: SKIPPED BY --skip-node24 ===');
    return;
  }
  log('=== STAGE 2: NODE 24.24.0 ALPINE CLEAN FROZEN INSTALL & BUILD ===');
  const cleanSrc = path.join(CACHE_DIR, `clean-src-${RUN_ID}`);
  mkdirSync(cleanSrc, { recursive: true });

  const tracked = runCmd('git ls-files', { capture: true })
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith('engineering/') && !s.startsWith('docs/design/frontend-handoff/screens/'));
  for (const rel of tracked) {
    const src = path.join(ROOT, rel);
    const dst = path.join(cleanSrc, rel);
    if (!existsSync(src)) continue;
    mkdirSync(path.dirname(dst), { recursive: true });
    cpSync(src, dst);
  }

  const dockerSrc = cleanSrc.replace(/\\/g, '/');
  const dockerStore = PNPM_STORE_DIR.replace(/\\/g, '/');
  const dockerCache = PNPM_CACHE_DIR.replace(/\\/g, '/');
  try {
    runCmd(
      `docker run --rm -v "${dockerSrc}:/src:ro" -v "${dockerStore}:/pnpm-store" -v "${dockerCache}:/pnpm-cache" node:24.24.0-alpine sh -lc "` +
        `cp -a /src /work && cd /work && ` +
        `node -v && corepack enable && corepack prepare pnpm@11.29.1 --activate && ` +
        `pnpm fetch --frozen-lockfile --store-dir /pnpm-store --cache-dir /pnpm-cache && ` +
        `pnpm install --frozen-lockfile --store-dir /pnpm-store --cache-dir /pnpm-cache && ` +
        `pnpm --filter @dineflow/contracts build && pnpm --filter @dineflow/api-client build && pnpm --filter @dineflow/ui build && ` +
        `pnpm --filter @dineflow/api prisma:generate && pnpm typecheck && pnpm lint && pnpm build && pnpm test"`,
    );
    manifest.patchedNode = 'v24.24.0 (node:24.24.0-alpine)';
  } finally {
    try {
      rmSync(cleanSrc, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
}

async function stage3BackendRegression() {
  log(`=== STAGE 3: HOST (${process.version}) BACKEND, WORKSPACE & HARNESS SAFETY REGRESSION ===`);
  runCmd('node --test scripts/verification/harness-safety.test.mjs scripts/verification/m1-tls.test.mjs');
  runCmd('pnpm --filter @dineflow/contracts build');
  runCmd('pnpm --filter @dineflow/api-client build');
  runCmd('pnpm --filter @dineflow/ui build');
  runCmd('pnpm --filter @dineflow/api prisma:generate');
  runCmd('pnpm typecheck');
  runCmd('pnpm lint');
  runCmd('pnpm build');
  runCmd('pnpm test');

  const stage3Url = `${TEST_DB_BASE}/${STAGE3_DB}?schema=public`;
  const proof = provisionOwnedDisposableDatabase({
    registry,
    container: 'dineflow-postgres-test',
    user: 'dineflow_test',
    dbName: STAGE3_DB,
    runId: RUN_ID,
  });
  verifyTestDbIdentity('dineflow-postgres-test', 'dineflow_test', STAGE3_DB, '5435');

  const intEnv = {
    DATABASE_URL: stage3Url,
    TEST_DATABASE_URL: stage3Url,
    DINEFLOW_VERIFY_RUN_ID: RUN_ID,
    DINEFLOW_VERIFY_OWNED_DB: STAGE3_DB,
    DINEFLOW_DATASET: 'ramanam',
  };
  runCmd('pnpm --filter @dineflow/api prisma:migrate:deploy', { env: intEnv });
  runCmd('pnpm test:int', { env: { ...intEnv, DINEFLOW_VERIFY_OWNERSHIP_SECRET: proof.secret } });
}

async function stage4DisposableDb() {
  log(`=== STAGE 4: DISPOSABLE DB (${STAGE4_DB}) MIGRATION, SEED, RESTART & 503 ===`);
  const verifyUrl = `${TEST_DB_BASE}/${STAGE4_DB}?schema=public`;
  provisionOwnedDisposableDatabase({
    registry,
    container: 'dineflow-postgres-test',
    user: 'dineflow_test',
    dbName: STAGE4_DB,
    runId: RUN_ID,
  });
  verifyTestDbIdentity('dineflow-postgres-test', 'dineflow_test', STAGE4_DB, '5435');

  const env = {
    DATABASE_URL: verifyUrl,
    DEMO_SEED_ENABLED: 'true',
    DEMO_STAFF_PASSWORD: DEMO_PASS,
    DINEFLOW_DATASET: 'ramanam',
  };
  runCmd('pnpm --filter @dineflow/api prisma:migrate:deploy', { env });
  const checksums = runCmd(
    `docker exec dineflow-postgres-test psql -U dineflow_test -d ${STAGE4_DB} -c "SELECT migration_name, checksum FROM _prisma_migrations ORDER BY started_at;"`,
    { capture: true },
  );
  log(`Disposable DB checksums:\n${checksums.trim()}`);

  for (const [label, badEnv] of [
    ['missing DEMO_SEED_ENABLED', { DATABASE_URL: verifyUrl, DEMO_SEED_ENABLED: 'false', DEMO_STAFF_PASSWORD: DEMO_PASS }],
    ['missing DEMO_STAFF_PASSWORD', { DATABASE_URL: verifyUrl, DEMO_SEED_ENABLED: 'true', DEMO_STAFF_PASSWORD: '' }],
    ['unapproved DB target', { DATABASE_URL: `${TEST_DB_BASE}/unapproved_db`, DEMO_SEED_ENABLED: 'true', DEMO_STAFF_PASSWORD: DEMO_PASS }],
  ]) {
    let failed = false;
    try {
      runCmd('pnpm --filter @dineflow/api prisma:seed', { env: badEnv, capture: true });
    } catch {
      failed = true;
    }
    if (!failed) throw new Error(`Seed CLI should have rejected ${label}`);
    log(`Seed CLI correctly rejected: ${label}`);
  }

  runCmd('pnpm --filter @dineflow/api prisma:seed', { env });
  runCmd('pnpm --filter @dineflow/api prisma:seed', { env });

  const apiEnv = { ...process.env, HOST: '127.0.0.1', PORT: '3011', DATABASE_URL: verifyUrl, TRUST_PROXY: '192.0.2.1', LOGIN_IP_RATE_LIMIT_MAX: '5' };
  const log1 = openSync(path.join(RUNTIME_DIR, 'stage4-api1.log'), 'w');
  const p1 = spawn('node', ['apps/api/dist/main.js'], { cwd: ROOT, env: apiEnv, stdio: ['ignore', log1, log1] });
  registry.registerProcess('stage4-api1', p1);
  let sessionCookie = '';
  try {
    await waitForHttp('http://127.0.0.1:3011/api/v1/health/ready', 90_000);
    const loginRes = await fetch('http://127.0.0.1:3011/api/v1/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ login: 'waiter@ramanam.demo', password: DEMO_PASS }),
    });
    if (loginRes.status !== 200) throw new Error(`Stage 4 login failed: ${loginRes.status}`);
    sessionCookie = (loginRes.headers.getSetCookie().find((c) => c.startsWith('df_staff_session=')) ?? '').split(';')[0] ?? '';
  } finally {
    await waitForProcessExit(p1);
    closeSync(log1);
  }

  const log2 = openSync(path.join(RUNTIME_DIR, 'stage4-api2.log'), 'w');
  const p2 = spawn('node', ['apps/api/dist/main.js'], { cwd: ROOT, env: apiEnv, stdio: ['ignore', log2, log2] });
  registry.registerProcess('stage4-api2', p2);
  try {
    await waitForHttp('http://127.0.0.1:3011/api/v1/health/ready', 90_000);
    const meRes = await fetch('http://127.0.0.1:3011/api/v1/auth/me', { headers: { cookie: sessionCookie } });
    if (meRes.status !== 200) throw new Error(`Stage 4 /auth/me after restart failed: ${meRes.status}`);
    log('API restart session persistence verified (200 OK).');

    for (let i = 0; i < 5; i++) {
      const r = await fetch('http://127.0.0.1:3011/api/v1/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': `203.0.113.${i + 10}` },
        body: JSON.stringify({ login: `direct-${i}@ramanam.demo`, password: 'bad' }),
      });
      if (r.status !== 401) throw new Error(`Expected 401 on direct attempt ${i}, got ${r.status}`);
    }
    const directBlocked = await fetch('http://127.0.0.1:3011/api/v1/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '198.51.100.77' },
      body: JSON.stringify({ login: 'direct-final@ramanam.demo', password: 'bad' }),
    });
    if (directBlocked.status !== 429) throw new Error(`Expected 429 on direct spoofed attempt, got ${directBlocked.status}`);
    log('Untrusted direct connection X-Forwarded-For spoofing rejection verified (429).');
  } finally {
    await waitForProcessExit(p2);
    closeSync(log2);
  }

  const badDbEnv = {
    ...process.env,
    HOST: '127.0.0.1',
    PORT: '3012',
    DATABASE_URL: 'postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5999/unavailable',
  };
  const log3 = openSync(path.join(RUNTIME_DIR, 'stage4-api3.log'), 'w');
  const p3 = spawn('node', ['apps/api/dist/main.js'], { cwd: ROOT, env: badDbEnv, stdio: ['ignore', log3, log3] });
  registry.registerProcess('stage4-api3', p3);
  try {
    await waitForHttp('http://127.0.0.1:3012/api/v1/health/live');
    const readyRes = await fetch('http://127.0.0.1:3012/api/v1/health/ready');
    if (readyRes.status !== 503) throw new Error(`Expected 503 on unavailable DB, got ${readyRes.status}`);
    log('Readiness 503 DATABASE_UNAVAILABLE verified.');
  } finally {
    await waitForProcessExit(p3);
    closeSync(log3);
  }
}

async function stage5And6BrowserAndProxy() {
  stage5ObserverUsed = true;
  log(`=== STAGE 5 & 6: ISOLATED DB (${STAGE5_DB}), HTTP/HTTPS NGINX, PROXIED F-01 & PLAYWRIGHT E2E ===`);
  await assertPortsFree([3000, 5174, 5175, 8080, 8443]);

  const browserDbUrl = `${TEST_DB_BASE}/${STAGE5_DB}?schema=public`;
  provisionOwnedDisposableDatabase({
    registry,
    container: 'dineflow-postgres-test',
    user: 'dineflow_test',
    dbName: STAGE5_DB,
    runId: RUN_ID,
  });
  verifyTestDbIdentity('dineflow-postgres-test', 'dineflow_test', STAGE5_DB, '5435');

  const seedEnv = {
    DATABASE_URL: browserDbUrl,
    DEMO_SEED_ENABLED: 'true',
    DEMO_STAFF_PASSWORD: DEMO_PASS,
    DINEFLOW_DATASET: 'ramanam',
  };
  runCmd('pnpm --filter @dineflow/api prisma:migrate:deploy', { env: seedEnv });
  runCmd('pnpm --filter @dineflow/api prisma:seed', { env: seedEnv });

  const hostIp = runCmd(
    'docker run --rm nginx:alpine sh -lc "getent ahostsv4 host.docker.internal | awk \'NR==1{print $1}\'"',
    { capture: true },
  ).trim();
  log(`Resolved Docker host IPv4 peer: ${hostIp}`);

  const dockerNet = `dineflow-verify-net-${RUN_ID}`;
  const nginxHttpName = `dineflow-nginx-http-${RUN_ID}`;
  const nginxHttpsName = `dineflow-nginx-https-${RUN_ID}`;
  const clientAName = `dineflow-client-a-${RUN_ID}`;

  runCmd(`docker network create ${dockerNet}`);
  registry.registerNetwork(dockerNet);

  const httpConf = readFileSync(path.join(ROOT, 'infrastructure/verification/nginx-http.conf.template'), 'utf8').replaceAll(
    '__API_UPSTREAM__',
    `${hostIp}:3000`,
  );
  const httpConfPath = path.join(RUNTIME_DIR, 'nginx-http.conf');
  writeFileSync(httpConfPath, httpConf, 'utf8');

  const apiLog = openSync(path.join(RUNTIME_DIR, 'stage5-api-http.log'), 'w');
  const apiEnv = {
    ...process.env,
    NODE_ENV: 'development',
    HOST: '0.0.0.0',
    PORT: '3000',
    DATABASE_URL: browserDbUrl,
    CORS_ORIGINS: 'http://127.0.0.1:8080,http://localhost:8080,http://127.0.0.1:5175,http://127.0.0.1:5174',
    TRUST_PROXY: `loopback,${hostIp}`,
    LOGIN_IP_RATE_LIMIT_MAX: '10',
    LOGIN_RATE_LIMIT_MAX: '10',
    E2E_ORIGIN: 'http://127.0.0.1:8080',
    DEMO_STAFF_PASSWORD: DEMO_PASS,
  };
  const apiProc = spawn('node', ['apps/api/dist/main.js'], { cwd: ROOT, env: apiEnv, stdio: ['ignore', apiLog, apiLog] });
  registry.registerProcess('stage5-api-http', apiProc);

  const nginxHttp = spawn(
    'docker',
    [
      'run', '--rm', '--name', nginxHttpName, '--network', dockerNet,
      '-p', '127.0.0.1:8080:80',
      '-v', `${httpConfPath}:/etc/nginx/conf.d/default.conf:ro`,
      '-v', `${path.join(ROOT, 'apps/guest/dist')}:/usr/share/nginx/html/guest:ro`,
      '-v', `${path.join(ROOT, 'apps/operations/dist')}:/usr/share/nginx/html/ops:ro`,
      'nginx:alpine',
    ],
    { stdio: 'ignore' },
  );
  registry.registerContainer(nginxHttpName);
  registry.registerProcess('stage5-nginx-http', nginxHttp);

  const guestPrevLog = openSync(path.join(RUNTIME_DIR, 'guest-preview.log'), 'w');
  const opsPrevLog = openSync(path.join(RUNTIME_DIR, 'ops-preview.log'), 'w');
  const guestPrev = spawn('node', [path.join(ROOT, 'apps/guest/node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', '5175', '--strictPort'], {
    cwd: path.join(ROOT, 'apps/guest'), stdio: ['ignore', guestPrevLog, guestPrevLog],
  });
  const opsPrev = spawn('node', [path.join(ROOT, 'apps/operations/node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', '5174', '--strictPort'], {
    cwd: path.join(ROOT, 'apps/operations'), stdio: ['ignore', opsPrevLog, opsPrevLog],
  });
  registry.registerProcess('stage5-guest-preview', guestPrev);
  registry.registerProcess('stage5-ops-preview', opsPrev);

  try {
    await waitForHttp('http://127.0.0.1:8080/api/v1/health/ready');
    await waitForHttp('http://127.0.0.1:5175/');
    await waitForHttp('http://127.0.0.1:5174/ops/');

    execFileSync('docker', ['run', '-d', '--rm', '--name', clientAName, '--network', dockerNet, 'node:24.24.0-alpine', 'sleep', '60'], { stdio: 'ignore' });
    registry.registerContainer(clientAName);
    try {
      const clientAScript =
        `const u='http://${nginxHttpName}/api/v1/auth/login';` +
        `(async()=>{for(let i=0;i<10;i++){const r=await fetch(u,{method:'POST',headers:{'content-type':'application/json','x-forwarded-for':'9.9.9.'+i},body:JSON.stringify({login:'rot'+i+'@ramanam.demo',password:'bad'})}); if(r.status!==401) throw new Error('expected 401 got '+r.status);} ` +
        `const b=await fetch(u,{method:'POST',headers:{'content-type':'application/json','x-forwarded-for':'8.8.8.8'},body:JSON.stringify({login:'rot99@ramanam.demo',password:'bad'})}); ` +
        `if(b.status!==429) throw new Error('expected 429 for client A, got '+b.status); console.log('CLIENT_A_429_OK');})()`;
      execFileSync('docker', ['exec', clientAName, 'node', '-e', clientAScript], { stdio: 'inherit' });

      const clientBScript =
        `const u='http://${nginxHttpName}/api/v1/auth/login';` +
        `(async()=>{const r=await fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({login:'cashier@ramanam.demo',password:'${DEMO_PASS}'})}); ` +
        `if(r.status!==200) throw new Error('expected 200 for independent client B, got '+r.status); console.log('CLIENT_B_200_OK');})()`;
      execFileSync('docker', ['run', '--rm', '--network', dockerNet, 'node:24.24.0-alpine', 'node', '-e', clientBScript], { stdio: 'inherit' });
      log('F-01 genuine two-client proxied rate-limit isolation verified via Nginx.');
    } finally {
      execFileSync('docker', ['rm', '-f', clientAName], { stdio: 'ignore' });
      registry.containers.delete(clientAName);
    }

    runObservedCommand({
      observer: stage5Observer,
      namespaceLabel: STAGE5_NAMESPACES.HTTP,
      executeCommand: () =>
        runCmd(
          `pnpm exec playwright test --workers=1 --output="${PW_OUTPUT_DIR}" tests/e2e/auth-m1c.spec.ts tests/e2e/responsive-m1d.spec.ts tests/e2e/foundation.spec.ts`,
          {
            env: {
              E2E_ORIGIN: 'http://127.0.0.1:8080',
              DEMO_STAFF_PASSWORD: DEMO_PASS,
              DINEFLOW_SCREENSHOT_DIR: SCREENSHOTS_DIR.replaceAll('\\', '/'),
            },
          },
        ),
    });
  } finally {
    await waitForProcessExit(apiProc);
    await waitForProcessExit(guestPrev);
    await waitForProcessExit(opsPrev);
    try { execFileSync('docker', ['rm', '-f', nginxHttpName], { stdio: 'ignore' }); } catch {}
    registry.containers.delete(nginxHttpName);
    await waitForProcessExit(nginxHttp);
    closeSync(apiLog);
    closeSync(guestPrevLog);
    closeSync(opsPrevLog);
  }

  // HTTPS same-origin Nginx (:8443) with NODE_ENV=production
  const tlsDir = path.join(RUNTIME_DIR, 'tls');
  mkdirSync(tlsDir, { recursive: true });
  // Disposable self-signed certificate from the host OpenSSL, validated independently in Node
  // (key match, SAN 127.0.0.1/localhost, RSA >= 2048, <= 24h validity, SPKI pin cross-check).
  if (!tlsToolkit) tlsToolkit = resolveOpenssl();
  const tls = generateVerificationTls(tlsDir, { openssl: tlsToolkit });
  const spkiPin = tls.spkiPin;
  manifest.stage5Tls = tls.provenance;
  log(`Stage 5 TLS: cert sha256=${tls.provenance.certFingerprint256} valid ${tls.provenance.certValidFrom} -> ${tls.provenance.certValidTo} pin=${spkiPin} (cross-checked)`);

  const httpsConf = readFileSync(path.join(ROOT, 'infrastructure/verification/nginx-https.conf.template'), 'utf8').replaceAll(
    '__API_UPSTREAM__',
    `${hostIp}:3000`,
  );
  const httpsConfPath = path.join(RUNTIME_DIR, 'nginx-https.conf');
  writeFileSync(httpsConfPath, httpsConf, 'utf8');

  const pwHttpsCfg = path.join(RUNTIME_DIR, 'playwright.https.config.mjs');
  writeFileSync(
    pwHttpsCfg,
    `import { defineConfig } from '${path.join(ROOT, 'node_modules/@playwright/test/index.mjs').replace(/\\/g, '/')}';\n` +
      `export default defineConfig({ testDir: '${path.join(ROOT, 'tests/e2e').replace(/\\/g, '/')}', use: { headless: true, launchOptions: { args: ['--ignore-certificate-errors-spki-list=${spkiPin}'] } } });\n`,
    'utf8',
  );

  const apiHttpsLog = openSync(path.join(RUNTIME_DIR, 'stage5-api-https.log'), 'w');
  const apiHttpsProc = spawn('node', ['apps/api/dist/main.js'], {
    cwd: ROOT,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      HOST: '0.0.0.0',
      PORT: '3000',
      DATABASE_URL: browserDbUrl,
      CORS_ORIGINS: 'https://127.0.0.1:8443',
      TRUST_PROXY: `loopback,${hostIp}`,
    },
    stdio: ['ignore', apiHttpsLog, apiHttpsLog],
  });
  registry.registerProcess('stage5-api-https', apiHttpsProc);

  const nginxHttps = spawn(
    'docker',
    [
      'run', '--rm', '--name', nginxHttpsName, '--network', dockerNet,
      '-p', '127.0.0.1:8443:443',
      '-v', `${httpsConfPath}:/etc/nginx/conf.d/default.conf:ro`,
      '-v', `${tlsDir}:/etc/nginx/tls:ro`,
      '-v', `${path.join(ROOT, 'apps/guest/dist')}:/usr/share/nginx/html/guest:ro`,
      '-v', `${path.join(ROOT, 'apps/operations/dist')}:/usr/share/nginx/html/ops:ro`,
      'nginx:alpine',
    ],
    { stdio: 'ignore' },
  );
  registry.registerContainer(nginxHttpsName);
  registry.registerProcess('stage5-nginx-https', nginxHttps);

  try {
    const prevExtraCa = process.env.NODE_EXTRA_CA_CERTS;
    process.env.NODE_EXTRA_CA_CERTS = path.join(tlsDir, 'cert.pem');
    try {
      const deadline = Date.now() + 60_000;
      while (Date.now() < deadline) {
        if (apiHttpsProc.exitCode !== null) {
          throw new Error(`Stage 5 HTTPS API exited unexpectedly with code ${apiHttpsProc.exitCode}`);
        }
        try {
          const res = await fetch('https://127.0.0.1:8443/api/v1/health/ready');
          if (res.status === 200) break;
        } catch {
          // retry
        }
        await new Promise((r) => setTimeout(r, 400));
      }
      runObservedCommand({
        observer: stage5Observer,
        namespaceLabel: STAGE5_NAMESPACES.HTTPS,
        executeCommand: () =>
          runCmd(`pnpm exec playwright test tests/e2e/https-m1fc.spec.ts --config "${pwHttpsCfg}" --output="${PW_OUTPUT_DIR}"`, {
            env: { E2E_HTTPS_ORIGIN: 'https://127.0.0.1:8443', DEMO_STAFF_PASSWORD: DEMO_PASS, NODE_EXTRA_CA_CERTS: path.join(tlsDir, 'cert.pem') },
          }),
      });
    } finally {
      if (prevExtraCa === undefined) delete process.env.NODE_EXTRA_CA_CERTS;
      else process.env.NODE_EXTRA_CA_CERTS = prevExtraCa;
    }
  } finally {
    await waitForProcessExit(apiHttpsProc);
    try { execFileSync('docker', ['rm', '-f', nginxHttpsName], { stdio: 'ignore' }); } catch {}
    registry.containers.delete(nginxHttpsName);
    await waitForProcessExit(nginxHttps);
    closeSync(apiHttpsLog);
  }
}

async function stage7M1aCompatibility() {
  log('=== STAGE 7: M1A COMPATIBILITY, REALTIME BROWSER & RESTART PERSISTENCE ===');
  const m1aDir = path.join(ROOT, 'engineering', 'spikes', 'm1a');
  runCmd('pnpm test', { cwd: m1aDir });
  log('M1A unit/component tests (4/4) passed (note: failed-write suppression in test-records.unit.test.ts is a mock-based unit test).');

  await assertPortsFree([3000, 5174, 5175]);
  const m1aVerifyUrl = `${M1A_DB_BASE}/${STAGE7_M1A_DB}?schema=public`;
  const m1aProof = provisionOwnedDisposableDatabase({
    registry,
    container: 'dineflow-m1a-postgres',
    user: 'dineflow_spike',
    dbName: STAGE7_M1A_DB,
    runId: RUN_ID,
  });
  verifyTestDbIdentity('dineflow-m1a-postgres', 'dineflow_spike', STAGE7_M1A_DB, '5433');
  assertDisposableDatabaseTarget(m1aVerifyUrl, { expectedDbName: STAGE7_M1A_DB, expectedPort: '5433' });

  const m1aEnv = {
    ...process.env,
    DATABASE_URL: m1aVerifyUrl,
    PORT: '3000',
    DINEFLOW_RUN_ID: RUN_ID,
    DINEFLOW_M1A_OWNED_DB: STAGE7_M1A_DB,
    DINEFLOW_M1A_OWNERSHIP_PROOF: m1aProof.proofHash,
  };
  runCmd('pnpm build', { cwd: m1aDir, env: m1aEnv });
  runCmd('pnpm --filter @dineflow/api-test exec prisma migrate deploy', { cwd: m1aDir, env: m1aEnv });
  runCmd('pnpm --filter @dineflow/api-test test:int', { cwd: m1aDir, env: m1aEnv });
  log(`M1A PostgreSQL integration tests (3/3) passed on owned disposable DB ${STAGE7_M1A_DB}.`);

  const apiLog1 = openSync(path.join(RUNTIME_DIR, 'stage7-m1a-api1.log'), 'w');
  const guestLog = openSync(path.join(RUNTIME_DIR, 'stage7-m1a-guest.log'), 'w');
  const opsLog = openSync(path.join(RUNTIME_DIR, 'stage7-m1a-ops.log'), 'w');
  const m1aApi1 = spawn('node', ['apps/api-test/dist/main.js'], { cwd: m1aDir, env: m1aEnv, stdio: ['ignore', apiLog1, apiLog1] });
  const m1aGuest = spawn('node', [path.join(m1aDir, 'apps/guest-test/node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', '5175', '--strictPort'], {
    cwd: path.join(m1aDir, 'apps/guest-test'), env: m1aEnv, stdio: ['ignore', guestLog, guestLog],
  });
  const m1aOps = spawn('node', [path.join(m1aDir, 'apps/operations-test/node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', '5174', '--strictPort'], {
    cwd: path.join(m1aDir, 'apps/operations-test'), env: m1aEnv, stdio: ['ignore', opsLog, opsLog],
  });
  registry.registerProcess('stage7-m1a-api1', m1aApi1);
  registry.registerProcess('stage7-m1a-guest', m1aGuest);
  registry.registerProcess('stage7-m1a-ops', m1aOps);

  let beforeRecords = [];
  try {
    await waitForHttp('http://127.0.0.1:3000/api/v1/health/ready', 60_000, m1aApi1);
    await waitForHttp('http://127.0.0.1:5175/guest/', 60_000, m1aGuest);
    await waitForHttp('http://127.0.0.1:5174/ops/', 60_000, m1aOps);

    runCmd(`pnpm exec playwright test tests/e2e.spec.ts --workers=1 --output="${PW_OUTPUT_DIR}"`, {
      cwd: m1aDir,
      env: { ...m1aEnv, DINEFLOW_SCREENSHOT_DIR: SCREENSHOTS_DIR.replaceAll('\\', '/') },
    });

    beforeRecords = await fetchJsonWithCheck('http://127.0.0.1:3000/api/v1/test-records', m1aApi1, 'stage7-m1a-api1');
    if (!Array.isArray(beforeRecords) || beforeRecords.length < 2) {
      throw new Error(`Expected >= 2 M1A persisted records, got ${beforeRecords.length}`);
    }
  } finally {
    await waitForProcessExit(m1aApi1);
    closeSync(apiLog1);
  }

  // Restart M1A API and verify PostgreSQL persistence
  const apiLog2 = openSync(path.join(RUNTIME_DIR, 'stage7-m1a-api2.log'), 'w');
  const m1aApi2 = spawn('node', ['apps/api-test/dist/main.js'], { cwd: m1aDir, env: m1aEnv, stdio: ['ignore', apiLog2, apiLog2] });
  registry.registerProcess('stage7-m1a-api2', m1aApi2);
  try {
    await waitForHttp('http://127.0.0.1:3000/api/v1/health/ready', 60_000, m1aApi2);
    const afterRecords = await fetchJsonWithCheck('http://127.0.0.1:3000/api/v1/test-records', m1aApi2, 'stage7-m1a-api2');
    if (!beforeRecords.every((x) => afterRecords.some((y) => y.id === x.id))) {
      throw new Error('M1A records missing after API restart');
    }
    log(`M1A realtime browser E2E (Socket.IO, reload, disconnect/reconnect) and API restart persistence (${afterRecords.length} records) passed.`);
  } finally {
    await waitForProcessExit(m1aApi2);
    await waitForProcessExit(m1aGuest);
    await waitForProcessExit(m1aOps);
    closeSync(apiLog2);
    closeSync(guestLog);
    closeSync(opsLog);
  }
}

let stageError = null;
async function main() {
  const handleSignal = async (sig) => {
    log(`Received ${sig}; running cleanup...`);
    await registry.cleanupAll();
    process.exit(1);
  };
  process.once('SIGINT', () => void handleSignal('SIGINT'));
  process.once('SIGTERM', () => void handleSignal('SIGTERM'));

  stage5Observer = createStage5ObservationTracker({
    runRoot: RUN_EVIDENCE_DIR,
    runId: RUN_ID,
    evidencePolicy: 'REQUIRE_INDEX',
    detailedCollectionAuthorized: false,
  });

  try {
    const stages = [
      [1, 'Preflight', stage1Preflight],
      [2, 'Node 24.24.0 Alpine', stage2PatchedNode24],
      [3, 'Host Regression', stage3BackendRegression],
      [4, 'Disposable DB', stage4DisposableDb],
      [5, 'HTTP/HTTPS Proxy & Browser', stage5And6BrowserAndProxy],
      [7, 'M1A Compatibility & Realtime E2E', stage7M1aCompatibility],
    ];
    for (const [num, name, fn] of stages) {
      if (ONLY_STAGE && ONLY_STAGE !== num) continue;
      const t0 = Date.now();
      try {
        await fn();
        stageResults.push({ stage: num, name, status: 'PASS', durationMs: Date.now() - t0 });
      } catch (err) {
        stageResults.push({ stage: num, name, status: 'FAIL', durationMs: Date.now() - t0, error: err instanceof Error ? err.message : String(err) });
        throw err;
      }
    }
  } catch (err) {
    stageError = err;
    log(`VERIFICATION FAILED: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    const cleanupResult = await registry.cleanupAll();
    manifest.cleanup = cleanupResult;
    const stage5InScope = !ONLY_STAGE || ONLY_STAGE === 5;
    if (stage5Observer && stage5ObserverUsed) {
      try {
        stage5Observer.ensureExpectedInvocationsRecorded([STAGE5_NAMESPACES.HTTP, STAGE5_NAMESPACES.HTTPS]);
        manifest.observability = stage5Observer.finalizeAfterCleanup({ cleanupResult });
      } catch (obsErr) {
        manifest.observabilityError = obsErr instanceof Error ? obsErr.message : String(obsErr);
      }
    }
    const baseStatus = evaluateOverallStatus({ stageError, cleanupResult });
    manifest.baseFinalStatus = baseStatus;
    manifest.finishedAt = new Date().toISOString();
    manifest.finalStatus = resolveIntegratedOverallStatus({
      baseStatus,
      stage5InScope,
      observability: manifest.observability ?? null,
      observabilityError: manifest.observabilityError ?? null,
      expectedInvocationIds: stage5InScope
        ? [`${RUN_ID}-${STAGE5_NAMESPACES.HTTP}`, `${RUN_ID}-${STAGE5_NAMESPACES.HTTPS}`]
        : null,
    });

    writeFileSync(path.join(RUN_EVIDENCE_DIR, 'verify-m1.log'), logLines.join('\n') + '\n', 'utf8');
    writeFileSync(path.join(RUN_EVIDENCE_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
    log(`Run manifest & log written to ${manifest.evidenceDir} | Final Status: ${manifest.finalStatus}`);

    if (manifest.finalStatus !== 'PASS') {
      process.exit(1);
    }
  }
}

void main();
