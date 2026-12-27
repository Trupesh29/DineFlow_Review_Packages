# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3b\legacy-first-order.spec.ts >> @waiter rejects the stranded order, then enters it once in POS
- Location: tests\e2e\m3b\legacy-first-order.spec.ts:108:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText(/Verified table access active/).first()
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText(/Verified table access active/).first() with timeout 5000ms
  - waiting for getByText(/Verified table access active/).first()

```

```yaml
- main:
  - paragraph: DineFlow · Table QR
  - heading "Invalid or unavailable table QR" [level=1]
  - alert: Request failed (502)
```

```
Error: page errors and server errors

expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 6

- Array []
+ Array [
+   "502 http://127.0.0.1:58232/api/v1/guest/menu?qrId=tbl_emgtAMfByqqeTCRL",
+   "502 http://127.0.0.1:58232/api/v1/guest/session",
+   "502 http://127.0.0.1:58232/api/v1/guest/session",
+   "502 http://127.0.0.1:58232/api/v1/guest/tables/tbl_emgtAMfByqqeTCRL",
+ ]
```

# Test source

```ts
  5   |  */
  6   | import { execFileSync } from 'node:child_process';
  7   | import path from 'node:path';
  8   | import { expect, test, type Browser, type Page } from '@playwright/test';
  9   | import { historicalOrder, type HistoricalOrder } from './historical-order';
  10  | 
  11  | const need = (name: string) => {
  12  |   const value = process.env[name];
  13  |   if (!value) throw new Error(`${name} is required for the M3B first-order suite`);
  14  |   return value;
  15  | };
  16  | const BASE = need('BASE_URL');
  17  | const CONTAINER = need('M3B_DB_CONTAINER');
  18  | const DB = need('VERIFY_DB_NAME');
  19  | const PASS = need('DEMO_STAFF_PASSWORD');
  20  | const REPORT = need('M3B_REPORT_DIR');
  21  | if (!/^dineflow-m3b-[a-z0-9-]+$/.test(CONTAINER) || !/^dineflow_verify_m3b_[a-z0-9_]+$/.test(DB)) {
  22  |   throw new Error('The M3B first-order suite only runs against its own disposable database');
  23  | }
  24  | const psql = (statement: string) =>
  25  |   execFileSync('docker', ['exec', CONTAINER, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', 'dineflow', '-d', DB, '-c', statement], { encoding: 'utf8' }).trim();
  26  | const sql = (query: string) => psql(`BEGIN TRANSACTION READ ONLY; ${query}; COMMIT;`);
  27  | /** Orders by status, kitchen tasks, bill lines and bill total of the only visit. */
  28  | const work = () =>
  29  |   sql(`SELECT (SELECT string_agg(source::text || ' ' || decision_status::text, ',' ORDER BY source::text DESC) FROM orders) || ' | ' || (SELECT count(*) FROM kitchen_tasks) || ' | ' || (SELECT count(*) FROM bill_items) || ' | ' || (SELECT total_minor FROM bills)`);
  30  | 
  31  | const problems: string[] = [];
  32  | let visit: string;
  33  | let qr: string;
  34  | let old: HistoricalOrder;
  35  | 
  36  | async function openVisit() {
  37  |   const res = await fetch(`${BASE}/api/v1/auth/login`, {
  38  |     method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ login: 'waiter@ramanam.demo', password: PASS }),
  39  |   });
  40  |   const cookies = res.headers.getSetCookie().map((c) => c.split(';')[0]!);
  41  |   const [id, code] = sql(`SELECT id || '|' || qr_identifier FROM restaurant_tables WHERE table_number = 'T5'`).split('|');
  42  |   qr = code!;
  43  |   const opened = await fetch(`${BASE}/api/v1/staff/sessions`, {
  44  |     method: 'POST',
  45  |     headers: { 'content-type': 'application/json', origin: BASE, cookie: cookies.join('; '), 'x-csrf-token': decodeURIComponent(cookies.find((c) => c.startsWith('df_csrf='))!.slice(8)), 'idempotency-key': crypto.randomUUID() },
  46  |     body: JSON.stringify({ tableId: id, guestCount: 2, primaryWaiterId: sql(`SELECT id FROM users WHERE login = 'waiter@ramanam.demo'`) }),
  47  |   });
  48  |   expect(opened.status).toBe(201);
  49  |   return ((await opened.json()) as { id: string }).id;
  50  | }
  51  | async function newPage(browser: Browser, width: number) {
  52  |   const context = await browser.newContext({ viewport: { width, height: 900 } });
  53  |   context.on('weberror', (e) => problems.push(e.error().message));
  54  |   context.on('response', (r) => r.status() >= 500 && problems.push(`${r.status()} ${r.url()}`));
  55  |   return context.newPage();
  56  | }
  57  | /** A second phone presses Start Ordering, which is what strands the older order. */
  58  | async function anotherPhoneStarts(browser: Browser) {
  59  |   const page = await newPage(browser, 390);
  60  |   await page.goto(`${BASE}/guest/table/${qr}`);
  61  |   await page.getByRole('button', { name: 'Start Ordering' }).first().click();
  62  |   await expect(page.getByText(/Verified table access active/).first()).toBeVisible();
  63  |   return page;
  64  | }
  65  | async function inbox(browser: Browser, role = 'waiter') {
  66  |   const page = await newPage(browser, 1280);
  67  |   await page.goto(`${BASE}/ops/login`);
  68  |   await page.getByLabel('Email').fill(`${role}@ramanam.demo`);
  69  |   await page.getByRole('textbox', { name: 'Password' }).fill(PASS);
  70  |   await page.getByRole('button', { name: 'Sign in' }).click();
  71  |   await expect(page).not.toHaveURL(/login/);
  72  |   if (role !== 'waiter') await page.goto(`${BASE}/ops/waiter`);
  73  |   await page.getByRole('button', { name: /^Orders/ }).first().click();
  74  |   await expect(page.getByText(old.displayNumber)).toBeVisible();
  75  |   return page;
  76  | }
  77  | const REJECT_FIRST = /was never verified, so it cannot be accepted\. Reject it first\. Do not enter it in POS until/;
  78  | const NOW_POS = /you can now enter it in POS/;
  79  | async function tryToAccept(staff: Page) {
  80  |   await expect(staff.getByText(/verify|DF-OLD1/i)).toHaveCount(0);
  81  |   await staff.getByRole('button', { name: 'Accept order' }).click();
  82  |   await expect(staff.getByText(REJECT_FIRST)).toBeVisible();
  83  |   await expect(staff.getByText(NOW_POS)).toHaveCount(0);
  84  |   expect(work()).toBe('QR PENDING | 0 | 0 | 0');
  85  | }
  86  | async function reject(staff: Page) {
  87  |   await staff.getByRole('button', { name: 'Reject order' }).click();
  88  |   await staff.getByLabel(/Rejection reason/).fill('Phone was never verified');
  89  |   await staff.getByRole('button', { name: 'Confirm reject' }).click();
  90  | }
  91  | async function enterInPos(staff: Page) {
  92  |   await staff.getByRole('button', { name: /^POS\b/ }).first().click();
  93  |   await staff.locator('select').first().selectOption(visit);
  94  |   await staff.getByLabel('Search POS menu').fill('Rasam');
  95  |   await staff.getByRole('button', { name: 'Add Rasam to POS order' }).click();
  96  |   await staff.getByRole('button', { name: 'Confirm & send to kitchen' }).click();
  97  | }
  98  | 
  99  | test.beforeEach(async ({ browser }) => {
  100 |   problems.length = 0;
  101 |   visit = await openVisit();
  102 |   old = historicalOrder(psql, visit);
  103 |   await anotherPhoneStarts(browser);
  104 | });
