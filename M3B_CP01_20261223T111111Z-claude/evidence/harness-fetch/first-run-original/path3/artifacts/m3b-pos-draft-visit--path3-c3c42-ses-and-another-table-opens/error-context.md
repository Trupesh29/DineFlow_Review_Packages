# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3b\pos-draft-visit.spec.ts >> @path3 the last visit closes and another table opens
- Location: tests\e2e\m3b\pos-draft-visit.spec.ts:174:3

# Error details

```
TypeError: fetch failed
```

# Page snapshot

```yaml
- generic [ref=e3]:
  - complementary [ref=e4]:
    - generic [ref=e5]:
      - generic [ref=e6]:
        - generic [ref=e7]: D
        - generic [ref=e8]: DineFlow
      - paragraph [ref=e9]: Waiter workspace
      - navigation "Waiter workspace navigation" [ref=e10]:
        - button "Live floor M2B" [ref=e11]:
          - generic [ref=e12]: Live floor
          - generic [ref=e13]: M2B
        - button "Orders M2C" [ref=e14]:
          - generic [ref=e15]: Orders
          - generic [ref=e16]: M2C
        - button "POS" [ref=e17]
        - button "Serving M2D" [ref=e19]:
          - generic [ref=e20]: Serving
          - generic [ref=e21]: M2D
        - button "Requests M2D" [ref=e22]:
          - generic [ref=e23]: Requests
          - generic [ref=e24]: M2D
    - generic [ref=e25]:
      - paragraph [ref=e26]: Ramanam
      - paragraph [ref=e27]: Authentic South Indian
      - paragraph [ref=e28]: Rahul Verma · WAITER
  - generic [ref=e29]:
    - banner [ref=e30]:
      - generic [ref=e31]:
        - paragraph [ref=e32]: Ramanam · Waiter workspace
        - heading "Staff POS" [level=1] [ref=e33]
      - generic [ref=e34]:
        - generic [ref=e35]: Rahul Verma
        - button "Sign out" [ref=e36]
    - main [ref=e40]:
      - generic [ref=e41]:
        - generic [ref=e42]:
          - generic [ref=e43]:
            - paragraph [ref=e44]: Direct table-locked order entry using authoritative restaurant pricing.
            - generic [ref=e45]: Authorized
          - status [ref=e47]:
            - generic [ref=e51]: Authenticated waiter workspace · Actor verified by server
        - status [ref=e53]:
          - generic [ref=e56]: No active OPEN dining sessions found. Open a table from Live floor before creating a Staff POS order.
```

# Test source

