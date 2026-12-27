import { expect, test, type Page, type Route } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import path from 'node:path';

const base = process.env.BASE_URL!;
const shots = process.env.M2F_SHOT_DIR!;
const observations: Record<string, unknown> = {};
async function login(page: Page) {
  await page.goto(base + '/ops/login');
  await page.getByLabel('Email').fill('waiter@ramanam.demo');
  await page.getByRole('textbox', { name: 'Password' }).fill(process.env.DEMO_STAFF_PASSWORD!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/ops\/waiter/);
}
async function order(page: Page, table: string) {
  await page.getByRole('button', { name: new RegExp(table) }).first().click();
  await page.getByRole('button', { name: 'Activate table' }).click();
  await expect(page.getByText(new RegExp('Table ' + table + ' activated'))).toBeVisible();
  await page.getByRole('button', { name: 'New POS order' }).click();
  for (const name of ['Masala Dosa', 'South Indian Filter Coffee']) {
    await page.getByPlaceholder('Search Ramanam menu...').fill(name);
    await page.getByRole('button', { name: 'Add ' + name + ' to POS order' }).click();
  }
  await page.getByRole('button', { name: /Confirm & send to kitchen/i }).click();
  await expect(page.getByText(/POS order .* sent to kitchen/i)).toBeVisible();
  await page.getByRole('button', { name: 'Live floor' }).click();
  await page.getByRole('button', { name: new RegExp(table) }).first().click();
  await expect(page.getByText('1 × Masala Dosa')).toBeVisible();
}
async function cancel(page: Page) {
  const line = page.getByText('1 × Masala Dosa').locator('../..');
  await line.getByRole('button', { name: 'Cancel item' }).click();
  await page.getByPlaceholder('Reason for queued cancellation').fill('Guest changed order');
  await page.getByRole('button', { name: 'Confirm cancel line' }).click();
  await expect(page.getByText(/Cancelled entire line.*170\.00/i)).toBeVisible();
  return line;
}
test('Focused cancellation and floor reconciliation', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  let ordersUrl = '', floorUrl = '';
  page.on('request', (r) => {
    if (r.method() === 'GET' && r.url().includes('/staff/orders?sessionId=')) ordersUrl = r.url();
    if (r.method() === 'GET' && r.url().endsWith('/staff/floor')) floorUrl = r.url();
  });
  try {
    await login(page);
    await order(page, 'T1');
    const line = await cancel(page);
    observations.normal = { cancelVisibleAtSuccess: await line.getByRole('button', { name: 'Cancel item' }).isVisible(), text: await line.innerText() };
    await expect(line.getByRole('button', { name: 'Cancel item' })).toHaveCount(0, { timeout: 15000 });
    observations.normalConverged = await line.innerText();
    await page.setViewportSize({ width: 320, height: 800 });
    await order(page, 'T2');
    expect(ordersUrl).toBeTruthy();
    const staleOrders = await page.request.get(ordersUrl);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    let held = 0;
    const handler = async (route: Route) => {
      if (route.request().method() !== 'GET') return route.continue();
      held++;
      await gate;
      await route.fulfill({ response: staleOrders }).catch(() => {});
    };
    await page.route('**/staff/orders?sessionId=*', handler);
    const delayedLine = await cancel(page);
    const button = delayedLine.getByRole('button', { name: 'Cancel item' });
    const actionable = await button.isVisible() && await button.isEnabled();
    observations.delayed = { actionableAtSuccess: actionable, text: await delayedLine.innerText(), heldRequests: held };
    await page.screenshot({ path: path.join(shots, 'v05-delayed-320.png'), fullPage: true });
    if (actionable) {
      await button.click();
      await page.getByPlaceholder('Reason for queued cancellation').fill('Duplicate attempt');
      const response = page.waitForResponse((r) => r.url().includes('/cancel') && r.request().method() === 'POST');
      await page.getByRole('button', { name: 'Confirm cancel line' }).click();
      (observations.delayed as Record<string, unknown>).duplicateStatus = (await response).status();
    }
    release();
    await page.waitForTimeout(1500);
    (observations.delayed as Record<string, unknown>).staleRestored = await button.isVisible();
    await page.unroute('**/staff/orders?sessionId=*', handler);
    await page.getByRole('button', { name: 'Refresh' }).click();
    await page.waitForTimeout(1500);
    observations.afterRefresh = await delayedLine.allInnerTexts();
    // Finish the T1 visit with both lines cancelled, then exercise delayed floor responses.
    await page.getByRole('button', { name: /T1/ }).first().click();
    const coffee = page.getByText('1 × South Indian Filter Coffee').locator('../..');
    await coffee.getByRole('button', { name: 'Cancel item' }).click();
    await page.getByPlaceholder('Reason for queued cancellation').fill('Guest cancelled coffee');
    await page.getByRole('button', { name: 'Confirm cancel line' }).click();
    await expect(coffee.getByRole('button', { name: 'Cancel item' })).toHaveCount(0);
    expect(floorUrl).toBeTruthy();
    const staleFloor = await page.request.get(floorUrl);
    let floorRelease!: () => void;
    let inject = true;
    const floorGate = new Promise<void>((resolve) => { floorRelease = resolve; });
    const floorHandler = async (route: Route) => {
      if (!inject || route.request().method() !== 'GET') return route.continue();
      inject = false;
      await floorGate;
      await route.fulfill({ response: staleFloor }).catch(() => {});
    };
    await page.route('**/staff/floor', floorHandler);
    await page.getByLabel('Confirm guests have departed the table').check();
    await page.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
    await expect(page.getByText(/Table T1 session closed/i)).toBeVisible();
    const cleaning = page.getByRole('button', { name: /T1 CLEANING/i });
    observations.close = { immediateCleaning: await cleaning.isVisible(), closeControl: await page.getByRole('button', { name: /Close session & move to CLEANING/i }).count() };
    floorRelease();
    await page.waitForTimeout(1200);
    (observations.close as Record<string, unknown>).staleRestoredOccupied = await page.getByRole('button', { name: /T1 OCCUPIED/i }).isVisible();
    await page.unroute('**/staff/floor', floorHandler);
    await page.getByRole('button', { name: 'Refresh' }).click();
    await cleaning.click();
    await page.setViewportSize({ width: 390, height: 844 });
    const staleCleaning = await page.request.get(floorUrl);
    let cleanRelease!: () => void;
    let cleanInject = true;
    const cleanGate = new Promise<void>((resolve) => { cleanRelease = resolve; });
    const cleanHandler = async (route: Route) => {
      if (!cleanInject || route.request().method() !== 'GET') return route.continue();
      cleanInject = false;
      await cleanGate;
      await route.fulfill({ response: staleCleaning }).catch(() => {});
    };
    await page.route('**/staff/floor', cleanHandler);
    await page.getByRole('button', { name: /Mark.*clean/i }).click();
    await expect(page.getByText(/Table T1 marked clean/i)).toBeVisible();
    observations.clean = { available: await page.getByRole('button', { name: /T1 AVAILABLE/i }).isVisible(), width: 390 };
    cleanRelease();
    await page.waitForTimeout(1200);
    (observations.clean as Record<string, unknown>).staleRestoredCleaning = await cleaning.isVisible();
    await page.unroute('**/staff/floor', cleanHandler);
    await page.screenshot({ path: path.join(shots, 'turnover-390.png'), fullPage: true });
  } finally {
    writeFileSync(path.join(shots, '../browser-observations.json'), JSON.stringify(observations, null, 2));
    await context.close();
  }
});
