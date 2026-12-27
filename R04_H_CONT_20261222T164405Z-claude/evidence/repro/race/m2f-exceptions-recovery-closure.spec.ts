// R04-HC deterministic reproduction of the M2F test-1 held-GET gate (not part of the repo suite).
// Both variants force the same condition: a session-orders refetch is already in flight when the
// waiter re-selects the table. "original" uses the spec's gate verbatim; "synchronized" first waits
// for in-flight session-orders reads to finish and gates only on the session-orders read.
import { expect, test, type Page, type Request } from '@playwright/test';

const BASE = process.env.BASE_URL!;
const DEMO_PASS = process.env.DEMO_STAFF_PASSWORD!;
const isSessionOrders = (u: URL) => u.pathname.endsWith('/api/v1/staff/orders') && u.searchParams.has('sessionId');

async function prepare(page: Page, table: string, other: string) {
  await page.goto(`${BASE}/ops/login`);
  await page.getByLabel('Email').fill('waiter@ramanam.demo');
  await page.getByRole('textbox', { name: 'Password' }).fill(DEMO_PASS);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/ops\/waiter/, { timeout: 15_000 });
  await page.getByRole('button', { name: new RegExp(table) }).first().click();
  await page.getByRole('button', { name: 'Activate table' }).click();
  await expect(page.getByText(new RegExp(`Table ${table} activated`, 'i'))).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: 'New POS order' }).click();
  await page.getByPlaceholder('Search Ramanam menu...').fill('South Indian Filter Coffee');
  await page.getByRole('button', { name: 'Add South Indian Filter Coffee to POS order' }).click();
  await page.getByRole('button', { name: /Confirm & send to kitchen/i }).click();
  await expect(page.getByText(/POS order .* sent to kitchen/i)).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: 'Live floor' }).click();
  await page.getByRole('button', { name: new RegExp(table) }).first().click();
  await expect(page.getByRole('button', { name: 'Cancel item' })).toHaveCount(1);
  await page.waitForTimeout(1500); // let the realtime batch from the POS order settle (repro setup only)

  // Force the condition: a slow session-orders refetch is in flight (as a realtime invalidation would be).
  await page.route(isSessionOrders, async (route) => {
    await new Promise((r) => setTimeout(r, 2500));
    await route.continue();
  });
  const started = page.waitForRequest((r) => isSessionOrders(new URL(r.url())));
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  await started;
  void other;
}

async function gate(page: Page, table: string, other: string, synchronized: boolean) {
  const inFlight = new Set<Request>();
  page.on('request', (r) => { if (isSessionOrders(new URL(r.url()))) inFlight.add(r); });
  page.on('requestfinished', (r) => inFlight.delete(r));
  page.on('requestfailed', (r) => inFlight.delete(r));
  await prepare(page, table, other);

  let release!: () => void;
  const held = new Promise<void>((r) => { release = r; });
  let seen!: () => void;
  const seenPromise = new Promise<void>((r) => { seen = r; });
  await page.getByRole('button', { name: new RegExp(other) }).first().click();
  if (synchronized) await expect.poll(() => inFlight.size).toBe(0);
  await page.route(synchronized ? isSessionOrders : '**/api/v1/staff/orders*', async (route) => {
    if (route.request().method() === 'GET') {
      const response = await route.fetch();
      seen();
      await held;
      await route.fulfill({ response });
    } else {
      await route.continue();
    }
  }, { times: 1 });
  await page.getByRole('button', { name: new RegExp(table) }).first().click();
  const outcome = await Promise.race([
    seenPromise.then(() => 'captured'),
    new Promise<string>((r) => setTimeout(() => r('never-requested (spec would wait forever)'), 8_000)),
  ]);
  release();
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  return outcome;
}

test.describe.configure({ mode: 'default' });
test('original gate with an in-flight refetch', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const outcome = await gate(await ctx.newPage(), 'T7', 'T5', false);
  console.log(`R04HC original gate: ${outcome}`);
  await ctx.close();
  expect(outcome).toContain('never-requested');
});
test('synchronized gate with the same in-flight refetch', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const outcome = await gate(await ctx.newPage(), 'T8', 'T5', true);
  console.log(`R04HC synchronized gate: ${outcome}`);
  await ctx.close();
  expect(outcome).toBe('captured');
});