```ts
  1   | /**
  2   |  * M3-E-POS-06 (F-NEW-01): a Staff POS order built for one visit is never written to another.
  3   |  * Real browser, API and PostgreSQL. Every test needs its own fresh, disposable, seeded database.
  4   |  */
  5   | import { execFileSync } from 'node:child_process';
  6   | import { writeFileSync } from 'node:fs';
  7   | import path from 'node:path';
  8   | import { expect, test, type Page } from '@playwright/test';
  9   | 
  10  | const need = (name: string) => {
  11  |   const value = process.env[name];
  12  |   if (!value) throw new Error(`${name} is required for the M3B POS safety suite`);
  13  |   return value;
  14  | };
  15  | const BASE = need('BASE_URL');
  16  | const CONTAINER = need('M3B_DB_CONTAINER');
  17  | const DB = need('VERIFY_DB_NAME');
  18  | const PASS = need('DEMO_STAFF_PASSWORD');
  19  | const REPORT = need('M3B_REPORT_DIR');
  20  | if (!/^dineflow-m3b-[a-z0-9-]+$/.test(CONTAINER) || !/^dineflow_verify_m3b_[a-z0-9_]+$/.test(DB)) {
  21  |   throw new Error('The M3B POS safety suite only runs against its own disposable database');
  22  | }
  23  | 
  24  | const sql = (query: string) =>
  25  |   execFileSync(
  26  |     'docker',
  27  |     ['exec', CONTAINER, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', 'dineflow', '-d', DB, '-c',
  28  |       `BEGIN TRANSACTION READ ONLY; ${query}; COMMIT;`],
  29  |     { encoding: 'utf8' },
  30  |   ).trim();
  31  | 
  32  | /** Everything an order can touch, per visit, plus the restaurant-wide logs. */
  33  | function database() {
  34  |   return JSON.parse(
  35  |     sql(`SELECT json_build_object(
  36  |       'visits', coalesce((SELECT json_object_agg(s.id, json_build_object(
  37  |         'table', t.table_number, 'status', s.status,
  38  |         'orders', (SELECT count(*) FROM orders o WHERE o.session_id = s.id),
  39  |         'lines', (SELECT count(*) FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.session_id = s.id),
  40  |         'quantity', (SELECT coalesce(sum(i.quantity), 0) FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.session_id = s.id),
  41  |         'tasks', (SELECT count(*) FROM kitchen_tasks k JOIN order_items i ON i.id = k.order_item_id JOIN orders o ON o.id = i.order_id WHERE o.session_id = s.id),
  42  |         'billLines', (SELECT count(*) FROM bill_items b JOIN bills x ON x.id = b.bill_id WHERE x.session_id = s.id),
  43  |         'billTotalMinor', (SELECT total_minor::text FROM bills WHERE session_id = s.id)))
  44  |         FROM dining_sessions s JOIN restaurant_tables t ON t.id = s.table_id), '{}'::json),
  45  |       'payments', (SELECT count(*) FROM payments), 'receipts', (SELECT count(*) FROM receipts),
  46  |       'audit', (SELECT count(*) FROM audit_logs), 'outbox', (SELECT count(*) FROM event_outbox),
  47  |       'idempotency', (SELECT count(*) FROM idempotency_records))`),
  48  |   ) as { visits: Record<string, Record<string, string | number>> } & Record<string, unknown>;
  49  | }
  50  | 
  51  | type Actor = { cookie: string; csrf: string };
  52  | async function signIn(role: string): Promise<Actor> {
  53  |   const res = await fetch(`${BASE}/api/v1/auth/login`, {
  54  |     method: 'POST',
  55  |     headers: { 'content-type': 'application/json', origin: BASE },
  56  |     body: JSON.stringify({ login: `${role}@ramanam.demo`, password: PASS }),
  57  |   });
  58  |   expect(res.status, `${role} signs in`).toBe(200);
  59  |   const cookies = res.headers.getSetCookie().map((c) => c.split(';')[0]!);
  60  |   return { cookie: cookies.join('; '), csrf: decodeURIComponent(cookies.find((c) => c.startsWith('df_csrf='))!.slice(8)) };
  61  | }
  62  | async function call(actor: Actor | null, url: string, body: unknown) {
> 63  |   const res = await fetch(`${BASE}/api/v1${url}`, {
      |               ^ TypeError: fetch failed
  64  |     method: 'POST',
  65  |     headers: {
  66  |       'content-type': 'application/json', origin: BASE, 'idempotency-key': crypto.randomUUID(),
  67  |       ...(actor ? { cookie: actor.cookie, 'x-csrf-token': actor.csrf } : {}),
  68  |     },
  69  |     body: JSON.stringify(body),
  70  |   });
  71  |   return { status: res.status, body: (await res.json().catch(() => null)) as { id?: string; error?: { code: string } } | null };
  72  | }
  73  | const version = (table: string, id: string) => Number(sql(`SELECT version FROM ${table} WHERE id = '${id}'`));
  74  | const tableId = (n: string) => sql(`SELECT id FROM restaurant_tables WHERE table_number = '${n}'`);
  75  | 
  76  | async function openVisit(waiter: Actor, table: string): Promise<string> {
  77  |   const waiterId = sql(`SELECT id FROM users WHERE login = 'waiter@ramanam.demo'`);
  78  |   const res = await call(waiter, '/staff/sessions', { tableId: tableId(table), guestCount: 2, primaryWaiterId: waiterId });
  79  |   expect(res.status, `open ${table}`).toBe(201);
  80  |   return res.body!.id!;
  81  | }
  82  | async function closeAndClean(waiter: Actor, visit: string, table: string) {
  83  |   const closed = await call(waiter, `/staff/sessions/${visit}/close`, { departureConfirmed: true, expectedVersion: version('dining_sessions', visit) });
  84  |   expect(closed.status, `close ${table}`).toBe(200);
  85  |   const clean = await call(waiter, `/staff/tables/${tableId(table)}/mark-clean`, { expectedVersion: version('restaurant_tables', tableId(table)) });
  86  |   expect(clean.status, `clean ${table}`).toBe(200);
  87  | }
  88  | /** The visit gets one dish of its own, so the cashier has a bill to check out. */
  89  | async function orderDirectly(waiter: Actor, visit: string) {
  90  |   const [id, pricing] = sql(`SELECT id || '|' || pricing_version FROM menu_items WHERE external_key = 'ram-item-rasam'`).split('|');
  91  |   const res = await call(waiter, `/staff/sessions/${visit}/pos-orders`, { items: [{ menuItemId: id, quantity: 1, expectedPricingVersion: Number(pricing) }] });
  92  |   expect(res.status).toBe(201);
  93  | }
  94  | const beginCheckout = async (visit: string) => {
  95  |   const cashier = await signIn('cashier');
  96  |   const res = await call(cashier, `/billing/sessions/${visit}/begin-checkout`, { expectedVersion: version('dining_sessions', visit) });
  97  |   expect(res.status, 'cashier begins checkout').toBeLessThan(300);
  98  | };
  99  | 
  100 | const confirm = (page: Page) => page.getByRole('button', { name: 'Confirm & send to kitchen' });
  101 | const blockedNotice = (page: Page, table: string) => page.getByText(new RegExp(`Table ${table} is no longer open for ordering`));
  102 | const line = (page: Page) => page.getByText('2 × Rasam', { exact: true });
  103 | 
  104 | /** A waiter opens Staff POS and builds an order of two Rasam. `choose` picks the table; otherwise the screen's own choice stands. */
  105 | async function buildOrder(page: Page, choose?: string) {
  106 |   await page.goto(`${BASE}/ops/login`);
  107 |   await page.getByLabel('Email').fill('waiter@ramanam.demo');
  108 |   await page.getByRole('textbox', { name: 'Password' }).fill(PASS);
  109 |   await page.getByRole('button', { name: 'Sign in' }).click();
  110 |   await expect(page.getByRole('button', { name: /^POS\b/ }).first()).toBeVisible();
  111 |   await page.getByRole('button', { name: /^POS\b/ }).first().click();
  112 |   if (choose) await page.locator('select').first().selectOption(choose);
  113 |   await page.getByLabel('Search POS menu').fill('Rasam');
  114 |   const add = page.getByRole('button', { name: 'Add Rasam to POS order' });
  115 |   await add.click();
  116 |   await add.click();
  117 |   await expect(line(page)).toBeVisible();
  118 |   await expect(confirm(page)).toBeEnabled();
  119 | }
  120 | /** Waits until the screen has reacted to the new floor, then presses Confirm if it is offered. Returns what was requested. */
  121 | async function reactThenPress(page: Page, reacted: () => Promise<boolean>) {
  122 |   const requests: string[] = [];
  123 |   page.on('request', (r) => { if (r.method() === 'POST' && r.url().endsWith('/pos-orders')) requests.push(r.url().split('/').at(-2)!); });
  124 |   await expect.poll(reacted, { timeout: 15_000 }).toBe(true);
  125 |   const before = database();
  126 |   const offered = await confirm(page).isEnabled();
  127 |   const shown = (await page.getByText(/· Active visit$/).textContent())?.trim();
  128 |   if (offered) {
  129 |     const answer = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/pos-orders'));
  130 |     await confirm(page).click();
  131 |     await answer;
  132 |   }
  133 |   return { offered, shown, requests, before, after: database() };
  134 | }
  135 | function record(name: string, value: unknown) {
  136 |   writeFileSync(path.join(REPORT, `${name}.json`), JSON.stringify(value, null, 2), 'utf8');
  137 | }
  138 | const blocked = (page: Page) => blockedNotice(page, 'T5').isVisible();
  139 | const movedTo = async (page: Page, table: string) =>
  140 |   (await page.getByText(new RegExp(`^Table ${table} · .* · Active visit$`)).isVisible()) && (await confirm(page).isEnabled());
  141 | 
  142 | test('@path1 checkout starts on the chosen table while another is open', async ({ page }) => {
  143 |   const waiter = await signIn('waiter');
  144 |   const t2 = await openVisit(waiter, 'T2');
  145 |   const t5 = await openVisit(waiter, 'T5');
  146 |   await orderDirectly(waiter, t5);
  147 |   await buildOrder(page, t5);
  148 |   await beginCheckout(t5);
  149 |   const run = await reactThenPress(page, async () => (await blocked(page)) || (await movedTo(page, 'T2')));
  150 |   await page.screenshot({ path: path.join(REPORT, 'path1.png'), fullPage: true });
  151 |   record('path1', { intendedVisit: t5, otherVisit: t2, ...run });
  152 |   expect(run.requests, 'no order leaves the browser').toEqual([]);
  153 |   expect(run.after, 'nothing is written anywhere').toEqual(run.before);
  154 |   await expect(blockedNotice(page, 'T5')).toBeVisible();
  155 |   await expect(confirm(page)).toBeDisabled();
  156 |   await expect(line(page)).toBeVisible();
  157 | });
  158 | 
  159 | test('@path2 no table was chosen and an earlier one opens', async ({ page }) => {
  160 |   const waiter = await signIn('waiter');
  161 |   const t5 = await openVisit(waiter, 'T5');
  162 |   await buildOrder(page);
  163 |   const t2 = await openVisit(waiter, 'T2');
```