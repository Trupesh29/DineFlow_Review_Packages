import { execSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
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
const RUN_EVIDENCE_DIR = path.join(ROOT, 'docs', 'evidence', 'verification-runs', 'RAMANAM', RUN_ID);
const SCREENSHOT_DIR = path.join(RUN_EVIDENCE_DIR, 'screenshots');
mkdirSync(SCREENSHOT_DIR, { recursive: true });

const DB_NAME = `dineflow_verify_ram_${toDbSuffix(RUN_ID)}`.slice(0, 58);
const TEST_DB_BASE = 'postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435';
const DB_URL = `${TEST_DB_BASE}/${DB_NAME}?schema=public`;
const DEMO_PASS = process.env.DEMO_STAFF_PASSWORD || 'DineFlowDemo!2026';

const logLines = [];
function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  console.log(line);
  logLines.push(line);
}

function run(cmd, env = {}) {
  return execSync(cmd, {
    cwd: ROOT,
    env: { ...process.env, ...env },
    stdio: 'pipe',
    encoding: 'utf8',
  });
}

async function waitForUrl(url, timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { headers: { connection: 'close' }, signal: AbortSignal.timeout(3000) });
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

const spawnedPids = [];
function startProc(cmd, args, env = {}) {
  const isWin = process.platform === 'win32';
  const child = spawn(cmd, args, {
    cwd: ROOT,
    env: { ...process.env, ...env },
    shell: isWin,
    stdio: 'pipe',
  });
  if (child.pid) spawnedPids.push(child.pid);
  return child;
}

function killSpawnedTree(pid) {
  try {
    if (process.platform === 'win32') {
      execSync(`taskkill /F /T /PID ${pid}`, { stdio: 'ignore' });
    } else {
      process.kill(-pid, 'SIGKILL');
    }
  } catch {}
}

