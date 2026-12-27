# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3f\sign-out.spec.ts >> @elsewhere MF-25 M3-E-SEC-03: ended elsewhere, every tab of every workspace goes to the sign-in page by itself
- Location: tests\e2e\m3f\sign-out.spec.ts:56:1

# Error details

```
Error: owner, Tables & QR

expect(locator).toBeVisible() failed

Locator: getByRole('button', { name: 'Sign in' })
Expected: visible
Timeout: 6000ms
Error: element(s) not found

Call log:
  - owner, Tables & QR getByRole('button', { name: 'Sign in' }) with timeout 6000ms
  - waiting for getByRole('button', { name: 'Sign in' })

```

```yaml
- complementary:
  - text: D DineFlow
  - paragraph: Owner & Manager workspace
  - navigation "Owner & Manager workspace navigation":
    - button "Tables & QR"
    - button "Menu catalog M2A"
    - button "Stations & Staff M2A"
    - button "Settings & Audit M2A"
    - button "Billing & Checkout M2E"
    - text: Restaurant Pulse M5 Analytics M6
  - paragraph: Ramanam
  - paragraph: Authentic South Indian
  - paragraph: Aarav Mehta · OWNER
- banner:
  - paragraph: Ramanam · Owner & Manager workspace
  - heading "Restaurant overview" [level=1]
  - text: Aarav Mehta
  - button "Sign out"
- main:
  - paragraph: Ramanam configuration · Tables, menu catalog, kitchen stations, and billing settings.
  - text: Authorized
  - status: Authenticated owner workspace · Actor verified by server
  - heading "Dining areas & physical tables" [level=2]
  - paragraph: 8 tables across 2 dining areas · Permanent QR locators (not proof of presence)
  - button "Print all QR codes (0)" [disabled]
  - heading "Main Hall" [level=3]
  - button "T1 AVAILABLE 4 seats":
    - text: T1 AVAILABLE
    - paragraph: 4 seats
  - button "T2 AVAILABLE 4 seats":
    - text: T2 AVAILABLE
    - paragraph: 4 seats
  - button "T3 AVAILABLE 4 seats":
    - text: T3 AVAILABLE
    - paragraph: 4 seats
  - button "T4 AVAILABLE 4 seats":
    - text: T4 AVAILABLE
    - paragraph: 4 seats
  - button "T5 AVAILABLE 6 seats":
    - text: T5 AVAILABLE
    - paragraph: 6 seats
  - heading "Courtyard" [level=3]
  - button "T6 AVAILABLE 4 seats":
    - text: T6 AVAILABLE
    - paragraph: 4 seats
  - button "T7 AVAILABLE 4 seats":
    - text: T7 AVAILABLE
    - paragraph: 4 seats
  - button "T8 AVAILABLE 2 seats":
    - text: T8 AVAILABLE
    - paragraph: 2 seats
  - heading "Add dining area or table" [level=3]
  - text: New dining area
  - textbox "New dining area":
    - /placeholder: e.g., Rooftop Terrace
  - button "Add dining area" [disabled]
  - text: New table
  - textbox "New table":
    - /placeholder: e.g., T9
  - spinbutton "New table capacity": "4"
  - combobox "Target dining area":
    - option "Main Hall" [selected]
    - option "Courtyard"
  - button "Add table" [disabled]
  - heading "Table T1" [level=3]
  - text: Permanent QR code
  - status: No guest address is configured, so there is no QR code to show. Set GUEST_PUBLIC_BASE_URL on the server and restart it.
  - text: Capacity (seats)
  - spinbutton "Capacity (seats)": "4"
  - button "Save"
  - button "Disable table"
  - button "Rotate QR"
```

# Test source

