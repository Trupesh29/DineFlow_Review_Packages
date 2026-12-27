import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createM2gEnvironment, DEFAULT_DEMO_PASS } from '../../../../scripts/verification/m2g/verify-m2g-env.mjs';

const ownDir = path.dirname(fileURLToPath(import.meta.url));
const source = JSON.parse(readFileSync(path.join(ownDir, 'source-provenance.json'), 'utf8'));
const observed = { checkedAt: new Date().toISOString(), sourceHead: source.head, checks: [], errors: [] };
let env;
let browser;
let stageError;
const record = (name, data) => observed.checks.push({ name, ...data });

try {
  env = await createM2gEnvironment({
    evidenceRootDir: path.join(ownDir, 'targeted-browser-runs'),
    dbPrefix: 'dineflow_verify_m2h_ui',
    containerPrefix: 'dineflow-m2h-ui',
    includeSecondaryKitchen: false,
  });
  observed.runId = env.runId;
  observed.database = env.dbName;
  browser = await chromium.launch({ headless: true });
  const diagnostics = [];
  const attach = page => {
    page.on('pageerror', error => diagnostics.push(`pageerror: ${error.message}`));
    page.on('console', message => {
      if (message.type() !== 'error') return;
      const value = message.text();
      if (/status of 401 \(Unauthorized\)/.test(value)) return;
      diagnostics.push('unexpected browser console error');
    });
    page.on('response', response => {
      if (response.status() >= 500) diagnostics.push(`HTTP ${response.status()} ${response.request().method()}`);
    });
  };

  const waiter = await browser.newPage({ viewport: { width: 320, height: 640 } });
  attach(waiter);
  await waiter.goto(`${env.baseUrl}/ops/login`);
  await waiter.getByLabel('Email').fill('waiter@ramanam.demo');
  await waiter.getByRole('textbox', { name: 'Password' }).fill(DEFAULT_DEMO_PASS);
  await waiter.getByRole('button', { name: 'Sign in' }).click();
  await waiter.waitForURL(/\/ops\/waiter$/);
  const waiterNav = waiter.getByRole('navigation', { name: 'Waiter workspace sections' });
  await waiterNav.waitFor({ state: 'visible', timeout: 15_000 });
  const requests = waiterNav.getByRole('button', { name: /^Requests/ });
  await requests.waitFor({ state: 'visible', timeout: 15_000 });
  if (await requests.count() !== 1) throw new Error('Mobile waiter Requests control is absent or ambiguous');
  await waiterNav.getByRole('button', { name: /^Floor/ }).focus();
  for (let i = 0; i < 4; i++) await waiter.keyboard.press('Tab');
  const focusedRequests = await requests.evaluate(el => document.activeElement === el);
  if (!focusedRequests) throw new Error('Mobile waiter Requests control is not keyboard reachable from Floor');
  await waiter.keyboard.press('Enter');
  await waiter.getByRole('heading', { name: 'Service requests' }).waitFor();
  const requestRect = await requests.boundingBox();
  if (!requestRect || requestRect.y < 0 || requestRect.y >= 640) throw new Error('Requests control did not scroll into the 320px viewport');
  record('waiter-requests-320', { keyboardTabSteps: 4, focusedRequests, keyboardEnterOpenedPanel: true, requestY: requestRect.y });

  const qr = env.queryReadOnly("SELECT qr_identifier FROM restaurant_tables WHERE table_number='T1' LIMIT 1");
  if (!qr) throw new Error('Owned Ramanam T1 QR missing');
  for (const width of [320, 390]) {
    const guest = await browser.newPage({ viewport: { width, height: width === 320 ? 640 : 844 } });
    attach(guest);
    await guest.goto(`${env.baseUrl}/guest/table/${qr}`);
    await guest.getByRole('heading', { name: 'Explore our menu' }).waitFor();
    const categoryNav = guest.getByRole('navigation', { name: 'Mobile menu categories' });
    const buttons = categoryNav.getByRole('button');
    await buttons.nth(16).waitFor({ state: 'visible', timeout: 15_000 });
    const count = await buttons.count();
    if (count !== 17) throw new Error(`Expected All plus 16 Ramanam category controls at ${width}px; got ${count}`);
    const last = buttons.last();
    const lastLabel = (await last.innerText()).trim();
    await buttons.first().focus();
    for (let i = 0; i < count - 1; i++) await guest.keyboard.press('Tab');
    const focusedLast = await last.evaluate(el => document.activeElement === el);
    if (!focusedLast) throw new Error(`Last category is not keyboard reachable at ${width}px`);
    const geometry = await categoryNav.evaluate(el => {
      const lastRect = el.lastElementChild?.getBoundingClientRect();
      const navRect = el.getBoundingClientRect();
      return { scrollLeft: el.scrollLeft, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth,
        lastWithinStrip: !!lastRect && lastRect.left >= navRect.left - 1 && lastRect.right <= navRect.right + 1,
        lastLeft: lastRect?.left, lastRight: lastRect?.right, stripLeft: navRect.left, stripRight: navRect.right };
    });
    if (geometry.scrollWidth <= geometry.clientWidth) throw new Error(`Category strip is not scrollable at ${width}px`);
    if (!geometry.lastWithinStrip) await last.scrollIntoViewIfNeeded();
    const afterExplicitScroll = await categoryNav.evaluate(el => {
      const lastRect = el.lastElementChild?.getBoundingClientRect();
      const navRect = el.getBoundingClientRect();
      return { scrollLeft: el.scrollLeft, lastWithinStrip: !!lastRect && lastRect.left >= navRect.left - 1 && lastRect.right <= navRect.right + 1 };
    });
    if (!afterExplicitScroll.lastWithinStrip) throw new Error(`Last category remained clipped after explicit scroll at ${width}px`);
    await guest.keyboard.press('Enter');
    const menuSection = guest.locator('section[aria-label="Explore our menu"]');
    await menuSection.getByText(lastLabel, { exact: false }).first().waitFor();
    const matchingCards = await menuSection.locator('p').filter({ hasText: new RegExp(`^${lastLabel}`) }).count();
    const unrelatedSoup = await menuSection.getByRole('heading', { name: 'Rasam', exact: true }).count();
    if (matchingCards < 1 || unrelatedSoup !== 0) throw new Error(`Keyboard category selection did not filter menu cards at ${width}px`);
    record(`guest-categories-${width}`, { totalControls: count, lastLabel, focusedLast,
      keyboardEnterFiltered: true, matchingCards, unrelatedSoup, geometry, afterExplicitScroll });
    await guest.close();
  }
  if (diagnostics.length) throw new Error(`Browser diagnostics: ${diagnostics.join(' | ')}`);
  observed.diagnostics = diagnostics;
  await waiter.close();
} catch (error) {
  stageError = error;
  observed.errors.push(error instanceof Error ? error.message : String(error));
  if (error && typeof error === 'object' && 'cleanupResult' in error) observed.setupCleanup = error.cleanupResult;
} finally {
  if (browser) await browser.close();
  if (env) {
    try {
      const cleanup = await env.cleanup();
      observed.cleanup = cleanup;
      if (!cleanup?.ok) observed.errors.push('Owned resource cleanup failed');
    } catch (error) {
      observed.errors.push(`Owned resource cleanup threw: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  observed.finishedAt = new Date().toISOString();
  observed.status = observed.errors.length > 0 || observed.checks.length !== 3 ? 'FAIL'
    : observed.checks.some(x => x.name.startsWith('guest-categories-') && !x.geometry.lastWithinStrip) ? 'PARTIAL' : 'PASS';
  writeFileSync(path.join(ownDir, `targeted-mobile-reachability-${observed.runId ?? 'setup-failed'}.json`), JSON.stringify(observed, null, 2) + '\n', { flag: 'wx' });
  console.log(JSON.stringify({ status: observed.status, runId: observed.runId, checks: observed.checks, errors: observed.errors }, null, 2));
  if (stageError || observed.status !== 'PASS') process.exitCode = 1;
}
