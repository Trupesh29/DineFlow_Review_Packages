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
const DB_NAME = `dineflow_verify_m2er_${toDbSuffix(RUN_ID)}`.slice(0, 48);
const CONTAINER_NAME = `dineflow-m2e-ram-nginx-${toDbSuffix(RUN_ID)}`.slice(0, 48);
const DB_URL = `postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/${DB_NAME}?schema=public`;
const EVIDENCE_DIR = path.join(ROOT, 'docs', 'evidence', 'verification-runs', 'M2E_RAMANAM', RUN_ID);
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
    registry.registerProcess('m2e-ramanam-api', apiProc);

    const nginxProc = spawn(
      'docker',
      [
        'run',
        '--rm',
        '--name',
        CONTAINER_NAME,
        '-p',
        '8080:80',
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
        const r = await fetch('http://127.0.0.1:8080/api/v1/health/ready');
        const ops = await fetch('http://127.0.0.1:8080/ops/');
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
      throw new Error('Timed out waiting for http://127.0.0.1:8080/api/v1/health/ready and /ops/');
    }

    runCmd(
      `pnpm exec playwright test tests/e2e/m2e-billing-settlement.spec.ts --workers=1 --output="${path.join(EVIDENCE_DIR, 'playwright-artifacts')}"`,
      {
        BASE_URL: 'http://127.0.0.1:8080',
        M2E_SHOT_DIR: SCREENSHOT_DIR,
        DEMO_STAFF_PASSWORD: DEMO_PASS,
        VERIFY_DB_NAME: DB_NAME,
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
        `SELECT json_build_object(
          'settled_bills', (SELECT count(*)::int FROM bills WHERE status='SETTLED'),
          'current_revisions', (SELECT count(*)::int FROM bill_revisions WHERE status='CURRENT'),
          'effective_payments', (SELECT count(*)::int FROM payments WHERE status='EFFECTIVE'),
          'receipts', (SELECT count(*)::int FROM receipts WHERE status='EFFECTIVE'),
          'closed_sessions', (SELECT count(*)::int FROM dining_sessions WHERE status='CLOSED'),
          'occupied_tables', (SELECT count(*)::int FROM restaurant_tables WHERE operational_status='OCCUPIED'),
          't1_t2_collected_minor', (
            SELECT coalesce(sum(p.amount_minor), 0)::text
            FROM payments p
            JOIN bills b ON b.id = p.bill_id
            JOIN dining_sessions ds ON ds.id = b.session_id
            JOIN restaurant_tables rt ON rt.id = ds.table_id
            WHERE p.status = 'EFFECTIVE' AND rt.table_number IN ('T1', 'T2')
          ),
          't1', (
            SELECT json_build_object(
              'billStatus', b.status,
              'sessionStatus', ds.status,
              'tableStatus', rt.operational_status,
              'subtotalMinor', b.subtotal_minor::text,
              'cgstMinor', b.cgst_minor::text,
              'sgstMinor', b.sgst_minor::text,
              'totalMinor', b.total_minor::text,
              'paymentAmountMinor', p.amount_minor::text,
              'cashTenderMinor', p.cash_tender_minor::text,
              'changeMinor', p.change_minor::text,
              'method', p.method,
              'billReqStatus', (SELECT sr.status FROM service_requests sr WHERE sr.session_id = ds.id AND sr.request_type='BILL' LIMIT 1)
            )
            FROM bills b
            JOIN dining_sessions ds ON ds.id = b.session_id
            JOIN restaurant_tables rt ON rt.id = ds.table_id
            JOIN payments p ON p.bill_id = b.id AND p.status = 'EFFECTIVE'
            WHERE rt.table_number = 'T1'
            LIMIT 1
          ),
          't2', (
            SELECT json_build_object(
              'billStatus', b.status,
              'sessionStatus', ds.status,
              'tableStatus', rt.operational_status,
              'subtotalMinor', b.subtotal_minor::text,
              'cgstMinor', b.cgst_minor::text,
              'sgstMinor', b.sgst_minor::text,
              'totalMinor', b.total_minor::text,
              'paymentAmountMinor', p.amount_minor::text,
              'method', p.method
            )
            FROM bills b
            JOIN dining_sessions ds ON ds.id = b.session_id
            JOIN restaurant_tables rt ON rt.id = ds.table_id
            JOIN payments p ON p.bill_id = b.id AND p.status = 'EFFECTIVE'
            WHERE rt.table_number = 'T2'
            LIMIT 1
          )
        );`,
      ],
      { encoding: 'utf8' },
    ).trim();

    dbProof = JSON.parse(rawProof);
    console.log(`[verify:m2e:ramanam] DB proof: ${rawProof}`);

    if (
      dbProof.settled_bills !== 3 ||
      dbProof.current_revisions !== 3 ||
      dbProof.effective_payments !== 3 ||
      dbProof.receipts !== 3 ||
      dbProof.closed_sessions !== 0 ||
      dbProof.occupied_tables !== 3 ||
      dbProof.t1_t2_collected_minor !== '92400' ||
      dbProof.t1?.billStatus !== 'SETTLED' ||
      dbProof.t1?.sessionStatus !== 'CLOSING' ||
      dbProof.t1?.tableStatus !== 'OCCUPIED' ||
      dbProof.t1?.subtotalMinor !== '71000' ||
      dbProof.t1?.cgstMinor !== '1775' ||
      dbProof.t1?.sgstMinor !== '1775' ||
      dbProof.t1?.totalMinor !== '74550' ||
      dbProof.t1?.paymentAmountMinor !== '74550' ||
      dbProof.t1?.cashTenderMinor !== '80000' ||
      dbProof.t1?.changeMinor !== '5450' ||
      dbProof.t1?.method !== 'CASH' ||
      dbProof.t1?.billReqStatus !== 'COMPLETED' ||
      dbProof.t2?.billStatus !== 'SETTLED' ||
      dbProof.t2?.subtotalMinor !== '17000' ||
      dbProof.t2?.cgstMinor !== '425' ||
      dbProof.t2?.sgstMinor !== '425' ||
      dbProof.t2?.totalMinor !== '17850' ||
      dbProof.t2?.paymentAmountMinor !== '17850' ||
      dbProof.t2?.method !== 'UPI_EXTERNAL'
    ) {
      throw new Error(`Unexpected Ramanam M2E DB proof: ${rawProof}`);
    }
  } catch (err) {
    stageError = err;
    console.error(`[verify:m2e:ramanam] FAILED: ${err instanceof Error ? err.message : String(err)}`);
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
      `[verify:m2e:ramanam] Evidence: ${path.relative(ROOT, EVIDENCE_DIR)} | Final Status: ${finalStatus}`,
    );
    if (finalStatus !== 'PASS') process.exit(1);
  }
}

main();
