import { execFileSync, execSync, spawn } from 'node:child_process';
import { closeSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { captureProxyOutput } from './proxy-diagnostics.mjs';
import { startHealthDiagnostics } from './health-diagnostics.mjs';
import {
  assertDisposableDatabaseTarget,
  buildRunId,
  createDbOwnershipProof,
  evaluateOverallStatus,
  provisionOwnedDisposableDatabase,
  ResourceRegistry,
  toDbSuffix,
  verifyDbOwnershipMarker,
} from '../harness-lib.mjs';
import {
  API_CONTAINER_PORT,
  API_RUNTIME_IMAGE,
  assertOwnedResourceName,
  assertRunSubnet,
  containerApiEnvironment,
  deriveContainerDatabaseUrl,
  PLATFORM_DB_CONTAINER,
  PLATFORM_DB_INTERNAL_PORT,
  PLATFORM_NETWORK,
  prepareApiRuntime,
} from './api-runtime.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT = path.resolve(__dirname, '..', '..', '..');
export const TEST_DB_CONTAINER = 'dineflow-postgres-test';
export const TEST_DB_USER = 'dineflow_test';
export const TEST_DB_BASE = 'postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435';
export const DEFAULT_DEMO_PASS = process.env.DEMO_STAFF_PASSWORD || 'DineFlowDemo!2026';

const PROTECTED_DATABASES = new Set([
  'dineflow_dev',
  'dineflow_ramanam',
  'dineflow_test',
  'dineflow_m1a',
  'dineflow_m1a_spike',
  'postgres',
  'template0',
  'template1',
]);

export function validateM2gEnvContext({
  runId,
  dbName,
  dbUrl,
  ownershipSecret,
  expectedProofHash,
  dataset = 'ramanam',
  httpPort = 8080,
  apiPort = 3000,
}) {
  if (!runId || typeof runId !== 'string' || !runId.trim()) {
    throw new Error('M2G environment rejected: missing runId');
  }
  if (!dbName || typeof dbName !== 'string' || PROTECTED_DATABASES.has(dbName.trim())) {
    throw new Error(`M2G environment rejected: protected or invalid dbName "${dbName}"`);
  }
  if (dataset !== 'ramanam') {
    throw new Error(`M2G environment rejected: DINEFLOW_DATASET must be "ramanam", got "${dataset}"`);
  }
  if (!ownershipSecret || typeof ownershipSecret !== 'string' || !/^[a-f0-9]{64}$/i.test(ownershipSecret)) {
    throw new Error('M2G environment rejected: missing or malformed ownershipSecret');
  }
  if (!expectedProofHash || typeof expectedProofHash !== 'string' || !/^[a-f0-9]{64}$/i.test(expectedProofHash)) {
    throw new Error('M2G environment rejected: missing or malformed expectedProofHash');
  }
  const expectedFromSecret = createDbOwnershipProofFromSecret(ownershipSecret);
  if (expectedFromSecret !== expectedProofHash) {
    throw new Error('M2G environment rejected: ownershipSecret does not match expectedProofHash');
  }
  assertDisposableDatabaseTarget(dbUrl, { expectedDbName: dbName, expectedPort: '5435' });

  const envUrlOverride = process.env.M2G_UNSAFE_DB_OVERRIDE || '';
  if (envUrlOverride.trim()) {
    assertDisposableDatabaseTarget(envUrlOverride.trim(), { expectedDbName: dbName, expectedPort: '5435' });
  }
  if (!Number.isInteger(httpPort) || httpPort < 1024 || httpPort > 65535) {
    throw new Error(`M2G environment rejected: invalid httpPort "${httpPort}"`);
  }
  if (!Number.isInteger(apiPort) || apiPort < 1024 || apiPort > 65535) {
    throw new Error(`M2G environment rejected: invalid apiPort "${apiPort}"`);
  }
}

import { createHash } from 'node:crypto';
function createDbOwnershipProofFromSecret(secret) {
  return createHash('sha256').update(secret).digest('hex');
}

export async function isPortFree(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', () => resolve(false));
    srv.listen(port, host, () => srv.close(() => resolve(true)));
  });
}

