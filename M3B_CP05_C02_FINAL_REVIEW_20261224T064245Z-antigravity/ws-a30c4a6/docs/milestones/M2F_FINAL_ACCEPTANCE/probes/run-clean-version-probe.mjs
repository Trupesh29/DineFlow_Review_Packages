import { requiredProbeSetting } from './probe-settings.mjs';
import { execFileSync, execSync, spawn } from 'node:child_process';
import { closeSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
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
} from '../../../../scripts/verification/harness-lib.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../../../..');

const RUN_ID = buildRunId();
const DB_NAME = `dineflow_verify_m2fr_${toDbSuffix(RUN_ID)}`.slice(0, 48);
const CONTAINER_NAME = `dineflow-m2f-ram-nginx-${toDbSuffix(RUN_ID)}`.slice(0, 48);
const DB_URL = `postgresql://dineflow_test:${encodeURIComponent(requiredProbeSetting('M2F_PROBE_DATABASE_PASSWORD'))}@127.0.0.1:5435/${DB_NAME}?schema=public`;
const EVIDENCE_DIR = path.join(ROOT, 'docs', 'milestones', 'M2F_FINAL_ACCEPTANCE', 'evidence', 'clean-version-' + RUN_ID);
const SCREENSHOT_DIR = path.join(EVIDENCE_DIR, 'screenshots');
const DEMO_PASS = (process.env.DEMO_STAFF_PASSWORD ?? (() => { throw new Error('DEMO_STAFF_PASSWORD is required'); })());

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
  let dbProof = null;

  try {
    const net = await import('node:net');
    for (const port of [3045, 18080]) {
      const server = net.createServer();
      await new Promise((resolve, reject) => server.once('error', reject).listen(port, '0.0.0.0', resolve));
      await new Promise((resolve) => server.close(resolve));
    }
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
      `${ip}:3045`,
    );
    const confPath = path.join(EVIDENCE_DIR, 'nginx-http.conf');
    writeFileSync(confPath, conf, 'utf8');

    const apiLogFd = openSync(path.join(EVIDENCE_DIR, 'api.log'), 'a');
    const apiProc = spawn('node', ['apps/api/dist/main.js'], {
      cwd: ROOT,
      env: {
        ...process.env,
        ...env,
        HOST: '0.0.0.0',
        PORT: '3045',
        NODE_ENV: 'development',
        CORS_ORIGINS: 'http://127.0.0.1:18080',
        TRUST_PROXY: `loopback,${ip}`,
      },
      stdio: ['ignore', apiLogFd, apiLogFd],
    });
    closeSync(apiLogFd);
    registry.registerProcess('m2f-clean-version-api', apiProc);

    const nginxProc = spawn(
      'docker',
      [
        'run',
        '--rm',
        '--name',
        CONTAINER_NAME,
        '-p',
        '18080:80',
        '-v',
        `${confPath}:/etc/nginx/conf.d/default.conf:ro`,
        '-v',
        `${path.join(ROOT, 'apps/guest/dist')}:/usr/share/nginx/html/guest:ro`,
        '-v',
        `${path.join(ROOT, 'apps/operations/dist')}:/usr/share/nginx/html/ops:ro`,
        'nginx:alpine',
      ],
      { cwd: ROOT, stdio: 'ignore' },
    );
    registry.registerContainer(CONTAINER_NAME, nginxProc);

    let ready = false;
    for (let i = 0; i < 120; i++) {
      try {
        const r = await fetch('http://127.0.0.1:18080/api/v1/health/ready');
        const ops = await fetch('http://127.0.0.1:18080/ops/');
        if (r.ok && ops.ok) {
          ready = true;
          break;
        }
      } catch {
        // wait
      }
      await new Promise((r) => setTimeout(r, 500));
    }
    if (!ready) {
      throw new Error('Timed out waiting for http://127.0.0.1:18080/api/v1/health/ready and /ops/');
    }

    runCmd(
      `pnpm exec playwright test --config=docs/milestones/M2F_FINAL_ACCEPTANCE/probes/clean-version.config.ts --workers=1 --output="${path.join(EVIDENCE_DIR, 'playwright-artifacts')}"`,
      {
        BASE_URL: 'http://127.0.0.1:18080',
        M2F_SHOT_DIR: SCREENSHOT_DIR,
        DEMO_STAFF_PASSWORD: DEMO_PASS,
        VERIFY_DB_NAME: DB_NAME,
      },
    );

    dbProof = { focusedBrowserProbe: true };
  } catch (err) {
    stageError = err;
    console.error(`[verify:m2f:ramanam] FAILED: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    const cleanup = await registry.cleanupAll();
    const finalStatus = evaluateOverallStatus({ stageError, cleanupResult: cleanup });
    writeFileSync(
      path.join(EVIDENCE_DIR, 'manifest.json'),
      JSON.stringify(
        {
          runId: RUN_ID,
          dataset: 'ramanam',
          restaurantSlug: 'ramanam',
          database: DB_NAME,
          dbProof,
          cleanup,
          finalStatus,
        },
        null,
        2,
      ),
      'utf8',
    );
    console.log(
      `[verify:m2f:ramanam] Evidence: ${path.relative(ROOT, EVIDENCE_DIR)} | Final Status: ${finalStatus}`,
    );
    if (finalStatus !== 'PASS') process.exit(1);
  }
}

main();
