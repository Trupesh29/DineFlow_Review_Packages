import { execFileSync, execSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import {
  assertDisposableDatabaseTarget,
  buildRunId,
  evaluateOverallStatus,
  provisionOwnedDisposableDatabase,
  ResourceRegistry,
  toDbSuffix,
} from './harness-lib.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');

const RUN_ID = buildRunId();
const DB_NAME = `dineflow_verify_m2w_${toDbSuffix(RUN_ID)}`.slice(0, 58);
const CONTAINER_NAME = `dineflow-m2w-nginx-${toDbSuffix(RUN_ID)}`.slice(0, 48);
const DB_URL = `postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/${DB_NAME}?schema=public`;
const EVIDENCE_DIR = path.join(ROOT, 'docs', 'evidence', 'verification-runs', 'M2_BROWSER', RUN_ID);
const SCREENSHOT_DIR = path.join(EVIDENCE_DIR, 'screenshots');
const DEMO_PASS = process.env.DEMO_STAFF_PASSWORD || 'DineFlowDemo!2026';

function runCmd(cmd, env = {}) {
  return execSync(cmd, {
    cwd: ROOT,
    env: { ...process.env, ...env },
    stdio: 'inherit',
  });
}

async function main() {
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
  assertDisposableDatabaseTarget(DB_URL, { expectedDbName: DB_NAME, expectedPort: '5435' });
  const registry = new ResourceRegistry(RUN_ID);
  let stageError = null;

  try {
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
    runCmd('pnpm --filter @dineflow/api prisma:migrate:deploy', env);
    runCmd('pnpm --filter @dineflow/api prisma:seed', env);

    const ip = execFileSync(
      'docker',
      ['run', '--rm', 'nginx:alpine', 'sh', '-lc', "getent ahostsv4 host.docker.internal | awk 'NR==1{print $1}'"],
      { encoding: 'utf8' },
    ).trim();
    const conf = readFileSync(path.join(ROOT, 'infrastructure/verification/nginx-http.conf.template'), 'utf8').replaceAll(
      '__API_UPSTREAM__',
      `${ip}:3000`,
    );
    const confPath = path.join(EVIDENCE_DIR, 'nginx-http.conf');
    writeFileSync(confPath, conf, 'utf8');

    const apiProc = spawn('node', ['apps/api/dist/main.js'], {
      cwd: ROOT,
      env: {
        ...process.env,
        ...env,
        HOST: '0.0.0.0',
        PORT: '3000',
        NODE_ENV: 'development',
        CORS_ORIGINS: 'http://127.0.0.1:8080',
        TRUST_PROXY: `loopback,${ip}`,
      },
      stdio: 'ignore',
    });
    registry.registerProcess('m2-browser-api', apiProc);

    const nginxProc = spawn(
      'docker',
      [
        'run',
        '--rm',
        '--name',
        CONTAINER_NAME,
        '-p',
        '127.0.0.1:8080:80',
        '-v',
        `${confPath}:/etc/nginx/conf.d/default.conf:ro`,
        '-v',
        `${path.join(ROOT, 'apps/guest/dist')}:/usr/share/nginx/html/guest:ro`,
        '-v',
        `${path.join(ROOT, 'apps/operations/dist')}:/usr/share/nginx/html/ops:ro`,
        'nginx:alpine',
      ],
      { stdio: 'ignore' },
    );
    registry.registerContainer(CONTAINER_NAME);
    registry.registerProcess('m2-browser-nginx', nginxProc);

    let ready = false;
    for (let i = 0; i < 60; i++) {
      try {
        const res = await fetch('http://127.0.0.1:8080/api/v1/health/ready', {
          headers: { connection: 'close' },
          signal: AbortSignal.timeout(2000),
        });
        if (res.ok) {
          ready = true;
          break;
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 400));
    }
    if (!ready) throw new Error('HTTP stack did not become ready on 127.0.0.1:8080');

    runCmd(
      `pnpm exec playwright test tests/e2e/m2a-owner-config.spec.ts tests/e2e/m2b-sessions-guest.spec.ts tests/e2e/m2c-ordering.spec.ts --workers=1 --output="${path.join(EVIDENCE_DIR, 'playwright-artifacts')}"`,
      {
        ...env,
        E2E_ORIGIN: 'http://127.0.0.1:8080',
        DINEFLOW_SCREENSHOT_DIR: SCREENSHOT_DIR.replaceAll('\\', '/'),
      },
    );
  } catch (err) {
    stageError = err;
    console.error('[verify:m2:browser] FAILED:', err instanceof Error ? err.message : String(err));
  } finally {
    const cleanupResult = await registry.cleanupAll();
    const finalStatus = evaluateOverallStatus({ stageError, cleanupResult });
    writeFileSync(
      path.join(EVIDENCE_DIR, 'manifest.json'),
      JSON.stringify({ runId: RUN_ID, database: DB_NAME, cleanup: cleanupResult, finalStatus }, null, 2) + '\n',
      'utf8',
    );
    console.log(`[verify:m2:browser] Evidence: ${path.relative(ROOT, EVIDENCE_DIR)} | Final Status: ${finalStatus}`);
    if (finalStatus !== 'PASS') process.exit(1);
  }
}

void main();