export async function findFreePort(preferredPort) {
  if (await isPortFree(preferredPort)) return preferredPort;
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

export function queryOwnedDb(dbName, sql, { readOnly = true } = {}) {
  const stmt = readOnly ? `BEGIN TRANSACTION READ ONLY; ${sql}; COMMIT;` : sql;
  return execFileSync(
    'docker',
    ['exec', TEST_DB_CONTAINER, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', TEST_DB_USER, '-d', dbName, '-c', stmt],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ).trim();
}

export function setupSecondaryKitchenScope({ dbName, runId, ownershipSecret, expectedProofHash }) {
  verifyDbOwnershipMarker({
    container: TEST_DB_CONTAINER,
    user: TEST_DB_USER,
    dbName,
    runId,
    ownershipSecret,
    expectedProofHash,
  });
  // Provision a second differently-scoped KITCHEN actor ("kitchen-dosa@ramanam.demo" -> Dosa only)
  // while scoping seeded "kitchen@ramanam.demo" to Beverages + Idli & Steaming + Main Kitchen.
  // Only executes inside a verified run-owned disposable test DB.
  const sql = `
    WITH r AS (SELECT id FROM restaurants WHERE slug = 'ramanam' LIMIT 1),
         k_role AS (SELECT id FROM roles WHERE key = 'KITCHEN' LIMIT 1),
         k_main AS (
           SELECT u.id, u.password_hash, u.restaurant_id
           FROM users u JOIN r ON u.restaurant_id = r.id
           WHERE u.login = 'kitchen@ramanam.demo' LIMIT 1
         ),
         ins_user AS (
           INSERT INTO users (id, restaurant_id, name, login, password_hash, active, version, created_at, updated_at)
           SELECT gen_random_uuid(), k_main.restaurant_id, 'Ananya Dosa Chef', 'kitchen-dosa@ramanam.demo', k_main.password_hash, true, 1, NOW(), NOW()
           FROM k_main
           ON CONFLICT (restaurant_id, login) DO UPDATE SET active = true
           RETURNING id, restaurant_id
         ),
         ins_role AS (
           INSERT INTO user_roles (user_id, role_id)
           SELECT ins_user.id, k_role.id FROM ins_user, k_role
           ON CONFLICT DO NOTHING
         ),
         del_main_dosa AS (
           DELETE FROM kitchen_staff_assignments ksa
           USING k_main, kitchen_stations ks
           WHERE ksa.user_id = k_main.id
             AND ks.id = ksa.station_id
             AND ks.name = 'Dosa'
         ),
         del_sec_other AS (
           DELETE FROM kitchen_staff_assignments ksa
           USING ins_user, kitchen_stations ks
           WHERE ksa.user_id = ins_user.id
             AND ks.id = ksa.station_id
             AND ks.name <> 'Dosa'
         )
    INSERT INTO kitchen_staff_assignments (user_id, station_id, restaurant_id)
    SELECT ins_user.id, ks.id, ins_user.restaurant_id
    FROM ins_user
    JOIN kitchen_stations ks ON ks.restaurant_id = ins_user.restaurant_id AND ks.name = 'Dosa'
    ON CONFLICT DO NOTHING;
  `;
  execFileSync(
    'docker',
    ['exec', TEST_DB_CONTAINER, 'psql', '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-U', TEST_DB_USER, '-d', dbName, '-c', sql],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
}

export async function createM2gEnvironment({
  evidenceRootDir = path.join(ROOT, 'docs', 'evidence', 'verification-runs', 'M2G_RAMANAM'),
  dbPrefix = 'dineflow_verify_m2g',
  containerPrefix = 'dineflow-m2g-nginx',
  httpPort: preferredHttpPort = 8080,
  apiPort: preferredApiPort = 3000,
  includeSecondaryKitchen = true,
  existingRunId = null,
  apiRuntime = null,
} = {}) {
  const runId = existingRunId || buildRunId();
  const suffix = toDbSuffix(runId);
  const dbName = `${dbPrefix}_${suffix}`.slice(0, 48);
  const containerName = `${containerPrefix}-${suffix}`.slice(0, 48);
  const dbUrl = `${TEST_DB_BASE}/${dbName}?schema=public`;
  const evidenceDir = path.join(evidenceRootDir, runId);
  const screenshotDir = path.join(evidenceDir, 'screenshots');
  mkdirSync(screenshotDir, { recursive: true });

  const httpPort = await findFreePort(preferredHttpPort);
  const apiPort = await findFreePort(preferredApiPort);

  const registry = new ResourceRegistry(runId);
  let proof = null;
  let cleaned = false;
  let proxyCapture = null;
  let healthCapture = null;

  const cleanup = async () => {
    if (cleaned) return null;
    cleaned = true;
    const result = await registry.cleanupAll();
    if (proxyCapture) {
      await Promise.race([proxyCapture.closedPromise, new Promise((resolve) => setTimeout(resolve, 2000))]);
    }
    if (proxyCapture && (!proxyCapture.closed || proxyCapture.error)) {
      result.ok = false;
      result.errors.push(`Proxy diagnostic capture failed: ${proxyCapture.error ?? 'stream did not close'}`);
    }
    if (healthCapture) {
      const health = await healthCapture.stop();
      if (health.error) {
        result.ok = false;
        result.errors.push(`Infrastructure diagnostic capture failed: ${health.error}`);
      }
    }
    return result;
  };

  const onSignal = (sig) => {
    console.error(`[m2g-env] Received ${sig}; cleaning owned resources for run ${runId}...`);
    void cleanup().finally(() => process.exit(1));
  };
  process.once('SIGINT', onSignal);
  process.once('SIGTERM', onSignal);

  try {
    proof = provisionOwnedDisposableDatabase({
      registry,
      container: TEST_DB_CONTAINER,
      user: TEST_DB_USER,
      dbName,
      runId,
    });

    validateM2gEnvContext({
      runId,
      dbName,
      dbUrl,
      ownershipSecret: proof.secret,
      expectedProofHash: proof.proofHash,
      dataset: 'ramanam',
      httpPort,
      apiPort,
    });

    verifyDbOwnershipMarker({
      container: TEST_DB_CONTAINER,
      user: TEST_DB_USER,
      dbName,
      runId,
      ownershipSecret: proof.secret,
      expectedProofHash: proof.proofHash,
    });

    const seedEnv = {
      ...process.env,
      DATABASE_URL: dbUrl,
      DEMO_SEED_ENABLED: 'true',
      DEMO_STAFF_PASSWORD: DEFAULT_DEMO_PASS,
      DINEFLOW_DATASET: 'ramanam',
    };
    execSync('pnpm --filter @dineflow/api prisma:migrate:deploy', { cwd: ROOT, env: seedEnv, stdio: 'inherit' });
    execSync('pnpm --filter @dineflow/api prisma:seed', { cwd: ROOT, env: seedEnv, stdio: 'inherit' });

    if (includeSecondaryKitchen) {
      setupSecondaryKitchenScope({
        dbName,
        runId,
        ownershipSecret: proof.secret,
        expectedProofHash: proof.proofHash,
      });
    }

    // Containerised topology: nginx and the API share a run-owned bridge network (production shape,
    // infrastructure/nginx.conf). No request crosses the Docker Desktop host gateway.
    const runtime = apiRuntime ?? prepareApiRuntime({ runId, registry, root: ROOT });
    const networkName = assertOwnedResourceName(`dineflow-m2g-net-${suffix}`.slice(0, 63));
    const apiContainerName = assertOwnedResourceName(`dineflow-m2g-api-${suffix}`.slice(0, 63));
    assertOwnedResourceName(containerName);

    const platformNetworks = execFileSync('docker', ['inspect', '--format', '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}', PLATFORM_DB_CONTAINER], { encoding: 'utf8' })
      .trim().split(/\s+/);
    if (!platformNetworks.includes(PLATFORM_NETWORK)) {
      throw new Error(`Protected test DB container is not attached to ${PLATFORM_NETWORK}; refusing containerised API`);
    }

    execFileSync('docker', ['network', 'create', '--label', `dineflow.verify.run=${runId}`, networkName], { stdio: 'ignore' });
    registry.registerNetwork(networkName);
    const subnet = assertRunSubnet(execFileSync('docker', ['network', 'inspect', '--format', '{{range .IPAM.Config}}{{.Subnet}}{{end}}', networkName], { encoding: 'utf8' }).trim());

    const containerDbUrl = deriveContainerDatabaseUrl(dbUrl, { expectedDbName: dbName, assertHostTarget: assertDisposableDatabaseTarget });
    verifyDbOwnershipMarker({
      container: TEST_DB_CONTAINER,
      user: TEST_DB_USER,
      dbName,
      runId,
      ownershipSecret: proof.secret,
      expectedProofHash: proof.proofHash,
    });

    const nginxConf = readFileSync(path.join(ROOT, 'infrastructure/verification/nginx-http.conf.template'), 'utf8')
      .replaceAll('__API_UPSTREAM__', `api:${API_CONTAINER_PORT}`);
    const confPath = path.join(evidenceDir, 'nginx-http.conf');
    writeFileSync(confPath, nginxConf, 'utf8');

    const baseUrl = `http://127.0.0.1:${httpPort}`;
    const apiEnv = containerApiEnvironment({
      databaseUrl: containerDbUrl,
      corsOrigin: baseUrl,
      trustProxy: subnet,
      runId,
      demoPassword: DEFAULT_DEMO_PASS,
    });
    // Values are handed to the Docker CLI through its environment (`-e NAME`), never as argv text.
    execFileSync('docker', [
      'create', '--name', apiContainerName,
      '--label', `dineflow.verify.run=${runId}`,
      '--network', networkName, '--network-alias', 'api',
      '-v', `${runtime.volume}:/app:ro`,
      '-w', '/app/apps/api',
      ...Object.keys(apiEnv).flatMap((key) => ['-e', key]),
      API_RUNTIME_IMAGE, 'node', 'dist/main.js',
    ], { env: { ...process.env, ...apiEnv }, stdio: 'ignore' });
    registry.registerContainer(apiContainerName);
    execFileSync('docker', ['network', 'connect', PLATFORM_NETWORK, apiContainerName], { stdio: 'ignore' });

    const apiLogPath = path.join(evidenceDir, 'api.log');
    const apiLogFd = openSync(apiLogPath, 'a');
    const apiProc = spawn('docker', ['start', '--attach', apiContainerName], {
      cwd: ROOT,
      stdio: ['ignore', apiLogFd, apiLogFd],
    });
    closeSync(apiLogFd);
    registry.registerProcess('m2g-api', apiProc);

    let apiRunning = false;
    for (let i = 0; i < 60 && !apiRunning; i++) {
      if (apiProc.exitCode !== null) throw new Error(`M2G API container exited prematurely with code ${apiProc.exitCode}`);
      try {
        apiRunning = execFileSync('docker', ['inspect', '--format', '{{.State.Running}}', apiContainerName], { encoding: 'utf8' }).trim() === 'true';
      } catch { /* retry */ }
      if (!apiRunning) await new Promise((r) => setTimeout(r, 250));
    }
    if (!apiRunning) throw new Error('M2G API container did not reach running state');

    const nginxProc = spawn(
      'docker',
      [
        'run',
        '--rm',
        '--name',
        containerName,
        '--label',
        `dineflow.verify.run=${runId}`,
        '--network',
        networkName,
        '-p',
        `${httpPort}:80`,
        '-v',
        `${confPath}:/etc/nginx/conf.d/default.conf:ro`,
        '-v',
        `${path.join(ROOT, 'apps/guest/dist')}:/usr/share/nginx/html/guest:ro`,
        '-v',
        `${path.join(ROOT, 'apps/operations/dist')}:/usr/share/nginx/html/ops:ro`,
        'nginx:alpine',
      ],
      { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] },
    );
    registry.registerContainer(containerName);
    const proxyLogPath = path.join(evidenceDir, 'nginx-proxy.log');
    proxyCapture = captureProxyOutput(nginxProc, proxyLogPath);
    const healthLogPath = path.join(evidenceDir, 'infrastructure-health.jsonl');
    const dockerEventsPath = path.join(evidenceDir, 'docker-events.log');
    healthCapture = startHealthDiagnostics({ logPath: healthLogPath, eventPath: dockerEventsPath,
      containerName, apiContainerName, apiPid: null, runId });
    apiProc.once('exit', (code, signal) => healthCapture?.mark('verify.api.process-exit', { code, signal }));
    nginxProc.once('exit', (code, signal) => healthCapture?.mark('verify.proxy.process-exit', { code, signal }));
    const topology = {
      kind: 'container-api',
      network: networkName,
      subnet,
      apiContainer: apiContainerName,
      apiUpstream: `api:${API_CONTAINER_PORT}`,
      databaseHost: `${PLATFORM_DB_CONTAINER}:${PLATFORM_DB_INTERNAL_PORT}`,
      runtimeVolume: runtime.volume,
      runtimeImage: runtime.image,
      runtimeSourceSha: runtime.sourceSha,
    };

    let ready = false;
    for (let i = 0; i < 120; i++) {
      if (apiProc.exitCode !== null) {
        throw new Error(`M2G API container exited prematurely with code ${apiProc.exitCode}`);
      }
      try {
        const [rHealth, rOps, rGuest] = await Promise.all([
          fetch(`${baseUrl}/api/v1/health/ready`, { signal: AbortSignal.timeout(1500) }),
          fetch(`${baseUrl}/ops/`, { signal: AbortSignal.timeout(1500) }),
          fetch(`${baseUrl}/`, { signal: AbortSignal.timeout(1500) }),
        ]);
        if (rHealth.ok && rOps.ok && rGuest.ok) {
          ready = true;
          break;
        }
      } catch {
        // retry
      }
      await new Promise((r) => setTimeout(r, 500));
    }
    if (!ready) {
      throw new Error(`Timed out waiting for M2G gateway readiness at ${baseUrl}`);
    }

    return {
      runId,
      dbName,
      containerName,
      httpPort,
      apiPort,
      baseUrl,
      evidenceDir,
      screenshotDir,
      apiLogPath,
      proxyLogPath,
      healthLogPath,
      dockerEventsPath,
      topology,
      proof,
      registry,
      cleanup: async () => {
        process.off('SIGINT', onSignal);
        process.off('SIGTERM', onSignal);
        return cleanup();
      },
      verifyOwnership: () =>
        verifyDbOwnershipMarker({
          container: TEST_DB_CONTAINER,
          user: TEST_DB_USER,
          dbName,
          runId,
          ownershipSecret: proof.secret,
          expectedProofHash: proof.proofHash,
        }),
      evaluateOverallStatus,
      queryReadOnly: (sql) => queryOwnedDb(dbName, sql, { readOnly: true }),
    };
  } catch (err) {
    const cleanupResult = await cleanup();
    process.off('SIGINT', onSignal);
    process.off('SIGTERM', onSignal);
    err.cleanupResult = cleanupResult;
    throw err;
  }
}

export { buildRunId, createDbOwnershipProof, evaluateOverallStatus, ResourceRegistry, toDbSuffix, verifyDbOwnershipMarker };
