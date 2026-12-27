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
const DB_NAME = `dineflow_verify_m2cr_${toDbSuffix(RUN_ID)}`.slice(0, 48);
const CONTAINER_NAME = `dineflow-m2c-ram-nginx-${toDbSuffix(RUN_ID)}`.slice(0, 48);
const DB_URL = `postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/${DB_NAME}?schema=public`;
const EVIDENCE_DIR = path.join(ROOT, 'docs', 'evidence', 'verification-runs', 'M2C_RAMANAM', RUN_ID);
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

    // Pre-scenario Ramanam identity & baseline counts assertion (§18)
    const preCheckRaw = execFileSync(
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
        "SELECT json_build_object('slug',(SELECT slug FROM restaurants LIMIT 1),'name',(SELECT name FROM restaurants LIMIT 1),'categories',(SELECT count(*)::int FROM menu_categories),'items',(SELECT count(*)::int FROM menu_items),'fixed',(SELECT count(*)::int FROM menu_items WHERE pricing_status='FIXED'),'price_required',(SELECT count(*)::int FROM menu_items WHERE pricing_status='PRICE_REQUIRED'),'mod_groups',(SELECT count(*)::int FROM modifier_groups),'mod_opts',(SELECT count(*)::int FROM modifier_options),'images',(SELECT count(*)::int FROM menu_items WHERE image_key IS NOT NULL),'stations',(SELECT count(*)::int FROM kitchen_stations),'tables',(SELECT count(*)::int FROM restaurant_tables),'areas',(SELECT count(*)::int FROM dining_areas),'masala_dosa',(SELECT base_price_minor::text FROM menu_items WHERE name='Masala Dosa'),'lime_soda',(SELECT base_price_minor::text FROM menu_items WHERE name='Fresh Lime Soda (Ginger/Sweet/Salty)'),'filter_coffee',(SELECT base_price_minor::text FROM menu_items WHERE name='South Indian Filter Coffee'));",
      ],
      { encoding: 'utf8' },
    ).trim();
    const preCheck = JSON.parse(preCheckRaw);
    if (
      preCheck.slug !== 'ramanam' ||
      preCheck.name !== 'Ramanam' ||
      preCheck.categories !== 16 ||
      preCheck.items !== 106 ||
      preCheck.fixed !== 104 ||
      preCheck.price_required !== 2 ||
      preCheck.mod_groups !== 9 ||
      preCheck.mod_opts !== 25 ||
      preCheck.images !== 20 ||
      preCheck.stations !== 4 ||
      preCheck.tables !== 8 ||
      preCheck.areas !== 2 ||
      preCheck.masala_dosa !== '17000' ||
      preCheck.lime_soda !== '8000' ||
      preCheck.filter_coffee !== '8000'
    ) {
      throw new Error(`Pre-scenario Ramanam identity/baseline check failed: ${preCheckRaw}`);
    }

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
    registry.registerProcess('m2c-ramanam-api', apiProc);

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
    registry.registerProcess('m2c-ramanam-nginx', nginxProc);

    let ready = false;
    for (let i = 0; i < 120; i++) {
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
      `pnpm exec playwright test tests/e2e/m2c-ramanam-acceptance.spec.ts --workers=1 --output="${path.join(EVIDENCE_DIR, 'playwright-artifacts')}"`,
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
        "SELECT json_build_object('orders',(SELECT count(*)::int FROM orders WHERE decision_status='ACCEPTED'),'tasks_queued',(SELECT count(*)::int FROM kitchen_tasks WHERE status='QUEUED'),'bill_items',(SELECT count(*)::int FROM bill_items),'bills',(SELECT count(*)::int FROM bills),'subtotal_minor',(SELECT subtotal_minor::text FROM bills LIMIT 1),'cgst_minor',(SELECT cgst_minor::text FROM bills LIMIT 1),'sgst_minor',(SELECT sgst_minor::text FROM bills LIMIT 1),'total_minor',(SELECT total_minor::text FROM bills LIMIT 1));",
      ],
      { encoding: 'utf8' },
    ).trim();

    dbProof = JSON.parse(rawProof);
    if (
      dbProof.orders !== 3 ||
      dbProof.tasks_queued !== 4 ||
      dbProof.bill_items !== 4 ||
      dbProof.bills !== 1 ||
      dbProof.subtotal_minor !== '71000' ||
      dbProof.cgst_minor !== '1775' ||
      dbProof.sgst_minor !== '1775' ||
      dbProof.total_minor !== '74550'
    ) {
      throw new Error(`Unexpected Ramanam M2C consolidated DB totals: ${rawProof}`);
    }
    console.log('[verify:m2c:ramanam] DB proof:', rawProof);
  } catch (err) {
    stageError = err;
    console.error('[verify:m2c:ramanam] FAILED:', err instanceof Error ? err.message : String(err));
  } finally {
    const cleanupResult = await registry.cleanupAll();
    const finalStatus = evaluateOverallStatus({ stageError, cleanupResult });
    writeFileSync(
      path.join(EVIDENCE_DIR, 'manifest.json'),
      JSON.stringify(
        {
          runId: RUN_ID,
          dataset: 'ramanam',
          restaurantSlug: 'ramanam',
          database: DB_NAME,
          dbProof,
          cleanup: cleanupResult,
          finalStatus,
        },
        null,
        2,
      ) + '\n',
      'utf8',
    );
    console.log(`[verify:m2c:ramanam] Evidence: ${path.relative(ROOT, EVIDENCE_DIR)} | Final Status: ${finalStatus}`);
    if (finalStatus !== 'PASS') process.exit(1);
  }
}

void main();