> 105 | test.afterEach(() => expect(problems, 'page errors and server errors').toEqual([]));
      |                                                                        ^ Error: page errors and server errors
  106 | 
  107 | for (const role of ['waiter', 'manager', 'owner']) {
  108 |   test(`@${role} rejects the stranded order, then enters it once in POS`, async ({ browser }) => {
  109 |     const staff = await inbox(browser, role);
  110 |     await tryToAccept(staff);
  111 |     await staff.screenshot({ path: path.join(REPORT, `${role}-guidance.png`), fullPage: true });
  112 |     await reject(staff);
  113 |     await expect(staff.getByText(NOW_POS)).toBeVisible();
  114 |     await expect(staff.getByText(REJECT_FIRST)).toHaveCount(0);
  115 |     expect(work()).toBe('QR REJECTED | 0 | 0 | 0');
  116 |     await staff.screenshot({ path: path.join(REPORT, `${role}-rejected.png`), fullPage: true });
  117 |     await enterInPos(staff);
  118 |     // One Rasam: 16000 + 2.5% + 2.5%. Only the POS order is prepared and charged.
  119 |     await expect.poll(work).toBe('QR REJECTED,POS ACCEPTED | 1 | 1 | 16800');
  120 |     expect(sql(`SELECT o.decision_reason || '|' || u.login FROM orders o JOIN users u ON u.id = o.decided_by_user_id WHERE o.id = '${old.orderId}'`)).toBe(`Phone was never verified|${role}@ramanam.demo`);
  121 |   });
  122 | }
  123 | 
  124 | test('@expired the order runs out while staff are reading: no late rejection, and POS only after that is on record', async ({ browser }) => {
  125 |   const staff = await inbox(browser);
  126 |   await tryToAccept(staff);
  127 |   await staff.getByRole('button', { name: 'Reject order' }).click();
  128 |   await staff.getByLabel(/Rejection reason/).fill('Phone was never verified');
  129 |   psql(`UPDATE orders SET expires_at = now() - interval '1 second' WHERE id = '${old.orderId}'`);
  130 |   // Pressed before the list refreshes, or already gone because it did: either way the server's outcome is shown.
  131 |   await staff.getByRole('button', { name: 'Confirm reject' }).click({ timeout: 3_000 }).catch(() => {});
  132 |   await expect(staff.getByText(new RegExp(`${old.displayNumber} for Table T5 has expired`))).toBeVisible();
  133 |   await expect(staff.getByText(NOW_POS)).toBeVisible();
  134 |   expect(work()).toBe('QR EXPIRED | 0 | 0 | 0');
  135 |   expect(sql(`SELECT count(*) FROM operational_events WHERE event_type = 'order.expired'`)).toBe('1');
  136 | });
  137 | 
  138 | test('@lost the answer to the rejection never arrives: nothing suggests POS until the server is asked again', async ({ browser }) => {
  139 |   const staff = await inbox(browser);
  140 |   await tryToAccept(staff);
  141 |   let cut = false;
  142 |   await staff.route(/\/staff\/orders/, async (route) => {
  143 |     if (route.request().method() === 'POST' && !cut) {
  144 |       cut = true;
  145 |       await route.fetch(); // it did arrive
  146 |       return route.abort();
  147 |     }
  148 |     return cut ? route.abort() : route.continue();
  149 |   });
  150 |   await reject(staff);
  151 |   await expect(staff.getByText('Failed to fetch').first()).toBeVisible();
  152 |   expect(work()).toBe('QR REJECTED | 0 | 0 | 0');
  153 |   await expect(staff.getByText(REJECT_FIRST)).toBeVisible();
  154 |   await expect(staff.getByText(NOW_POS)).toHaveCount(0);
  155 |   await staff.unroute(/\/staff\/orders/);
  156 |   await staff.getByRole('button', { name: 'Refresh' }).click();
  157 |   await expect(staff.getByText(NOW_POS)).toBeVisible();
  158 | });
  159 | 
  160 | test('@widths the guidance is readable at every staff width and works from the keyboard', async ({ browser }) => {
  161 |   const staff = await inbox(browser);
  162 |   await tryToAccept(staff);
  163 |   for (const width of [320, 390, 768, 1024, 1440]) {
  164 |     await staff.setViewportSize({ width, height: 900 });
  165 |     await expect(staff.getByText(REJECT_FIRST)).toBeVisible();
  166 |     expect(await staff.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${width}`).toBe(true);
  167 |     await staff.screenshot({ path: path.join(REPORT, `guidance-${width}.png`), fullPage: true });
  168 |   }
  169 |   await staff.getByRole('button', { name: 'Reject order' }).focus();
  170 |   await staff.keyboard.press('Enter');
  171 |   await staff.getByLabel(/Rejection reason/).focus();
  172 |   await staff.keyboard.type('Phone was never verified');
  173 |   await staff.keyboard.press('Tab');
  174 |   await staff.keyboard.press('Enter');
  175 |   await expect(staff.getByText(NOW_POS)).toBeVisible();
  176 |   await staff.getByRole('button', { name: 'Done' }).focus();
  177 |   await staff.keyboard.press('Enter');
  178 |   await expect(staff.getByText(NOW_POS)).toHaveCount(0);
  179 | });
  180 | 
```