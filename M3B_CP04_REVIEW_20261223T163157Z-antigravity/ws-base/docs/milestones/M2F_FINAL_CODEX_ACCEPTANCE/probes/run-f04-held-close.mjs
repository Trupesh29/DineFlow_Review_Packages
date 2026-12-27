import { execFileSync, execSync, spawn } from 'node:child_process';
import { closeSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createServer } from 'node:net';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import {
  assertDisposableDatabaseTarget,
  buildRunId,
  evaluateOverallStatus,
  provisionOwnedDisposableDatabase,
  ResourceRegistry,
} from '../../../../scripts/verification/harness-lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');
const RUN_ID = buildRunId();
const DB_NAME = `dineflow_verify_f04_${RUN_ID.toLowerCase().replace(/[^a-z0-9]/g, '').slice(-18)}`.slice(0, 48);
const CONTAINER_NAME = `dineflow-f04-probe-${DB_NAME.slice(-18)}`.slice(0, 48);
const NETWORK_NAME = `dineflow-f04-net-${DB_NAME.slice(-18)}`.slice(0, 48);
const DB_URL = `postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/${DB_NAME}?schema=public`;
const EVIDENCE_DIR = path.join(HERE, '..', 'evidence', `f04-held-close-${RUN_ID}`);
const DEMO_PASS = process.env.DEMO_STAFF_PASSWORD || 'DineFlowDemo!2026';
const registry = new ResourceRegistry(RUN_ID);
let stageError = null;
let apiLogFd = null;
let apiProc = null;
let nginxProc = null;

function run(command, env = {}) {
  execSync(command, { cwd: ROOT, env: { ...process.env, ...env }, stdio: 'inherit' });
}

async function waitFor(url, label) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Readiness timeout: ${label}`);
}

async function assertPortFree(port) {
  await new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', (error) => reject(new Error(`Required probe port ${port} is unavailable: ${error.message}`)));
    server.listen(port, '127.0.0.1', () => server.close(resolve));
  });
}

async function main() {
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  assertDisposableDatabaseTarget(DB_URL, { expectedDbName: DB_NAME, expectedPort: '5435' });

  try {
    await assertPortFree(3000);
    await assertPortFree(8080);
    provisionOwnedDisposableDatabase({
      registry,
      container: 'dineflow-postgres-test',
      user: 'dineflow_test',
      dbName: DB_NAME,
      runId: RUN_ID,
    });

    const env = {
      DATABASE_URL: DB_URL,
      DEMO_SEED_ENABLED: 'true',
      DEMO_STAFF_PASSWORD: DEMO_PASS,
      DINEFLOW_DATASET: 'ramanam',
    };
    run('pnpm --filter @dineflow/api prisma:migrate:deploy', env);
    run('pnpm --filter @dineflow/api prisma:seed', env);

    const hostIp = execFileSync(
      'docker',
      ['run', '--rm', 'nginx:alpine', 'sh', '-lc', "getent ahostsv4 host.docker.internal | awk 'NR==1{print $1}'"],
      { encoding: 'utf8' },
    ).trim();
    const nginxTemplate = readFileSync(path.join(ROOT, 'infrastructure/verification/nginx-http.conf.template'), 'utf8');
    const nginxConfPath = path.join(EVIDENCE_DIR, 'nginx-http.conf');
    writeFileSync(nginxConfPath, nginxTemplate.replaceAll('__API_UPSTREAM__', `${hostIp}:3000`), 'utf8');

    apiLogFd = openSync(path.join(EVIDENCE_DIR, 'api.log'), 'w');
    apiProc = spawn('node', ['apps/api/dist/main.js'], {
      cwd: ROOT,
      env: {
        ...process.env,
        ...env,
        HOST: '0.0.0.0',
        PORT: '3000',
        NODE_ENV: 'development',
        CORS_ORIGINS: 'http://127.0.0.1:8080,http://localhost:8080,http://127.0.0.1:5175,http://127.0.0.1:5174',
        TRUST_PROXY: `loopback,${hostIp}`,
      },
      stdio: ['ignore', apiLogFd, apiLogFd],
    });
    closeSync(apiLogFd);
    apiLogFd = null;
    registry.registerProcess('f04-probe-api', apiProc);

    await waitFor('http://127.0.0.1:3000/api/v1/health/ready', 'API directly on port 3000');
    execFileSync('docker', ['network', 'create', NETWORK_NAME], { stdio: 'ignore' });
    registry.registerNetwork(NETWORK_NAME);

    nginxProc = spawn('docker', [
      'run', '--rm', '--name', CONTAINER_NAME,
      '--network', NETWORK_NAME,
      '-p', '127.0.0.1:8080:80',
      '-v', `${nginxConfPath}:/etc/nginx/conf.d/default.conf:ro`,
      '-v', `${path.join(ROOT, 'apps/guest/dist')}:/usr/share/nginx/html/guest:ro`,
      '-v', `${path.join(ROOT, 'apps/operations/dist')}:/usr/share/nginx/html/ops:ro`,
      'nginx:alpine',
    ], { cwd: ROOT, stdio: 'ignore' });
    registry.registerContainer(CONTAINER_NAME);
    registry.registerProcess('f04-probe-nginx', nginxProc);

    await waitFor('http://127.0.0.1:8080/api/v1/health/ready', 'API through Nginx');
    await waitFor('http://127.0.0.1:8080/ops/login', 'Operations preview');

    run(`pnpm exec playwright test --config "${path.join(HERE, 'f04-playwright.config.mjs')}" --output "${path.join(EVIDENCE_DIR, 'playwright-artifacts')}"`, {
      BASE_URL: 'http://127.0.0.1:8080',
      DEMO_STAFF_PASSWORD: DEMO_PASS,
    });
  } catch (error) {
    stageError = error;
    console.error(`[F04 probe] FAILED: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    if (apiLogFd !== null) closeSync(apiLogFd);
    const cleanup = await registry.cleanupAll();
    const result = {
      runId: RUN_ID,
      gitSha: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(),
      probe: 'F04 independent post-callback held-floor-GET reproduction; two isolated NO_CHARGE closures on T4/T5',
      finalStatus: evaluateOverallStatus({ stageError, cleanupResult: cleanup }),
      cleanup,
      secretsRecorded: false,
    };
    writeFileSync(path.join(EVIDENCE_DIR, 'manifest.json'), `${JSON.stringify(result, null, 2)}\n`, 'utf8');
    console.log(`[F04 probe] Evidence ${path.relative(ROOT, EVIDENCE_DIR)} | ${result.finalStatus}`);
    if (result.finalStatus !== 'PASS') process.exitCode = 1;
  }
}

void main();