async function main() {
  const registry = new ResourceRegistry(RUN_ID);
  assertDisposableDatabaseTarget(DB_URL, { expectedDbName: DB_NAME, expectedPort: '5435' });

  const manifest = {
    runId: RUN_ID,
    startedAt: new Date().toISOString(),
    database: DB_NAME,
    evidenceDir: path.relative(ROOT, RUN_EVIDENCE_DIR).replaceAll('\\', '/'),
    counts: null,
    browserPassed: false,
    cleanup: null,
    finalStatus: 'FAIL',
  };

  let stageError = null;

  try {
    provisionOwnedDisposableDatabase({
      registry,
      container: 'dineflow-postgres-test',
      user: 'dineflow_test',
      dbName: DB_NAME,
      runId: RUN_ID,
    });

    const seedEnv = {
      DATABASE_URL: DB_URL,
      DEMO_SEED_ENABLED: 'true',
      DEMO_STAFF_PASSWORD: DEMO_PASS,
      DINEFLOW_DATASET: 'ramanam',
    };
    run('pnpm --filter @dineflow/api prisma:migrate:deploy', seedEnv);
    const s1 = run('pnpm --filter @dineflow/api prisma:seed', seedEnv);
    const s2 = run('pnpm --filter @dineflow/api prisma:seed', seedEnv);
    log(`Seed 1: ${s1.trim()}`);
    log(`Seed 2 (idempotent): ${s2.trim()}`);

    const countsJson = run(
      `docker exec dineflow-postgres-test psql -U dineflow_test -d ${DB_NAME} -t -A -c "SELECT json_build_object('restaurants',(SELECT count(*)::int FROM restaurants WHERE slug='ramanam' AND name='Ramanam' AND tagline='Authentic South Indian'),'stations',(SELECT count(*)::int FROM kitchen_stations),'areas',(SELECT count(*)::int FROM dining_areas),'tables',(SELECT count(*)::int FROM restaurant_tables),'staff',(SELECT count(*)::int FROM users),'kitchen_assignments',(SELECT count(*)::int FROM kitchen_staff_assignments),'categories',(SELECT count(*)::int FROM menu_categories),'items',(SELECT count(*)::int FROM menu_items),'fixed_available',(SELECT count(*)::int FROM menu_items WHERE pricing_status='FIXED' AND available=true),'price_required',(SELECT count(*)::int FROM menu_items WHERE pricing_status='PRICE_REQUIRED' AND available=false),'modifier_groups',(SELECT count(*)::int FROM modifier_groups),'modifier_options',(SELECT count(*)::int FROM modifier_options),'images',(SELECT count(*)::int FROM menu_items WHERE image_key IS NOT NULL));"`,
    ).trim();
    log(`DB Counts: ${countsJson}`);
    const c = JSON.parse(countsJson);
    manifest.counts = c;
    if (
      c.restaurants !== 1 ||
      c.stations !== 4 ||
      c.areas !== 2 ||
      c.tables !== 8 ||
      c.staff !== 5 ||
      c.kitchen_assignments !== 4 ||
      c.categories !== 16 ||
      c.items !== 106 ||
      c.fixed_available !== 104 ||
      c.price_required !== 2 ||
      c.modifier_groups !== 9 ||
      c.modifier_options !== 25 ||
      c.images !== 20
    ) {
      throw new Error(`Unexpected Ramanam DB counts: ${countsJson}`);
    }

    const t1Qr = run(
      `docker exec dineflow-postgres-test psql -U dineflow_test -d ${DB_NAME} -t -A -c "SELECT qr_identifier FROM restaurant_tables WHERE table_number = 'T1' LIMIT 1;"`,
    ).trim();
    const t2Qr = run(
      `docker exec dineflow-postgres-test psql -U dineflow_test -d ${DB_NAME} -t -A -c "SELECT qr_identifier FROM restaurant_tables WHERE table_number = 'T2' LIMIT 1;"`,
    ).trim();

    startProc('node', ['apps/api/dist/main.js'], {
      HOST: '127.0.0.1',
      PORT: '3000',
      DATABASE_URL: DB_URL,
      CORS_ALLOWED_ORIGINS: 'http://127.0.0.1:5174,http://127.0.0.1:5175',
      APP_BASE_URL: 'http://127.0.0.1:5174',
    });
    startProc('pnpm', ['--filter', '@dineflow/guest', 'exec', 'vite', '--host', '127.0.0.1', '--port', '5174']);
    startProc('pnpm', ['--filter', '@dineflow/operations', 'exec', 'vite', '--host', '127.0.0.1', '--port', '5175']);

    await waitForUrl('http://127.0.0.1:3000/api/v1/health/ready');
    await waitForUrl('http://127.0.0.1:5174');
    await waitForUrl('http://127.0.0.1:5175');

    const browser = await chromium.launch();
    try {
      // 1. Waiter workspace: activate T1, verify Ramanam identity + persistence
      const waiterCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const waiterPage = await waiterCtx.newPage();
      await waiterPage.goto('http://127.0.0.1:5175/ops/login');
      await waiterPage.getByLabel('Email').fill('waiter@ramanam.demo');
      await waiterPage.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
      await waiterPage.getByRole('button', { name: 'Sign in' }).click();
      await waiterPage.waitForSelector('text=Restaurant tables and active visits', { timeout: 10000 });
      await waiterPage.waitForSelector('text=RAMANAM', { timeout: 5000 });
      await waiterPage.getByRole('button', { name: /T1/ }).click();
      await waiterPage.getByLabel('Number of guests').fill('4');
      await waiterPage.getByRole('button', { name: 'Activate table' }).click();
      await waiterPage.waitForSelector('text=Table T1 activated', { timeout: 10000 });
      await waiterPage.reload();
      await waiterPage.waitForSelector('text=4 guests', { timeout: 10000 });
      await waiterPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'waiter-floor-1440.png'), fullPage: true });
      await waiterCtx.close();

      // 2. Kitchen & Cashier identity checks
      for (const [role, email, expectedText, shot] of [
        ['kitchen', 'kitchen@ramanam.demo', 'Beverages station', 'kitchen-workspace-1440.png'],
        ['cashier', 'cashier@ramanam.demo', 'Checkout command center', 'cashier-workspace-1440.png'],
      ]) {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const p = await ctx.newPage();
        await p.goto('http://127.0.0.1:5175/ops/login');
        await p.getByLabel('Email').fill(email);
        await p.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
        await p.getByRole('button', { name: 'Sign in' }).click();
        await p.waitForSelector(`text=${expectedText}`, { timeout: 10000 });
        await p.waitForSelector('text=RAMANAM', { timeout: 5000 });
        await p.screenshot({ path: path.join(SCREENSHOT_DIR, shot), fullPage: false });
        await ctx.close();
        log(`Verified ${role} workspace identity.`);
      }

      // 3. Guest QR route: inactive T2 browse + active T1 full menu (390px + 1440px, PDF order, category filter, MRP)
      const guestCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const guestPage = await guestCtx.newPage();

      await guestPage.goto(`http://127.0.0.1:5174/guest/table/${t2Qr}`);
      await guestPage.waitForSelector('text=This table is not open for ordering yet', { timeout: 10000 });

      await guestPage.goto(`http://127.0.0.1:5174/guest/table/${t1Qr}`);
      await guestPage.waitForSelector('h1:has-text("Ramanam")', { timeout: 10000 });
      await guestPage.waitForSelector('text=Authentic South Indian', { timeout: 5000 });
      await guestPage.waitForSelector('text=Your table is active. Explore our menu while our team assists you.', { timeout: 5000 });
      await guestPage.waitForSelector('text=Rasam', { timeout: 5000 });
      const overflow1440 = await guestPage.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      if (overflow1440) throw new Error('Horizontal overflow detected on guest menu at 1440px');
      await guestPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'guest-menu-1440.png'), fullPage: false });

      await guestPage.getByRole('button', { name: /^Dosa/ }).first().click();
      await guestPage.waitForSelector('text=Plain Dosa', { timeout: 5000 });
      await guestPage.waitForSelector('text=Majestic Karara Dosa - 4 Feet Long', { timeout: 5000 });
      await guestPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'guest-category-dosa-1440.png'), fullPage: false });

      await guestPage.getByRole('button', { name: /^Ayyoo Beverages/ }).first().click();
      await guestPage.waitForSelector('text=Aerated Soft Drinks', { timeout: 5000 });
      await guestPage.waitForSelector('text=Ask staff for price', { timeout: 5000 });
      await guestPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'guest-mrp-1440.png'), fullPage: false });

      await guestPage.setViewportSize({ width: 390, height: 844 });
      await guestPage.getByRole('button', { name: 'All', exact: true }).last().click();
      await guestPage.waitForSelector('text=Rasam', { timeout: 5000 });
      const overflow390 = await guestPage.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      if (overflow390) throw new Error('Horizontal overflow detected on guest menu at 390px');
      await guestPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'guest-menu-390.png'), fullPage: false });
      await guestCtx.close();

      // 4. Owner workspace: 106 items, 2 Price required, configure Bottled Water price & reload
      const ownerCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const ownerPage = await ownerCtx.newPage();
      await ownerPage.goto('http://127.0.0.1:5175/ops/login');
      await ownerPage.getByLabel('Email').fill('owner@ramanam.demo');
      await ownerPage.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
      await ownerPage.getByRole('button', { name: 'Sign in' }).click();
      await ownerPage.waitForSelector('text=Ramanam configuration', { timeout: 10000 });
      await ownerPage.getByRole('button', { name: /Menu catalog/i }).click();
      await ownerPage.waitForSelector('text=106', { timeout: 10000 });
      await ownerPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'owner-catalog-1440.png'), fullPage: false });

      await ownerPage.getByRole('button', { name: 'Price required', exact: true }).click();
      await ownerPage.waitForSelector('text=Bottled Water', { timeout: 5000 });
      await ownerPage.getByText('Bottled Water').first().click();
      await ownerPage.waitForSelector('text=Item editor · Bottled Water', { timeout: 5000 });
      await ownerPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'owner-price-required-1440.png'), fullPage: false });

      await ownerPage.getByLabel('Configure selling price (₹)').fill('20');
      await ownerPage.getByRole('button', { name: /Save price & enable/i }).click();
      await ownerPage.waitForSelector('text=Saved "Bottled Water"', { timeout: 10000 });
      await ownerPage.reload();
      await ownerPage.getByRole('button', { name: /Menu catalog/i }).click();
      await ownerPage.getByPlaceholder('Search menu...').fill('Bottled Water');
      await ownerPage.waitForSelector('text=₹20', { timeout: 10000 });
      await ownerCtx.close();

      manifest.browserPassed = true;
      log('ALL_BROWSER_CHECKS_PASSED');
    } finally {
      await browser.close();
    }
  } catch (err) {
    stageError = err;
    log(`VERIFICATION FAILED: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    for (const pid of spawnedPids) {
      killSpawnedTree(pid);
    }
    const cleanupResult = await registry.cleanupAll();
    manifest.cleanup = cleanupResult;
    manifest.finishedAt = new Date().toISOString();
    manifest.finalStatus = evaluateOverallStatus({ stageError, cleanupResult });

    writeFileSync(path.join(RUN_EVIDENCE_DIR, 'verify-ramanam.log'), logLines.join('\n') + '\n', 'utf8');
    writeFileSync(path.join(RUN_EVIDENCE_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
    log(`Run manifest & log written to ${manifest.evidenceDir} | Final Status: ${manifest.finalStatus}`);

    if (manifest.finalStatus !== 'PASS') {
      process.exit(1);
    }
  }
}

void main();
