import { spawn, execSync } from 'node:child_process';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import {
  buildRunId,
  evaluateOverallStatus,
  provisionOwnedDisposableDatabase,
  ResourceRegistry,
  toDbSuffix,
  waitForProcessExit,
} from './harness-lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const mode = process.argv.includes('--before') ? 'before' : 'after';
const widths = mode === 'before' ? [779] : [320, 390, 768, 779, 1024, 1440, 1920];
const runId = buildRunId();
const dbName = `dineflow_verify_r03_ui_${toDbSuffix(runId).slice(0, 24)}`;
const databaseUrl = `postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/${dbName}?schema=public`;
const evidenceDir = path.join(ROOT, 'docs/milestones/R03_INTEGRATED_REVIEW/evidence', `owner-responsive-${mode}-${runId}`);
const screenshotDir = path.join(evidenceDir, 'screenshots');
const registry = new ResourceRegistry(runId);
const children = [];
const results = [];
let browser;
let failure = null;
let shuttingDown = false;

function writeLog(name, chunk) {
  appendFileSync(path.join(evidenceDir, `${name}.log`), chunk);
}

function start(label, args, cwd, env) {
  const child = spawn(process.execPath, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  child.stdout.on('data', (chunk) => writeLog(`${label}-stdout`, chunk));
  child.stderr.on('data', (chunk) => writeLog(`${label}-stderr`, chunk));
  child.once('error', (error) => { failure ??= new Error(`${label} could not start: ${error.message}`); });
  child.once('exit', (code, signal) => {
    if (!shuttingDown && code !== 0 && failure === null) failure = new Error(`${label} exited unexpectedly (${signal ?? code ?? 'unknown'}).`);
  });
  children.push(child);
  registry.registerProcess(label, child);
  return child;
}

async function waitFor(url, label) {
  const deadline = Date.now() + 45_000;
  let lastError = 'no response';
  while (Date.now() < deadline) {
    if (failure) throw failure;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1500) });
      if (response.ok) return;
      lastError = `HTTP ${response.status}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`${label} did not become ready: ${lastError}`);
}

function run(command, env) {
  execSync(command, { cwd: ROOT, env, stdio: 'pipe' });
}

async function main() {
  mkdirSync(screenshotDir, { recursive: true });
  const env = { ...process.env, NODE_ENV: 'development', DATABASE_URL: databaseUrl, DEMO_SEED_ENABLED: 'true', DEMO_STAFF_PASSWORD: 'DineFlowDemo!2026', DINEFLOW_DATASET: 'ramanam', HOST: '127.0.0.1', PORT: '3000', TRUST_PROXY: 'false' };
  delete env.TEST_DATABASE_URL;
  provisionOwnedDisposableDatabase({ registry, container: 'dineflow-postgres-test', user: 'dineflow_test', dbName, runId });
  run('pnpm --filter @dineflow/api prisma:migrate:deploy', env);
  run('pnpm --filter @dineflow/api prisma:seed', env);

  start('api', [path.join(ROOT, 'apps/api/dist/main.js')], ROOT, env);
  start('ops-preview', [path.join(ROOT, 'apps/operations/node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', '5174', '--strictPort'], path.join(ROOT, 'apps/operations'), env);
  await Promise.all([
    waitFor('http://127.0.0.1:3000/api/v1/health/ready', 'API'),
    waitFor('http://127.0.0.1:5174/ops/login', 'Operations preview'),
  ]);

  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 779, height: 858 }, hasTouch: true });
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto('http://127.0.0.1:5174/ops/login');
  await page.getByLabel('Email').fill('owner@ramanam.demo');
  await page.locator('#staff-password').fill('DineFlowDemo!2026');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('heading', { name: 'Restaurant overview' }).waitFor();
  await page.getByRole('button', { name: 'Menu catalog' }).click();
  await page.getByRole('table').waitFor();

  for (const width of widths) {
    await page.setViewportSize({ width, height: 858 });
    await page.waitForTimeout(120);
    const metrics = await page.evaluate(() => {
      const table = document.querySelector('table');
      const wrapper = table?.parentElement;
      const availability = [...(table?.querySelectorAll('th') ?? [])].find((cell) => cell.textContent?.trim() === 'Availability');
      const signOut = [...document.querySelectorAll('button')].find((button) => button.textContent?.includes('Sign out'));
      return {
        viewportWidth: innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.scrollWidth,
        signOutRight: signOut?.getBoundingClientRect().right ?? null,
        mobileNavItems: (() => {
          const nav = document.querySelector('nav[aria-label="Mobile workspace navigation"]');
          if (!nav || nav.getBoundingClientRect().width === 0) return [];
          return [...nav.querySelectorAll('button, span')].map((item) => {
            const rect = item.getBoundingClientRect();
            return { left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width), height: Math.round(rect.height) };
          });
        })(),
        wrapperWidth: wrapper?.clientWidth ?? null,
        wrapperScrollWidth: wrapper?.scrollWidth ?? null,
        availabilityInitiallyVisible: availability ? availability.getBoundingClientRect().right <= (wrapper?.getBoundingClientRect().right ?? 0) + 1 : false,
        overflowElements: [...document.querySelectorAll('body *')]
          .map((element) => ({ name: element.tagName.toLowerCase(), className: typeof element.className === 'string' ? element.className : '', right: Math.round(element.getBoundingClientRect().right) }))
          .filter((element) => element.right > innerWidth + 1)
          .sort((left, right) => right.right - left.right)
          .slice(0, 6),
      };
    });
    const reachable = await page.evaluate(() => {
      const table = document.querySelector('table');
      const wrapper = table?.parentElement;
      const availability = [...(table?.querySelectorAll('th') ?? [])].find((cell) => cell.textContent?.trim() === 'Availability');
      if (!wrapper || !availability) return false;
      wrapper.scrollLeft = wrapper.scrollWidth;
      return availability.getBoundingClientRect().right <= wrapper.getBoundingClientRect().right + 1;
    });
    await page.evaluate(() => { const wrapper = document.querySelector('table')?.parentElement; if (wrapper) wrapper.scrollLeft = 0; });
    const result = {
      ...metrics,
      availabilityReachableByTableScroll: reachable,
      pageHasNoHorizontalOverflow: metrics.documentWidth <= width && metrics.bodyWidth <= width,
      signOutFitsViewport: metrics.signOutRight !== null && metrics.signOutRight <= width + 1,
      mobileNavTargetsMeet44px: metrics.mobileNavItems.length === 0 || metrics.mobileNavItems.every((item) => item.width >= 44 && item.height >= 44),
      mobileNavItemsDoNotOverlap: metrics.mobileNavItems.every((item, index, all) => index === 0 || item.left >= all[index - 1].right),
      pageErrors: [...pageErrors],
    };
    if (mode === 'after' && (!result.pageHasNoHorizontalOverflow || !result.signOutFitsViewport || !result.availabilityReachableByTableScroll || !result.mobileNavTargetsMeet44px || !result.mobileNavItemsDoNotOverlap || result.pageErrors.length)) {
      failure ??= new Error(`Responsive acceptance failed at ${width}px.`);
    }
    results.push(result);
    await page.screenshot({ path: path.join(screenshotDir, `owner-menu-${width}.png`), fullPage: false });
  }

  if (mode === 'after') {
    await page.setViewportSize({ width: 779, height: 858 });
    await page.getByLabel('Search menu').focus();
    await page.keyboard.press('Tab');
    const focusedRole = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.tagName);
    const filter = page.getByRole('button', { name: 'Available', exact: true }).first();
    await filter.focus();
    await page.keyboard.press('Enter');
    await page.getByRole('row', { name: /Rasam Soups Main Kitchen/ }).waitFor();
    await page.getByRole('button', { name: 'All', exact: true }).focus();
    await page.keyboard.press('Enter');
    const allRows = await page.getByRole('row').count();
    await filter.tap();
    await page.getByRole('row', { name: /Rasam Soups Main Kitchen/ }).waitFor();
    const availableRows = await page.getByRole('row').count();
    if (availableRows >= allRows) throw new Error('Touch activation did not filter the menu rows.');
    results.push({ keyboardSearchTabStop: focusedRole, availableFilterKeyboardActivates: true, touchAvailableFilterActivates: true, allRows, availableRows });
  }

  await browser.close();
  browser = undefined;
}

try {
  await main();
} catch (error) {
  failure = error instanceof Error ? error : new Error(String(error));
} finally {
  shuttingDown = true;
  if (browser) await browser.close().catch(() => undefined);
  for (const child of [...children].reverse()) await waitForProcessExit(child);
  const cleanup = await registry.cleanupAll();
  const finalStatus = evaluateOverallStatus({ stageError: failure, cleanupResult: cleanup });
  writeFileSync(path.join(evidenceDir, 'results.json'), `${JSON.stringify({ runId, mode, dataset: 'ramanam', database: dbName, results, failure: failure?.message ?? null, cleanup, finalStatus }, null, 2)}\n`, 'utf8');
  console.log(`[R03 responsive] ${finalStatus}; mode=${mode}; run=${runId}; db=${dbName}; evidence=${path.relative(ROOT, evidenceDir)}`);
  process.exitCode = finalStatus === 'PASS' ? 0 : 1;
}
