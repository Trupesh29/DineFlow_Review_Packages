# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3d\guest-visit.spec.ts >> @menu menu, photos, service, bill and receipt of one visit
- Location: tests\e2e\m3d\guest-visit.spec.ts:248:1

# Error details

```
Error: page errors, console errors and server errors

expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 3

- Array []
+ Array [
+   "Failed to load resource: the server responded with a status of 409 (Conflict)",
+ ]
```

# Page snapshot

```yaml
- main [ref=e3]:
  - generic [ref=e4]:
    - generic [ref=e5]:
      - paragraph [ref=e6]: WELCOME TO
      - heading "Ramanam" [level=1] [ref=e7]
      - paragraph [ref=e8]: Authentic South Indian
      - paragraph [ref=e9]: Table T5 · Main Hall
    - status [ref=e11]:
      - generic [ref=e15]: Payment recorded and receipt available. Food ordering for this visit is closed.
    - generic [ref=e16]:
      - button "Menu" [ref=e17]
      - button "Orders (1)" [ref=e18]
      - button "Service" [ref=e19]
      - button "Bill" [active] [ref=e20]
    - generic [ref=e23]:
      - generic [ref=e24]:
        - paragraph [ref=e28]: Payment recorded
        - paragraph [ref=e29]: ₹168.00
        - paragraph [ref=e30]: Paid by cash
      - generic [ref=e31]:
        - generic [ref=e32]:
          - paragraph [ref=e33]: Ramanam
          - paragraph [ref=e34]: Table T5 · Receipt RCP-20261224-5D62E4
        - generic [ref=e36]:
          - generic [ref=e37]: 1 × Rasam
          - generic [ref=e38]: ₹160.00
        - generic [ref=e39]:
          - generic [ref=e40]:
            - generic [ref=e41]: Food subtotal
            - generic [ref=e42]: ₹160.00
          - generic [ref=e43]:
            - generic [ref=e44]: Demo tax (5.0%)
            - generic [ref=e45]: ₹8.00
          - generic [ref=e46]:
            - generic [ref=e47]: Paid
            - generic [ref=e48]: ₹168.00
          - generic [ref=e49]:
            - generic [ref=e50]: Cash tender
            - generic [ref=e51]: ₹200.00
          - generic [ref=e52]:
            - generic [ref=e53]: Change
            - generic [ref=e54]: ₹32.00
        - button "Print / save receipt" [ref=e56]
      - paragraph [ref=e57]: Non-fiscal academic demonstration receipt — not a statutory tax invoice.
    - generic [ref=e58]: Menu prices exclude 5% demo tax.
```

# Test source

