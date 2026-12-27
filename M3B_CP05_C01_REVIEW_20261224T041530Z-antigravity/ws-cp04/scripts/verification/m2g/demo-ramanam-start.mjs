import { execFileSync, execSync, spawn } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import {
  buildRunId,
  provisionOwnedDisposableDatabase,
  ResourceRegistry,
  toDbSuffix,
  verifyDbOwnershipMarker,
} from '../harness-lib.mjs';
import {
  DEFAULT_DEMO_PASS,
  findFreePort,
  queryOwnedDb,
  ROOT,
  setupSecondaryKitchenScope,
  TEST_DB_BASE,
  TEST_DB_CONTAINER,
  TEST_DB_USER,
  validateM2gEnvContext,
} from './verify-m2g-env.mjs';

export const DEMO_STATE_PATH = path.join(ROOT, '.verification-cache', 'm2g-demo-state.json');

function detectLanIpv4() {
  const nets = os.networkInterfaces();
  const candidates = [];
  for (const [iface, entries] of Object.entries(nets)) {
    if (/virtualbox|vmware|vethernet|wsl|hyper-v/i.test(iface)) continue;
    for (const entry of entries ?? []) {
      if (entry.family === 'IPv4' && !entry.internal && !entry.address.startsWith('172.') && !entry.address.startsWith('192.168.56.')) {
        candidates.push(entry.address);
      }
    }
  }
  return candidates[0] ?? null;
}

