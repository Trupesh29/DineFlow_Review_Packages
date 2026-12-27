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
const DB_NAME = `dineflow_verify_m2fr_${toDbSuffix(RUN_ID)}`.slice(0, 48);
const CONTAINER_NAME = `dineflow-m2f-ram-nginx-${toDbSuffix(RUN_ID)}`.slice(0, 48);
const DB_URL = `postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/${DB_NAME}?schema=public`;
const EVIDENCE_DIR = path.join(ROOT, 'docs', 'evidence', 'verification-runs', 'M2F_RAMANAM', RUN_ID);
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
    registry.registerProcess('m2f-ramanam-api', apiProc);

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
      `pnpm exec playwright test tests/e2e/m2f-exceptions-recovery-closure.spec.ts --workers=1 --output="${path.join(EVIDENCE_DIR, 'playwright-artifacts')}"`,
      {
        BASE_URL: 'http://127.0.0.1:8080',
        M2F_SHOT_DIR: SCREENSHOT_DIR,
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
          'settled_closed_sessions', (SELECT count(*)::int FROM dining_sessions WHERE status='CLOSED' AND closure_outcome='SETTLED'),
          'no_charge_closed_sessions', (SELECT count(*)::int FROM dining_sessions WHERE status='CLOSED' AND closure_outcome='NO_CHARGE'),
          'unpaid_closed_sessions', (SELECT count(*)::int FROM dining_sessions WHERE status='CLOSED' AND closure_outcome='UNPAID_EXCEPTION'),
          'pre_prep_cancellations', (SELECT count(*)::int FROM bill_adjustments WHERE adjustment_type='PRE_PREP_CANCEL'),
          'post_prep_waivers', (SELECT count(*)::int FROM bill_adjustments WHERE adjustment_type='POST_PREP_WAIVER'),
          'current_revisions', (SELECT count(*)::int FROM bill_revisions WHERE status='CURRENT'),
          'reversed_receipts', (SELECT count(*)::int FROM receipts WHERE status='REVERSED'),
          'effective_receipts', (SELECT count(*)::int FROM receipts WHERE status='EFFECTIVE'),
          'failed_payments', (SELECT count(*)::int FROM payments WHERE status='FAILED'),
          'reversed_payments', (SELECT count(*)::int FROM payments WHERE status='REVERSED'),
          'effective_payments', (SELECT count(*)::int FROM payments WHERE status='EFFECTIVE'),
          'resolved_exceptions', (SELECT count(*)::int FROM exception_records WHERE status='RESOLVED'),
          't1_final_total_minor', (
            SELECT b.total_minor::text
            FROM bills b
            JOIN dining_sessions ds ON ds.id = b.session_id
            JOIN restaurant_tables rt ON rt.id = ds.table_id
            WHERE rt.table_number = 'T1'
            ORDER BY ds.closed_at DESC
            LIMIT 1
          ),
          't2_final_total_minor', (
            SELECT b.total_minor::text
            FROM bills b
            JOIN dining_sessions ds ON ds.id = b.session_id
            JOIN restaurant_tables rt ON rt.id = ds.table_id
            WHERE rt.table_number = 'T2'
            ORDER BY ds.closed_at DESC
            LIMIT 1
          ),
          't3_final_total_minor', (
            SELECT b.total_minor::text
            FROM bills b
            JOIN dining_sessions ds ON ds.id = b.session_id
            JOIN restaurant_tables rt ON rt.id = ds.table_id
            WHERE rt.table_number = 'T3'
            ORDER BY ds.closed_at DESC
            LIMIT 1
          ),
          't6_final_total_minor', (
            SELECT b.total_minor::text
            FROM bills b
            JOIN dining_sessions ds ON ds.id = b.session_id
            JOIN restaurant_tables rt ON rt.id = ds.table_id
            WHERE rt.table_number = 'T6' AND ds.status = 'CLOSED'
            ORDER BY ds.closed_at DESC
            LIMIT 1
          )
        );`,
      ],
      { encoding: 'utf8' },
    ).trim();

    dbProof = JSON.parse(rawProof);
    console.log(`[verify:m2f:ramanam] DB proof: ${rawProof}`);

    if (
      dbProof.settled_closed_sessions !== 2 ||
      dbProof.no_charge_closed_sessions !== 3 ||
      dbProof.unpaid_closed_sessions !== 1 ||
      dbProof.pre_prep_cancellations !== 2 ||
      dbProof.post_prep_waivers !== 1 ||
      dbProof.current_revisions !== 3 ||
      dbProof.reversed_receipts !== 1 ||
      dbProof.effective_receipts !== 3 ||
      dbProof.failed_payments !== 1 ||
      dbProof.reversed_payments !== 1 ||
      dbProof.effective_payments !== 3 ||
      dbProof.resolved_exceptions < 4 ||
      dbProof.t1_final_total_minor !== '8400' ||
      dbProof.t2_final_total_minor !== '0' ||
      dbProof.t3_final_total_minor !== '13650' ||
      dbProof.t6_final_total_minor !== '8400'
    ) {
      throw new Error(`Unexpected Ramanam M2F DB proof: ${rawProof}`);
    }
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