```ts
  1   | /**
  2   |  * M3F CP17 (M3-SEC-03; M3-E-SEC-02, M3-E-SEC-03; R04F-A13, M3F-N-01, N-02, N-03): signing out as people do it, and what the server and the
  3   |  * database then say. Also on a plain HTTP address. An account may sign in ten times a minute, which bounds the rounds of one run.
  4   |  */
  5   | import { expect, test, type BrowserContext, type Page } from '@playwright/test';
  6   | import {
  7   |   add, BASE, call, CART, confirm, dish, expectNoProblems, hold, login, newPage, openPos, openVisit, orderRequests, PASS, picture, record, seen, SENT, signIn, sql, stored, written,
  8   | } from './support.ts';
  9   | 
  10  | const NOTE = 'dineflow-sign-out-v1';
  11  | const signOut = (page: Page) => page.getByRole('button', { name: 'Sign out' }).first();
  12  | const notConfirmed = (page: Page) => page.getByRole('heading', { name: 'Sign-out is not confirmed' });
  13  | const activeSessions = (role: string) => Number(sql(`SELECT count(*) FROM staff_sessions s JOIN users u ON u.id = s.user_id WHERE u.login = '${role}@ramanam.demo' AND s.revoked_at IS NULL`));
  14  | /** Words that only a workspace shows. */
  15  | const WORK = /Rahul|Verma|Ramanam|Table T|Live floor|Billing|₹/;
  16  | const cookieOf = async (context: BrowserContext) => {
  17  |   const cookies = await context.cookies();
  18  |   return { cookie: cookies.map((c) => `${c.name}=${c.value}`).join('; '), csrf: decodeURIComponent(cookies.find((c) => c.name === 'df_csrf')?.value ?? '') };
  19  | };
  20  | async function signInAgain(page: Page, role: string) {
  21  |   await expect(page).toHaveURL(/\/ops\/login/);
  22  |   await page.getByLabel('Email').fill(`${role}@ramanam.demo`);
  23  |   await page.getByRole('textbox', { name: 'Password' }).fill(PASS);
  24  |   await page.getByRole('button', { name: 'Sign in' }).click();
  25  |   await expect(signOut(page)).toBeVisible();
  26  | }
  27  | 
  28  | test('@quiet MF-24 M3-E-SEC-02: after the sign-out request no workspace asks for anything, connected or polling', async ({ browser }) => {
  29  |   test.setTimeout(120_000);
  30  |   await openVisit(await signIn('waiter'), 'T2');
  31  |   const pages: Array<{ name: string; page: Page; log: string[]; answer: Awaited<ReturnType<typeof hold>> }> = [];
  32  |   for (const [role, live] of [['waiter', true], ['kitchen', true], ['cashier', true], ['manager', true], ['owner', true], ['waiter', false], ['kitchen', false], ['cashier', false]] as const) {
  33  |     const page = await newPage(browser);
  34  |     if (!live) await page.routeWebSocket(/socket\.io/, () => {}); // never answers: the screen asks every 15 seconds instead
  35  |     await login(page, role);
  36  |     await expect(signOut(page)).toBeVisible();
  37  |     pages.push({ name: `${role}${live ? '' : ', polling'}`, page, log: [], answer: await hold(page, '**/auth/logout', 'before the page') });
  38  |   }
  39  |   await pages[0]!.page.waitForTimeout(1_000);
  40  |   for (const p of pages) p.page.on('request', (r) => { if (r.url().includes('/api/') || r.url().includes('socket.io')) p.log.push(`${r.method()} ${new URL(r.url()).pathname}`); });
  41  |   for (const p of pages) {
  42  |     await signOut(p.page).click();
  43  |     expect(await p.page.locator('body').innerText()).not.toMatch(WORK);
  44  |   }
  45  |   await pages[0]!.page.waitForTimeout(17_000); // longer than any screen waits before it asks again
  46  |   for (const p of pages) expect(p.log, p.name).toEqual(['POST /api/v1/auth/logout']);
  47  |   for (const p of pages) await p.answer.release();
  48  |   for (const p of pages) await expect(p.page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  49  |   await pages[0]!.page.waitForTimeout(700);
  50  |   for (const p of pages) expect(p.log.filter((x) => x !== 'GET /api/v1/auth/me'), p.name).toEqual(['POST /api/v1/auth/logout']);
  51  |   record('quiet', Object.fromEntries(pages.map((p) => [p.name, p.log])));
  52  |   for (const role of ['waiter', 'kitchen', 'cashier', 'manager', 'owner']) expect(activeSessions(role), role).toBe(role === 'waiter' ? 1 : 0); // the waiter who opened the visit, elsewhere
  53  |   expectNoProblems();
  54  | });
  55  | 
  56  | test('@elsewhere MF-25 M3-E-SEC-03: ended elsewhere, every tab of every workspace goes to the sign-in page by itself', async ({ browser }) => {
  57  |   test.setTimeout(150_000);
  58  |   const TABS: Record<string, string[]> = {
  59  |     owner: ['Tables & QR', 'Menu catalog', 'Stations & Staff', 'Settings & Audit', 'Billing & Checkout'], manager: ['Billing & Checkout'], cashier: ['Checkout queue', 'Transactions'],
  60  |     waiter: ['Live floor', 'Orders', 'POS', 'Serving', 'Requests'], kitchen: [''],
  61  |   };
  62  |   const seenTabs: string[] = [];
  63  |   for (const [role, tabs] of Object.entries(TABS)) {
  64  |     for (const tab of tabs) {
  65  |       const page = await newPage(browser);
  66  |       await login(page, role);
  67  |       if (tab) await page.getByRole(role === 'cashier' ? 'tab' : 'button', { name: new RegExp(`^${tab}`) }).first().click();
  68  |       await page.waitForTimeout(700); // connected
  69  |       const other = await cookieOf(page.context());
  70  |       expect((await call(other, '/auth/logout', undefined)).status).toBe(204);
> 71  |       await expect(page.getByRole('button', { name: 'Sign in' }), `${role}, ${tab}`).toBeVisible({ timeout: 6_000 });
      |                                                                                      ^ Error: owner, Tables & QR
  72  |       expect(await page.locator('body').innerText()).not.toMatch(/Rahul|Verma|₹/);
  73  |       expect(await stored(page, NOTE), 'this was not a sign-out of this device').toEqual([]);
  74  |       seenTabs.push(`${role}: ${tab || 'station'}`);
  75  |       await page.context().close();
  76  |     }
  77  |   }
  78  |   record('elsewhere', seenTabs);
  79  |   expect(seenTabs).toHaveLength(14);
  80  | });
  81  | 
  82  | for (const [name, sabotage, confirmedBy] of [
  83  |   ['the request never reaches the server', (page: Page) => page.route('**/auth/**', (r) => r.abort()), 'nobody'],
  84  |   ['the server fails', (page: Page) => page.route('**/auth/logout', (r) => r.fulfill({ status: 500, json: { error: { code: 'INTERNAL_ERROR', message: 'x' } } })), 'nobody'],
  85  |   ['the server did it, but its answer is lost', (page: Page) => page.route('**/auth/logout', async (r) => { await r.fetch(); await r.abort(); }), 'the server'],
  86  | ] as const) {
  87  |   const tag = confirmedBy === 'the server' ? '@answer' : name.startsWith('the request') ? '@failed' : '@broken';
  88  |   test(`${tag} MF-26, MF-27: ${name}`, async ({ browser }) => {
  89  |     const page = await newPage(browser);
  90  |     const context = page.context();
  91  |     const visit = await openVisit(await signIn('waiter'), 'T2');
  92  |     await login(page);
  93  |     await openPos(page, visit);
  94  |     await add(page, 'Rasam');
  95  |     await expect(dish(page, '1 × Rasam')).toBeVisible();
  96  |     const before = activeSessions('waiter');
  97  |     const old = await cookieOf(context);
  98  |     await sabotage(page);
  99  |     await signOut(page).click();
  100 |     if (confirmedBy === 'the server') {
  101 |       await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  102 |       expect(activeSessions('waiter')).toBe(before - 1);
  103 |     } else {
  104 |       await expect(notConfirmed(page)).toBeVisible();
  105 |       await picture(page, `${tag.slice(1)}-not-confirmed`);
  106 |       expect(activeSessions('waiter'), 'the server still counts it').toBe(before);
  107 |       expect(await stored(page, CART), 'unsent dishes wait').toHaveLength(1);
  108 |       // Reloaded, opened at another address, opened in a new tab, always without the server: never a workspace.
  109 |       await context.route('**/auth/**', (r) => r.abort());
  110 |       for (const open of [() => page.reload(), () => page.goto(`${BASE}/ops/waiter`), () => page.goto(`${BASE}/ops/login`)]) {
  111 |         await open();
  112 |         await expect(notConfirmed(page)).toBeVisible();
  113 |         expect(await page.locator('body').innerText()).not.toMatch(WORK);
  114 |       }
  115 |       const tab = await context.newPage();
  116 |       await tab.goto(`${BASE}/ops/waiter`);
  117 |       await expect(notConfirmed(tab)).toBeVisible();
  118 |       await expect(tab.getByRole('button')).toHaveText(['Try again']);
  119 |       expect(JSON.stringify(await stored(page, NOTE))).toMatch(/^\[\["dineflow-sign-out-v1","[0-9a-f]{32}\|\d+"\]\]$/);
  120 |       // The server is there again. One tab asks, both open the sign-in page.
  121 |       await context.unroute('**/auth/**');
  122 |       await page.unroute('**/auth/**');
  123 |       await page.unroute('**/auth/logout');
  124 |       await tab.getByRole('button', { name: 'Try again' }).click();
  125 |       for (const p of [tab, page]) await expect(p.getByRole('button', { name: 'Sign in' })).toBeVisible();
  126 |       expect(activeSessions('waiter')).toBe(before - 1);
  127 |     }
  128 |     expect([await stored(page, NOTE), await stored(page, CART)]).toEqual([[], []]);
  129 |     expect((await context.cookies()).filter((c) => c.name.startsWith('df_')).length, 'cookies of the sign-in').toBeLessThanOrEqual(confirmedBy === 'the server' ? 2 : 0);
  130 |     const again = await fetch(`${BASE}/api/v1/staff/floor`, { headers: { cookie: old.cookie } });
  131 |     expect(again.status, 'the old cookie opens nothing').toBe(401);
  132 |     await page.goto(`${BASE}/ops/waiter`);
  133 |     await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  134 |     seen.problems = seen.problems.filter((x) => !x.includes('/auth/logout'));
  135 |     expectNoProblems();
  136 |   });
  137 | }
  138 | 
  139 | test('@orders MF-28: signing out before, during and after sending an order never makes two, and never forgets one', async ({ browser }) => {
  140 |   test.setTimeout(180_000);
  141 |   const visit = await openVisit(await signIn('waiter'), 'T2');
  142 |   const page = await newPage(browser);
  143 |   const requests = orderRequests(page);
  144 |   await login(page);
  145 |   const results: string[] = [];
  146 |   let expected = 0;
  147 |   for (let round = 0; round < 6; round++) {
  148 |     const point = (['same moment', 'on its way', 'stored, no answer'] as const)[round % 3]!;
  149 |     await openPos(page, visit);
  150 |     await add(page, 'Rasam');
  151 |     await expect(confirm(page)).toBeEnabled();
  152 |     const from = requests.length;
  153 |     let held: Awaited<ReturnType<typeof hold>> | null = null;
  154 |     if (point === 'same moment') {
  155 |       await page.evaluate(() => {
  156 |         const press = (text: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.includes(text))!.click();
  157 |         press('Confirm & send to kitchen');
  158 |         press('Sign out');
  159 |       });
  160 |     } else {
  161 |       held = await hold(page, '**/pos-orders', point === 'on its way' ? 'before the server' : 'before the page');
  162 |       await confirm(page).click();
  163 |       await held.arrived();
  164 |       await signOut(page).click();
  165 |     }
  166 |     await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  167 |     expect(await stored(page, CART), 'nothing unsent stays').toEqual([]);
  168 |     const onRecord = (await stored(page, SENT)).length;
  169 |     if (point === 'stored, no answer') expected += 1;
  170 |     else expect(onRecord, 'recorded only if it left').toBe(requests.length - from);
  171 |     if (point !== 'same moment') expect(onRecord, point).toBe(1);
```