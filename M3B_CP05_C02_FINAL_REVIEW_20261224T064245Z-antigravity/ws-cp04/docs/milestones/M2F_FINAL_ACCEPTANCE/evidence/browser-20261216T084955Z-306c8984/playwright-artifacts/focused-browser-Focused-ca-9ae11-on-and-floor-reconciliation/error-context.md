# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: focused-browser.spec.ts >> Focused cancellation and floor reconciliation
- Location: docs\milestones\M2F_FINAL_ACCEPTANCE\probes\focused-browser.spec.ts:38:1

# Error details

```
Error: locator.innerText: Error: strict mode violation: getByText('1 × Masala Dosa').locator('../..') resolved to 2 elements:
    1) <div class="flex items-center justify-between gap-2">…</div> aka getByText('× Masala DosaORD-085157-884 · QUEUED · ₹170.00Cancel item')
    2) <div class="space-y-1.5 border-t pt-1.5 first:border-t-0 first:pt-0">…</div> aka getByText('× Masala DosaORD-085157-884 · QUEUED · ₹170.00Cancel itemCancels the complete')

Call log:
  - waiting for getByText('1 × Masala Dosa').locator('../..')

```

# Test source

```ts
  1   | import { expect, test, type Page, type Route } from '@playwright/test';
  2   | import { writeFileSync } from 'node:fs';
  3   | import path from 'node:path';
  4   |
  5   | const base = process.env.BASE_URL!;
  6   | const shots = process.env.M2F_SHOT_DIR!;
  7   | const observations: Record<string, unknown> = {};
  8   | async function login(page: Page) {
  9   |   await page.goto(base + '/ops/login');
  10  |   await page.getByLabel('Email').fill('waiter@ramanam.demo');
  11  |   await page.getByRole('textbox', { name: 'Password' }).fill(process.env.DEMO_STAFF_PASSWORD!);
  12  |   await page.getByRole('button', { name: 'Sign in' }).click();
  13  |   await expect(page).toHaveURL(/\/ops\/waiter/);
  14  | }
  15  | async function order(page: Page, table: string) {
  16  |   await page.getByRole('button', { name: new RegExp(table) }).first().click();
  17  |   await page.getByRole('button', { name: 'Activate table' }).click();
  18  |   await expect(page.getByText(new RegExp('Table ' + table + ' activated'))).toBeVisible();
  19  |   await page.getByRole('button', { name: 'New POS order' }).click();
  20  |   for (const name of ['Masala Dosa', 'South Indian Filter Coffee']) {
  21  |     await page.getByPlaceholder('Search Ramanam menu...').fill(name);
  22  |     await page.getByRole('button', { name: 'Add ' + name + ' to POS order' }).click();
  23  |   }
  24  |   await page.getByRole('button', { name: /Confirm & send to kitchen/i }).click();
  25  |   await expect(page.getByText(/POS order .* sent to kitchen/i)).toBeVisible();
  26  |   await page.getByRole('button', { name: 'Live floor' }).click();
  27  |   await page.getByRole('button', { name: new RegExp(table) }).first().click();
  28  |   await expect(page.getByText('1 × Masala Dosa')).toBeVisible();
  29  | }
  30  | async function cancel(page: Page) {
  31  |   const line = page.getByText('1 × Masala Dosa').locator('../..');
  32  |   await line.getByRole('button', { name: 'Cancel item' }).click();
  33  |   await page.getByPlaceholder('Reason for queued cancellation').fill('Guest changed order');
  34  |   await page.getByRole('button', { name: 'Confirm cancel line' }).click();
  35  |   await expect(page.getByText(/Cancelled entire line.*170\.00/i)).toBeVisible();
  36  |   return line;
  37  | }
  38  | test('Focused cancellation and floor reconciliation', async ({ browser }) => {
  39  |   const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  40  |   const page = await context.newPage();
  41  |   let ordersUrl = '', floorUrl = '';
  42  |   page.on('request', (r) => {
  43  |     if (r.method() === 'GET' && r.url().includes('/staff/orders?sessionId=')) ordersUrl = r.url();
  44  |     if (r.method() === 'GET' && r.url().endsWith('/staff/floor')) floorUrl = r.url();
  45  |   });
  46  |   try {
  47  |     await login(page);
  48  |     await order(page, 'T1');
  49  |     const line = await cancel(page);
  50  |     observations.normal = { cancelVisibleAtSuccess: await line.getByRole('button', { name: 'Cancel item' }).isVisible(), text: await line.innerText() };
  51  |     await expect(line.getByRole('button', { name: 'Cancel item' })).toHaveCount(0, { timeout: 15000 });
  52  |     observations.normalConverged = await line.innerText();
  53  |     await page.setViewportSize({ width: 320, height: 800 });
  54  |     await order(page, 'T2');
  55  |     expect(ordersUrl).toBeTruthy();
  56  |     const staleOrders = await page.request.get(ordersUrl);
  57  |     let release!: () => void;
  58  |     const gate = new Promise<void>((resolve) => { release = resolve; });
  59  |     let held = 0;
  60  |     const handler = async (route: Route) => {
  61  |       if (route.request().method() !== 'GET') return route.continue();
  62  |       held++;
  63  |       await gate;
  64  |       await route.fulfill({ response: staleOrders }).catch(() => {});
  65  |     };
  66  |     await page.route('**/staff/orders?sessionId=*', handler);
  67  |     const delayedLine = await cancel(page);
  68  |     const button = delayedLine.getByRole('button', { name: 'Cancel item' });
  69  |     const actionable = await button.isVisible() && await button.isEnabled();
  70  |     observations.delayed = { actionableAtSuccess: actionable, text: await delayedLine.innerText(), heldRequests: held };
  71  |     await page.screenshot({ path: path.join(shots, 'v05-delayed-320.png'), fullPage: true });
  72  |     if (actionable) {
  73  |       await button.click();
  74  |       await page.getByPlaceholder('Reason for queued cancellation').fill('Duplicate attempt');
  75  |       const response = page.waitForResponse((r) => r.url().includes('/cancel') && r.request().method() === 'POST');
  76  |       await page.getByRole('button', { name: 'Confirm cancel line' }).click();
  77  |       (observations.delayed as Record<string, unknown>).duplicateStatus = (await response).status();
  78  |     }
  79  |     release();
  80  |     await page.waitForTimeout(1500);
  81  |     (observations.delayed as Record<string, unknown>).staleRestored = await button.isVisible();
  82  |     await page.unroute('**/staff/orders?sessionId=*', handler);
  83  |     await page.getByRole('button', { name: 'Refresh' }).click();
  84  |     await page.waitForTimeout(1500);
> 85  |     observations.afterRefresh = await delayedLine.innerText();
      |                                                   ^ Error: locator.innerText: Error: strict mode violation: getByText('1 × Masala Dosa').locator('../..') resolved to 2 elements:
  86  |     // Finish the T1 visit with both lines cancelled, then exercise delayed floor responses.
  87  |     await page.getByRole('button', { name: /T1/ }).first().click();
  88  |     const coffee = page.getByText('1 × South Indian Filter Coffee').locator('../..');
  89  |     await coffee.getByRole('button', { name: 'Cancel item' }).click();
  90  |     await page.getByPlaceholder('Reason for queued cancellation').fill('Guest cancelled coffee');
  91  |     await page.getByRole('button', { name: 'Confirm cancel line' }).click();
  92  |     await expect(coffee.getByRole('button', { name: 'Cancel item' })).toHaveCount(0);
  93  |     expect(floorUrl).toBeTruthy();
  94  |     const staleFloor = await page.request.get(floorUrl);
  95  |     let floorRelease!: () => void;
  96  |     let inject = true;
  97  |     const floorGate = new Promise<void>((resolve) => { floorRelease = resolve; });
  98  |     const floorHandler = async (route: Route) => {
  99  |       if (!inject || route.request().method() !== 'GET') return route.continue();
  100 |       inject = false;
  101 |       await floorGate;
  102 |       await route.fulfill({ response: staleFloor }).catch(() => {});
  103 |     };
  104 |     await page.route('**/staff/floor', floorHandler);
  105 |     await page.getByLabel('Confirm guests have departed the table').check();
  106 |     await page.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
  107 |     await expect(page.getByText(/Table T1 session closed/i)).toBeVisible();
  108 |     const cleaning = page.getByRole('button', { name: /T1 CLEANING/i });
  109 |     observations.close = { immediateCleaning: await cleaning.isVisible(), closeControl: await page.getByRole('button', { name: /Close session & move to CLEANING/i }).count() };
  110 |     floorRelease();
  111 |     await page.waitForTimeout(1200);
  112 |     (observations.close as Record<string, unknown>).staleRestoredOccupied = await page.getByRole('button', { name: /T1 OCCUPIED/i }).isVisible();
  113 |     await page.unroute('**/staff/floor', floorHandler);
  114 |     await page.getByRole('button', { name: 'Refresh' }).click();
  115 |     await cleaning.click();
  116 |     await page.setViewportSize({ width: 390, height: 844 });
  117 |     await page.getByRole('button', { name: /Mark.*clean/i }).click();
  118 |     await expect(page.getByText(/Table T1 marked clean/i)).toBeVisible();
  119 |     observations.clean = { available: await page.getByRole('button', { name: /T1 AVAILABLE/i }).isVisible(), width: 390 };
  120 |     await page.screenshot({ path: path.join(shots, 'turnover-390.png'), fullPage: true });
  121 |   } finally {
  122 |     writeFileSync(path.join(shots, '../browser-observations.json'), JSON.stringify(observations, null, 2));
  123 |     await context.close();
  124 |   }
  125 | });
  126 |
```
