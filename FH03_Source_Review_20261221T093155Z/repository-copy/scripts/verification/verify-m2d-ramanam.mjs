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
} from './harness-lib.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');

const RUN_ID = buildRunId();
const DB_NAME = `dineflow_verify_m2dr_${toDbSuffix(RUN_ID)}`.slice(0, 48);
const CONTAINER_NAME = `dineflow-m2d-ram-nginx-${toDbSuffix(RUN_ID)}`.slice(0, 48);
const DB_URL = `postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/${DB_NAME}?schema=public`;
const EVIDENCE_DIR = path.join(ROOT, 'docs', 'evidence', 'verification-runs', 'M2D_RAMANAM', RUN_ID);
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
  let dbProof = null;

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

    const apiLogFd = openSync(path.join(EVIDENCE_DIR, 'api.log'), 'a');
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
      stdio: ['ignore', apiLogFd, apiLogFd],
    });
    closeSync(apiLogFd);
    registry.registerProcess('m2d-ramanam-api', apiProc);

    const nginxLogFd = openSync(path.join(EVIDENCE_DIR, 'nginx.log'), 'a');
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
      { stdio: ['ignore', nginxLogFd, nginxLogFd] },
    );
    closeSync(nginxLogFd);
    registry.registerContainer(CONTAINER_NAME, nginxProc);

    let ready = false;
    let directReady = false;
    let proxyReady = false;
    for (let i = 0; i < 120; i++) {
      if (apiProc.exitCode !== null) {
        const tail = readFileSync(path.join(EVIDENCE_DIR, 'api.log'), 'utf8').slice(-800);
        throw new Error(`API process exited early with code ${apiProc.exitCode}: ${tail}`);
      }
      if (nginxProc.exitCode !== null) {
        const tail = readFileSync(path.join(EVIDENCE_DIR, 'nginx.log'), 'utf8').slice(-800);
        throw new Error(`Nginx container exited early with code ${nginxProc.exitCode}: ${tail}`);
      }
      try {
        if (!directReady) {
          const directRes = await fetch('http://127.0.0.1:3000/api/v1/health/ready');
          directReady = directRes.ok;
        }
        if (directReady) {
          const res = await fetch('http://127.0.0.1:8080/api/v1/health/ready');
          const ops = await fetch('http://127.0.0.1:8080/ops/');
          proxyReady = res.ok && ops.ok;
        }
        if (directReady && proxyReady) {
          ready = true;
          break;
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 500));
    }
    if (!ready) {
      throw new Error(`HTTP stack did not become ready on 127.0.0.1:8080 (directReady=${directReady}, proxyReady=${proxyReady})`);
    }

    runCmd(
      `pnpm exec playwright test tests/e2e/m2d-operations.spec.ts --workers=1 --output="${path.join(EVIDENCE_DIR, 'playwright-artifacts')}"`,
      {
        ...env,
        E2E_ORIGIN: 'http://127.0.0.1:8080',
        DINEFLOW_SCREENSHOT_DIR: SCREENSHOT_DIR.replaceAll('\\', '/'),
      },
    );

    const rawProof = execFileSync(
      'docker',
      [
        'exec',
        'dineflow-postgres-test',
        'psql',
        '-U',
        'dineflow_test',
        '-d',
        DB_NAME,
        '-t',
        '-A',
        '-c',
        "SELECT json_build_object('orders',(SELECT count(*)::int FROM orders WHERE decision_status='ACCEPTED'),'tasks_ready_served',(SELECT count(*)::int FROM kitchen_tasks WHERE status='READY' AND served_at IS NOT NULL),'ready_unserved',(SELECT count(*)::int FROM kitchen_tasks WHERE status='READY' AND served_at IS NULL),'bill_items',(SELECT count(*)::int FROM bill_items),'bills',(SELECT count(*)::int FROM bills),'tables',(SELECT json_agg(json_build_object('table',rt.table_number,'sessionStatus',ds.status::text,'billStatus',b.status::text,'subtotalMinor',b.subtotal_minor::text,'cgstMinor',b.cgst_minor::text,'sgstMinor',b.sgst_minor::text,'totalMinor',b.total_minor::text,'acceptedOrders',(SELECT count(*)::int FROM orders o WHERE o.session_id=ds.id AND o.decision_status='ACCEPTED'),'servedTasks',(SELECT count(*)::int FROM kitchen_tasks kt JOIN order_items oi ON oi.id=kt.order_item_id JOIN orders o ON o.id=oi.order_id WHERE o.session_id=ds.id AND kt.status='READY' AND kt.served_at IS NOT NULL),'billItems',(SELECT count(*)::int FROM bill_items bi WHERE bi.bill_id=b.id)) ORDER BY rt.table_number) FROM dining_sessions ds JOIN restaurant_tables rt ON rt.id=ds.table_id JOIN bills b ON b.session_id=ds.id WHERE rt.table_number IN ('T1','T2')),'water_completed',(SELECT count(*)::int FROM service_requests WHERE request_type='WATER' AND status='COMPLETED'),'bill_open',(SELECT count(*)::int FROM service_requests WHERE request_type='BILL' AND status='OPEN'));",
      ],
      { encoding: 'utf8' },
    ).trim();
    dbProof = JSON.parse(rawProof);
    console.log(`[verify:m2d:ramanam] DB proof: ${rawProof}`);
    const t1Proof = dbProof.tables?.find((table) => table.table === 'T1');
    const t2Proof = dbProof.tables?.find((table) => table.table === 'T2');
    if (
      dbProof.orders !== 4 ||
      dbProof.tasks_ready_served !== 5 ||
      dbProof.ready_unserved !== 0 ||
      dbProof.bill_items !== 5 ||
      dbProof.bills !== 2 ||
      dbProof.water_completed !== 1 ||
      dbProof.bill_open !== 2 ||
      dbProof.tables?.length !== 2 ||
      t1Proof?.sessionStatus !== 'CLOSING' ||
      t1Proof?.billStatus !== 'DRAFT' ||
      t1Proof?.subtotalMinor !== '71000' ||
      t1Proof?.cgstMinor !== '1775' ||
      t1Proof?.sgstMinor !== '1775' ||
      t1Proof?.totalMinor !== '74550' ||
      t1Proof?.acceptedOrders !== 3 ||
      t1Proof?.servedTasks !== 4 ||
      t1Proof?.billItems !== 4 ||
      t2Proof?.sessionStatus !== 'CLOSING' ||
      t2Proof?.billStatus !== 'DRAFT' ||
      t2Proof?.subtotalMinor !== '17000' ||
      t2Proof?.cgstMinor !== '425' ||
      t2Proof?.sgstMinor !== '425' ||
      t2Proof?.totalMinor !== '17850' ||
      t2Proof?.acceptedOrders !== 1 ||
      t2Proof?.servedTasks !== 1 ||
      t2Proof?.billItems !== 1
    ) {
      throw new Error(`Unexpected Ramanam M2D DB proof: ${rawProof}`);
    }
  } catch (err) {
    stageError = err;
    console.error(`[verify:m2d:ramanam] FAILED: ${err instanceof Error ? err.message : String(err)}`);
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
      `[verify:m2d:ramanam] Evidence: ${path.relative(ROOT, EVIDENCE_DIR)} | Final Status: ${finalStatus}`,
    );
    if (finalStatus !== 'PASS') process.exit(1);
  }
}

main();