```ts
  1   | /**
  2   |  * M3D on the real screens, from the phone to the cashier. Every test needs its own fresh, disposable, seeded database.
  3   |  */
  4   | import { execFileSync } from 'node:child_process';
  5   | import path from 'node:path';
  6   | import { expect, test, type Browser, type Page } from '@playwright/test';
  7   | 
  8   | const need = (name: string) => {
  9   |   const value = process.env[name];
  10  |   if (!value) throw new Error(`${name} is required for the M3D suite`);
  11  |   return value;
  12  | };
  13  | const BASE = need('BASE_URL');
  14  | const CONTAINER = need('M3B_DB_CONTAINER');
  15  | const DB = need('VERIFY_DB_NAME');
  16  | const PASS = need('DEMO_STAFF_PASSWORD');
  17  | const REPORT = need('M3B_REPORT_DIR');
  18  | if (!/^dineflow-m3b-[a-z0-9-]+$/.test(CONTAINER) || !/^dineflow_verify_m3b_[a-z0-9_]+$/.test(DB)) {
  19  |   throw new Error('The M3D suite only runs against its own disposable database');
  20  | }
  21  | const psql = (statement: string) =>
  22  |   execFileSync('docker', ['exec', CONTAINER, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', 'dineflow', '-d', DB, '-c', statement], { encoding: 'utf8' }).trim();
  23  | const sql = (query: string) => psql(`BEGIN TRANSACTION READ ONLY; ${query}; COMMIT;`);
  24  | 
  25  | const problems: string[] = [];
  26  | let table: { id: string; qr: string };
  27  | 
  28  | test.beforeEach(async () => {
  29  |   problems.length = 0;
  30  |   const [id, qr] = sql(`SELECT id || '|' || qr_identifier FROM restaurant_tables WHERE table_number = 'T5'`).split('|');
  31  |   table = { id: id!, qr: qr! };
  32  |   const login = await fetch(`${BASE}/api/v1/auth/login`, {
  33  |     method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ login: 'waiter@ramanam.demo', password: PASS }),
  34  |   });
  35  |   const cookies = login.headers.getSetCookie().map((c) => c.split(';')[0]!);
  36  |   const opened = await fetch(`${BASE}/api/v1/staff/sessions`, {
  37  |     method: 'POST',
  38  |     headers: {
  39  |       'content-type': 'application/json', origin: BASE, cookie: cookies.join('; '), 'idempotency-key': crypto.randomUUID(),
  40  |       'x-csrf-token': decodeURIComponent(cookies.find((c) => c.startsWith('df_csrf='))!.slice(8)),
  41  |     },
  42  |     body: JSON.stringify({ tableId: table.id, guestCount: 2, primaryWaiterId: sql(`SELECT id FROM users WHERE login = 'waiter@ramanam.demo'`) }),
  43  |   });
  44  |   expect(opened.status).toBe(201);
  45  | });
> 46  | test.afterEach(() => expect(problems, 'page errors, console errors and server errors').toEqual([]));
      |                                                                                        ^ Error: page errors, console errors and server errors
  47  | 
  48  | async function newPage(browser: Browser, width: number) {
  49  |   const context = await browser.newContext({ viewport: { width, height: 900 } });
  50  |   const page = await context.newPage();
  51  |   context.on('weberror', (e) => problems.push(e.error().message));
  52  |   context.on('response', (r) => r.status() >= 500 && problems.push(`${r.status()} ${r.url()}`));
  53  |   // A page asks once who is signed in; the browser itself logs that 401.
  54  |   page.on('console', (m) => m.type() === 'error' && !/status of 401/.test(m.text()) && problems.push(m.text()));
  55  |   return page;
  56  | }
  57  | async function staff(browser: Browser, role: string, width = 1280) {
  58  |   const page = await newPage(browser, width);
  59  |   await page.goto(`${BASE}/ops/login`);
  60  |   await page.getByLabel('Email').fill(`${role}@ramanam.demo`);
  61  |   await page.getByRole('textbox', { name: 'Password' }).fill(PASS);
  62  |   await page.getByRole('button', { name: 'Sign in' }).click();
  63  |   await expect(page.getByRole('button', { name: 'Sign in' })).toHaveCount(0);
  64  |   return page;
  65  | }
  66  | async function phone(browser: Browser, width = 375) {
  67  |   const page = await newPage(browser, width);
  68  |   await page.goto(`${BASE}/guest/table/${table.qr}`);
  69  |   await page.getByRole('button', { name: 'Start Ordering' }).first().click();
  70  |   await expect(page.getByText(/Verified table access active/).first()).toBeVisible();
  71  |   return page;
  72  | }
  73  | async function add(page: Page, dish: string) {
  74  |   await page.getByPlaceholder(/Search/).first().fill(dish);
  75  |   await page.getByRole('button', { name: `Customize and add ${dish}`, exact: true }).click();
  76  |   await page.getByRole('button', { name: /Add to order/ }).click();
  77  | }
  78  | const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  79  | const shot = (page: Page, name: string) => page.screenshot({ path: path.join(REPORT, `${name}.png`), fullPage: true });
  80  | 
  81  | test('@number one order number, the same on the phone and on every staff screen, also with more than six digits', async ({ browser }) => {
  82  |   test.setTimeout(90_000);
  83  |   psql(`SELECT setval('public.order_display_number_seq', 1234566)`); // this disposable database only, and only forward
  84  |   const number = 'ORD-1234567';
  85  |   const guest = await phone(browser);
  86  |   await add(guest, 'Rasam');
  87  |   await guest.getByRole('button', { name: /View cart/ }).click();
  88  |   await guest.getByRole('button', { name: /Submit order/ }).click();
  89  |   await expect(guest.getByText('PENDING').first()).toBeVisible();
  90  |   await expect(guest.getByText(new RegExp(`${number}\\b`)).first()).toBeVisible();
  91  |   expect(sql(`SELECT display_number FROM orders`)).toBe(number);
  92  |   expect(await fits(guest)).toBe(true);
  93  | 
  94  |   const waiter = await staff(browser, 'waiter', 375);
  95  |   await waiter.getByRole('button', { name: /^Orders\b/ }).first().click();
  96  |   await expect(waiter.getByText(new RegExp(`QR order · ${number}\\b`))).toBeVisible();
  97  |   expect(await fits(waiter)).toBe(true);
  98  |   await waiter.getByRole('button', { name: 'Accept order', exact: true }).click();
  99  |   await expect(waiter.getByText(new RegExp(`Order ${number} for Table T5 accepted`))).toBeVisible();
  100 | 
  101 |   const kitchen = await staff(browser, 'kitchen', 768);
  102 |   await kitchen.getByRole('tab', { name: sql(`SELECT s.name FROM menu_items i JOIN kitchen_stations s ON s.id = i.station_id WHERE i.name = 'Rasam'`) }).click();
  103 |   await expect(kitchen.getByText(number, { exact: true })).toBeVisible();
  104 |   await kitchen.getByRole('button', { name: 'Start preparing' }).click();
  105 |   await kitchen.getByRole('button', { name: 'Mark ready' }).click();
  106 |   expect(await fits(kitchen)).toBe(true);
  107 |   await shot(kitchen, 'number-kitchen');
  108 | 
  109 |   await waiter.getByRole('button', { name: /^Serving\b/ }).first().click();
  110 |   await expect(waiter.getByText(new RegExp(`${number} ·`))).toBeVisible();
  111 |   await waiter.getByRole('button', { name: 'Mark served' }).click();
  112 |   const cashier = await staff(browser, 'cashier');
  113 |   await cashier.getByRole('button', { name: 'Select Table T5 bill' }).first().click();
  114 |   await expect(cashier.getByText(new RegExp(`${number} · .* · Served`))).toBeVisible();
  115 |   await shot(cashier, 'number-cashier');
  116 |   await expect(guest.getByText('ACCEPTED').first()).toBeVisible();
  117 |   expect(sql(`SELECT total_minor FROM bills`)).toBe('16800');
  118 | });
  119 | 
  120 | const NOTICE = /A note is a request to the kitchen, not an allergy guarantee/;
  121 | const station = (dish: string) => sql(`SELECT s.name FROM menu_items i JOIN kitchen_stations s ON s.id = i.station_id WHERE i.name = '${dish}'`);
  122 | 
  123 | test('@notes a note goes from the phone to the right station only, as plain text, and the guest can read it back', async ({ browser }) => {
  124 |   test.setTimeout(90_000);
  125 |   const markup = '<img src=x onerror="document.title=1"> less salt';
  126 |   const guest = await phone(browser);
  127 |   const title = await guest.title();
  128 |   const write = async (dish: string, note: string) => {
  129 |     await guest.getByPlaceholder(/Search/).first().fill(dish);
  130 |     await guest.getByRole('button', { name: `Customize and add ${dish}`, exact: true }).click();
  131 |     const field = guest.getByLabel(/Kitchen note/);
  132 |     await expect(field).toHaveAccessibleDescription(NOTICE);
  133 |     await expect(guest.getByText(NOTICE)).toBeVisible();
  134 |     await field.fill(note);
  135 |     return field;
  136 |   };
  137 |   const field = await write('Rasam', 'x'.repeat(300));
  138 |   await expect(field).toHaveValue('x'.repeat(240));
  139 |   await field.fill(`  ${markup}  `);
  140 |   await shot(guest, 'notes-field-375');
  141 |   await field.press('Tab');
  142 |   await guest.getByRole('button', { name: /Add to order/ }).click();
  143 |   await write('Rasam', 'no garlic');
  144 |   await guest.getByRole('button', { name: /Add to order/ }).click();
  145 |   await write('Plain Dosa', 'क्‍रिस्पी, crisp');
  146 |   await guest.getByRole('button', { name: /Add to order/ }).click();
```