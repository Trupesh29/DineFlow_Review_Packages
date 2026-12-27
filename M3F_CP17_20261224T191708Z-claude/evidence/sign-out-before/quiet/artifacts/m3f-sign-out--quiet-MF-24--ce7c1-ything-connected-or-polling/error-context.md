# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3f\sign-out.spec.ts >> @quiet MF-24 M3-E-SEC-02: after the sign-out request no workspace asks for anything, connected or polling
- Location: tests\e2e\m3f\sign-out.spec.ts:28:1

# Error details

```
Error: expect(received).not.toMatch(expected)

Expected pattern: not /Rahul|Verma|Ramanam|Table T|Live floor|Billing|₹/
Received string:      "D
DineFlow

WAITER WORKSPACE

Live floor
Orders
M2C
POS
M2C
Serving
M2D
Requests
M2D

Ramanam

Authentic South Indian

Rahul Verma · WAITER

RAMANAM · WAITER WORKSPACE

Service workspace
Rahul Verma
Sign out

Live restaurant floor and dining-session activation.

Authorized
Authenticated waiter workspace · Actor verified by server

Available

7

Occupied

1

Cleaning

0

Disabled

0

Live floor

Restaurant tables and active visits

Refresh
Main Hall
T1
AVAILABLE

4 seats

T2
OCCUPIED

2 guests

T3
AVAILABLE

4 seats

T4
AVAILABLE

4 seats

T5
AVAILABLE

6 seats

Courtyard
T6
AVAILABLE

4 seats

T7
AVAILABLE

4 seats

T8
AVAILABLE

2 seats

Table T1

Main Hall · Capacity 4 seats

Number of guests
Primary waiter
Rahul Verma
Activate table
Only staff opens a visit. Permanent QR scans do not create a session."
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
        - button "Live floor" [ref=e11]
        - button "Orders M2C" [ref=e13]:
          - generic [ref=e14]: Orders
          - generic [ref=e15]: M2C
        - button "POS M2C" [ref=e16]:
          - generic [ref=e17]: POS
          - generic [ref=e18]: M2C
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
        - heading "Service workspace" [level=1] [ref=e33]
      - generic [ref=e34]:
        - generic [ref=e35]: Rahul Verma
        - button "Sign out" [active] [ref=e36]
    - main [ref=e40]:
      - generic [ref=e41]:
        - generic [ref=e42]:
          - generic [ref=e43]:
            - paragraph [ref=e44]: Live restaurant floor and dining-session activation.
            - generic [ref=e45]: Authorized
          - status [ref=e47]:
            - generic [ref=e51]: Authenticated waiter workspace · Actor verified by server
        - generic [ref=e52]:
          - generic [ref=e53]:
            - generic [ref=e54]:
              - paragraph [ref=e55]: Available
              - paragraph [ref=e56]: "7"
            - generic [ref=e57]:
              - paragraph [ref=e58]: Occupied
              - paragraph [ref=e59]: "1"
            - generic [ref=e60]:
              - paragraph [ref=e61]: Cleaning
              - paragraph [ref=e62]: "0"
            - generic [ref=e63]:
              - paragraph [ref=e64]: Disabled
              - paragraph [ref=e65]: "0"
          - generic [ref=e66]:
            - generic [ref=e67]:
              - generic [ref=e68]:
                - generic [ref=e69]:
                  - heading "Live floor" [level=2] [ref=e70]
                  - paragraph [ref=e71]: Restaurant tables and active visits
                - button "Refresh" [ref=e72]
              - generic [ref=e73]:
                - generic [ref=e74]:
                  - heading "Main Hall" [level=3] [ref=e75]
                  - generic [ref=e76]:
                    - button "T1 AVAILABLE 4 seats" [ref=e77]:
                      - generic [ref=e78]:
                        - generic [ref=e79]: T1
                        - generic [ref=e80]: AVAILABLE
                      - paragraph [ref=e81]: 4 seats
                    - button "T2 OCCUPIED 2 guests" [ref=e82]:
                      - generic [ref=e83]:
                        - generic [ref=e84]: T2
                        - generic [ref=e85]: OCCUPIED
                      - paragraph [ref=e86]: 2 guests
                    - button "T3 AVAILABLE 4 seats" [ref=e87]:
                      - generic [ref=e88]:
                        - generic [ref=e89]: T3
                        - generic [ref=e90]: AVAILABLE
                      - paragraph [ref=e91]: 4 seats
                    - button "T4 AVAILABLE 4 seats" [ref=e92]:
                      - generic [ref=e93]:
                        - generic [ref=e94]: T4
                        - generic [ref=e95]: AVAILABLE
                      - paragraph [ref=e96]: 4 seats
                    - button "T5 AVAILABLE 6 seats" [ref=e97]:
                      - generic [ref=e98]:
                        - generic [ref=e99]: T5
                        - generic [ref=e100]: AVAILABLE
                      - paragraph [ref=e101]: 6 seats
                - generic [ref=e102]:
                  - heading "Courtyard" [level=3] [ref=e103]
                  - generic [ref=e104]:
                    - button "T6 AVAILABLE 4 seats" [ref=e105]:
                      - generic [ref=e106]:
                        - generic [ref=e107]: T6
                        - generic [ref=e108]: AVAILABLE
                      - paragraph [ref=e109]: 4 seats
                    - button "T7 AVAILABLE 4 seats" [ref=e110]:
                      - generic [ref=e111]:
                        - generic [ref=e112]: T7
                        - generic [ref=e113]: AVAILABLE
                      - paragraph [ref=e114]: 4 seats
                    - button "T8 AVAILABLE 2 seats" [ref=e115]:
                      - generic [ref=e116]:
                        - generic [ref=e117]: T8
                        - generic [ref=e118]: AVAILABLE
                      - paragraph [ref=e119]: 2 seats
            - generic [ref=e120]:
              - heading "Table T1" [level=3] [ref=e121]
              - generic [ref=e122]:
                - paragraph [ref=e123]: Main Hall · Capacity 4 seats
                - generic [ref=e124]:
                  - generic [ref=e125]: Number of guests
                  - spinbutton "Number of guests" [ref=e126]: "2"
                - generic [ref=e127]:
                  - generic [ref=e128]: Primary waiter
                  - combobox "Primary waiter" [ref=e129]:
                    - option "Rahul Verma" [selected]
                - button "Activate table" [ref=e130]
                - status [ref=e131]:
                  - generic [ref=e134]: Only staff opens a visit. Permanent QR scans do not create a session.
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
> 43  |     expect(await p.page.locator('body').innerText()).not.toMatch(WORK);
      |                                                          ^ Error: expect(received).not.toMatch(expected)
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
  67  |       if (tab) await page.getByRole('button', { name: new RegExp(`^${tab.replace('&', '&')}`) }).first().click();
  68  |       await page.waitForTimeout(700); // connected
  69  |       const other = await cookieOf(page.context());
  70  |       expect((await call(other, '/auth/logout', undefined)).status).toBe(204);
  71  |       await expect(page.getByRole('button', { name: 'Sign in' }), `${role}, ${tab}`).toBeVisible({ timeout: 6_000 });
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
```