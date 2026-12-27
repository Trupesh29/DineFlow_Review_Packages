import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  assertDisposableDatabaseTarget,
  buildRunId,
  provisionOwnedDisposableDatabase,
  ResourceRegistry,
  toDbSuffix,
  waitForProcessExit,
} from '../../../../../../scripts/verification/harness-lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../../');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const EVIDENCE = path.resolve(ROOT, 'docs/milestones/M2E_INDEPENDENT_ACCEPTANCE/screenshots');
const RUN_ID = buildRunId();
const DB_NAME = `dineflow_verify_m2em_${toDbSuffix(RUN_ID)}`.slice(0, 55);
const DB_USER = process.env.DINEFLOW_TEST_DB_USER;
const DB_PASSWORD = process.env.DINEFLOW_TEST_DB_PASSWORD;
const PASSWORD = process.env.DEMO_STAFF_PASSWORD;
if (!DB_USER || !DB_PASSWORD || !PASSWORD) {
  throw new Error('Set DINEFLOW_TEST_DB_USER, DINEFLOW_TEST_DB_PASSWORD, and DEMO_STAFF_PASSWORD for the disposable probe database.');
}
const DB_URL = 'postgresql://' + encodeURIComponent(DB_USER) + ':' + encodeURIComponent(DB_PASSWORD) + '@127.0.0.1:5435/' + DB_NAME + '?schema=public';
const registry = new ResourceRegistry(RUN_ID);
const result = { runId: RUN_ID, database: DB_NAME, browser: 'NOT_RUN', cleanup: null, finalStatus: 'FAIL' };
const require = createRequire(new URL('../../../../../../package.json', import.meta.url));
const { chromium } = require('@playwright/test');

function run(command, env) {
  execSync(command, { cwd: ROOT, env: { ...process.env, ...env }, stdio: 'inherit' });
}

function start(label, args, cwd, env) {
  const logPath = path.join(HERE, `${label}-${RUN_ID}.log`);
  const child = spawn(process.execPath, args, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  child.stdout.on('data', (chunk) => writeFileSync(logPath, chunk, { flag: 'a' }));
  child.stderr.on('data', (chunk) => writeFileSync(logPath, chunk, { flag: 'a' }));
  child.on('error', (error) => { result.processError ??= `${label}: ${error.message}`; });
  registry.registerProcess(label, child);
  return child;
}

async function waitFor(url) {
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1500) });
      if (response.ok) return;
    } catch { /* retry within this bounded readiness window */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  mkdirSync(EVIDENCE, { recursive: true });
  assertDisposableDatabaseTarget(DB_URL, { expectedDbName: DB_NAME, expectedPort: '5435' });
  provisionOwnedDisposableDatabase({ registry, container: 'dineflow-postgres-test', user: 'dineflow_test', dbName: DB_NAME, runId: RUN_ID });
  const seedEnv = { DATABASE_URL: DB_URL, DEMO_SEED_ENABLED: 'true', DEMO_STAFF_PASSWORD: PASSWORD, DINEFLOW_DATASET: 'ramanam' };
  run('pnpm --filter @dineflow/api prisma:migrate:deploy', seedEnv);
  run('pnpm --filter @dineflow/api prisma:seed', seedEnv);

  const appEnv = {
    ...seedEnv,
    HOST: '127.0.0.1', PORT: '3000',
    CORS_ORIGINS: 'http://127.0.0.1:5175',
    CORS_ALLOWED_ORIGINS: 'http://127.0.0.1:5175',
    APP_BASE_URL: 'http://127.0.0.1:5175',
  };
  start('manager-api', [path.join(ROOT, 'apps/api/dist/main.js')], ROOT, appEnv);
  start('manager-vite', [path.join(ROOT, 'apps/operations/node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', '5175', '--strictPort'], path.join(ROOT, 'apps/operations'), appEnv);
  await Promise.all([waitFor('http://127.0.0.1:3000/api/v1/health/ready'), waitFor('http://127.0.0.1:5175')]);

  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto('http://127.0.0.1:5175/ops/login');
    await page.getByLabel('Email').fill('manager@ramanam.demo');
    await page.locator('#staff-password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByText('Restaurant configuration (M2A) requires the admin:manage permission (Owner role).').waitFor({ timeout: 10000 });
    await page.screenshot({ path: path.join(EVIDENCE, `manager-default-${RUN_ID}.png`), fullPage: false });
    const bodyText = await page.locator('body').innerText();
    const billingVisible = /Billing/i.test(bodyText);
    if (!billingVisible) throw new Error('Manager with billing permission did not receive a Billing navigation option');
    result.browser = 'PASS';
    result.observed = {
      managerLoggedIn: /Ananya Patel|MANAGER|Manager/i.test(bodyText),
      unauthorizedDefaultTabMessage: true,
      billingNavigationVisible: billingVisible,
      screenshot: `docs/milestones/M2E_INDEPENDENT_ACCEPTANCE/screenshots/manager-default-${RUN_ID}.png`,
      bodyText: bodyText.slice(0, 1800),
    };
    result.finalStatus = 'PASS';
  } finally {
    await browser.close();
  }
}

try {
  await main();
} catch (error) {
  result.error = error instanceof Error ? error.message : String(error);
} finally {
  result.cleanup = await registry.cleanupAll();
  if (!result.cleanup.ok || result.browser !== 'PASS') result.finalStatus = 'FAIL';
  result.finishedAt = new Date().toISOString();
  writeFileSync(path.join(HERE, `manager-workspace-${RUN_ID}.json`), `${JSON.stringify(result, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify(result));
}

if (result.finalStatus !== 'PASS') process.exitCode = 1;