async function main() {
  if (existsSync(DEMO_STATE_PATH)) {
    const existing = JSON.parse(readFileSync(DEMO_STATE_PATH, 'utf8'));
    throw new Error(
      `An interactive Ramanam demo is already recorded as active (runId=${existing.runId}, db=${existing.dbName}). Run "pnpm demo:ramanam:stop" first.`,
    );
  }

  const runId = buildRunId();
  const suffix = toDbSuffix(runId);
  const dbName = `dineflow_verify_m2g_demo_${suffix}`.slice(0, 48);
  const containerName = `dineflow-m2g-demo-${suffix}`.slice(0, 48);
  const dbUrl = `${TEST_DB_BASE}/${dbName}?schema=public`;
  const runtimeDir = path.join(ROOT, '.verification-cache', 'm2g-demo-runtime', runId);
  mkdirSync(runtimeDir, { recursive: true });

  const httpPort = await findFreePort(Number(process.env.M2G_DEMO_PORT || 8080));
  const apiPort = await findFreePort(3000);
  const localOrigin = `http://127.0.0.1:${httpPort}`;
  const lanIp = detectLanIpv4();
  const publicOrigin = (process.env.DINEFLOW_DEMO_ORIGIN || '').trim() || (lanIp ? `http://${lanIp}:${httpPort}` : localOrigin);

  const registry = new ResourceRegistry(runId);
  let apiProc = null;
  let containerStarted = false;

  try {
    const proof = provisionOwnedDisposableDatabase({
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

    setupSecondaryKitchenScope({
      dbName,
      runId,
      ownershipSecret: proof.secret,
      expectedProofHash: proof.proofHash,
    });

    const hostGatewayIp = execFileSync(
      'docker',
      ['run', '--rm', 'nginx:alpine', 'sh', '-lc', "getent ahostsv4 host.docker.internal | awk 'NR==1{print $1}'"],
      { encoding: 'utf8' },
    ).trim();

    const nginxConf = readFileSync(path.join(ROOT, 'infrastructure/verification/nginx-http.conf.template'), 'utf8')
      .replaceAll('__API_UPSTREAM__', `${hostGatewayIp}:${apiPort}`);
    const confPath = path.join(runtimeDir, 'nginx-http.conf');
    writeFileSync(confPath, nginxConf, 'utf8');

    const corsOrigins = Array.from(new Set([localOrigin, `http://localhost:${httpPort}`, publicOrigin])).join(',');
    const apiLogPath = path.join(runtimeDir, 'api.log');
    const apiLogFd = openSync(apiLogPath, 'a');
    apiProc = spawn('node', ['apps/api/dist/main.js'], {
      cwd: ROOT,
      detached: true,
      env: {
        ...process.env,
        ...seedEnv,
        HOST: '0.0.0.0',
        PORT: String(apiPort),
        NODE_ENV: 'development',
        CORS_ORIGINS: corsOrigins,
        TRUST_PROXY: `loopback,${hostGatewayIp}`,
      },
      stdio: ['ignore', apiLogFd, apiLogFd],
    });
    closeSync(apiLogFd);
    apiProc.unref();

    execFileSync(
      'docker',
      [
        'run',
        '-d',
        '--name',
        containerName,
        '-p',
        `0.0.0.0:${httpPort}:80`,
        '-v',
        `${confPath}:/etc/nginx/conf.d/default.conf:ro`,
        '-v',
        `${path.join(ROOT, 'apps/guest/dist')}:/usr/share/nginx/html/guest:ro`,
        '-v',
        `${path.join(ROOT, 'apps/operations/dist')}:/usr/share/nginx/html/ops:ro`,
        'nginx:alpine',
      ],
      { cwd: ROOT, stdio: 'pipe' },
    );
    containerStarted = true;

    let ready = false;
    for (let i = 0; i < 120; i++) {
      if (apiProc.exitCode !== null) {
        throw new Error(`Demo API exited prematurely with code ${apiProc.exitCode}`);
      }
      try {
        const [rHealth, rOps, rGuest] = await Promise.all([
          fetch(`${localOrigin}/api/v1/health/ready`, { signal: AbortSignal.timeout(1500) }),
          fetch(`${localOrigin}/ops/`, { signal: AbortSignal.timeout(1500) }),
          fetch(`${localOrigin}/`, { signal: AbortSignal.timeout(1500) }),
        ]);
        if (rHealth.ok && rOps.ok && rGuest.ok) {
          ready = true;
          break;
        }
      } catch {
        // wait
      }
      await new Promise((r) => setTimeout(r, 500));
    }
    if (!ready) {
      throw new Error(`Timed out waiting for interactive Ramanam demo readiness at ${localOrigin}`);
    }

    const tablesRaw = queryOwnedDb(
      dbName,
      `SELECT COALESCE(json_agg(row_to_json(t) ORDER BY t.table_number ASC)::text, '[]') FROM (
        SELECT rt.table_number, da.name AS area_name, rt.capacity, rt.qr_identifier
        FROM restaurant_tables rt
        JOIN dining_areas da ON da.id = rt.area_id
      ) t`,
      { readOnly: true },
    );
    const tables = JSON.parse(tablesRaw);

    writeFileSync(
      DEMO_STATE_PATH,
      JSON.stringify(
        {
          runId,
          dbName,
          containerName,
          apiPid: apiProc.pid,
          httpPort,
          apiPort,
          localOrigin,
          publicOrigin,
          runtimeDir,
          ownershipSecret: proof.secret,
          expectedProofHash: proof.proofHash,
          startedAt: new Date().toISOString(),
        },
        null,
        2,
      ),
      { encoding: 'utf8', mode: 0o600 },
    );

    console.log('\n============================================================');
    console.log(' DineFlow — Ramanam Interactive Demonstration Ready');
    console.log('============================================================');
    console.log(` Run ID       : ${runId}`);
    console.log(` Disposable DB: ${dbName} (127.0.0.1:5435)`);
    console.log(` Local URL    : ${localOrigin}`);
    console.log(` LAN Origin   : ${publicOrigin}`);
    console.log(` Guest Home   : ${publicOrigin}/`);
    console.log(` Staff Portal : ${localOrigin}/ops/login`);
    console.log('\n Staff Accounts (authenticate with your configured DEMO_STAFF_PASSWORD):');
    console.log('  - Owner        : owner@ramanam.demo');
    console.log('  - Manager      : manager@ramanam.demo');
    console.log('  - Waiter       : waiter@ramanam.demo');
    console.log('  - Cashier      : cashier@ramanam.demo');
    console.log('  - Kitchen Main : kitchen@ramanam.demo (Idli & Steaming, Main Kitchen, Beverages)');
    console.log('  - Kitchen Dosa : kitchen-dosa@ramanam.demo (Dosa station)');
    console.log('\n Ramanam Table QR URLs:');
    for (const t of tables) {
      console.log(`  - ${t.table_number} (${t.area_name}, ${t.capacity} seats): ${publicOrigin}/guest/table/${t.qr_identifier}`);
    }
    console.log('\n To shut down cleanly and remove the disposable DB & container:');
    console.log('   pnpm demo:ramanam:stop\n');
  } catch (err) {
    if (containerStarted) {
      try {
        execFileSync('docker', ['rm', '-f', containerName], { stdio: 'ignore' });
      } catch {
        // best effort
      }
    }
    if (apiProc?.pid) {
      try {
        if (process.platform === 'win32') {
          execFileSync('taskkill', ['/PID', String(apiProc.pid), '/F', '/T'], { stdio: 'ignore' });
        } else {
          process.kill(apiProc.pid, 'SIGKILL');
        }
      } catch {
        // best effort
      }
    }
    await registry.cleanupAll().catch(() => null);
    throw err;
  }
}

main().catch((err) => {
  console.error('[demo:ramanam:start] FAILED:', err instanceof Error ? err.message : err);
  process.exit(1);
});
