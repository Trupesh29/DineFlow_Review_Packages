# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3f\sign-out.spec.ts >> @orders MF-28: signing out before, during and after sending an order never makes two, and never forgets one
- Location: tests\e2e\m3f\sign-out.spec.ts:139:1

# Error details

```
Error: recorded only if it left

expect(received).toBe(expected) // Object.is equality

Expected: 1
Received: 0
```

# Page snapshot

```yaml
- main [ref=f3e3]:
  - generic [ref=f3e4]:
    - generic [ref=f3e5]:
      - generic [ref=f3e6]:
        - generic [ref=f3e7]:
          - generic [ref=f3e8]: D
          - generic [ref=f3e9]: DineFlow
        - heading "One connected restaurant." [level=1] [ref=f3e10]
        - paragraph [ref=f3e11]: Access your authorized operations workspace.
        - generic [ref=f3e12]:
          - generic [ref=f3e13]:
            - generic [ref=f3e14]: T01
            - paragraph [ref=f3e16]: Available
            - paragraph [ref=f3e17]: Available · 4 seats
          - generic [ref=f3e18]:
            - generic [ref=f3e19]: T02
            - paragraph [ref=f3e21]: Preparing
            - paragraph [ref=f3e22]: Occupied · 3 guests
          - generic [ref=f3e23]:
            - generic [ref=f3e24]: T03
            - paragraph [ref=f3e29]: Dining
            - paragraph [ref=f3e30]: Occupied · 3 guests
          - generic [ref=f3e31]:
            - generic [ref=f3e32]: T04
            - paragraph [ref=f3e34]: Available
            - paragraph [ref=f3e35]: Available · 6 seats
      - paragraph [ref=f3e36]: Illustrative product preview
    - generic [ref=f3e37]:
      - paragraph [ref=f3e38]: Staff Access
      - heading "Sign in to DineFlow" [level=2] [ref=f3e39]
      - paragraph [ref=f3e40]: Use your restaurant staff credentials.
      - generic [ref=f3e41]:
        - generic [ref=f3e42]:
          - generic [ref=f3e43]: Email
          - textbox "Email" [required] [ref=f3e44]:
            - /placeholder: staff@ramanam.demo
        - generic [ref=f3e45]:
          - generic [ref=f3e46]: Password
          - generic [ref=f3e47]:
            - textbox "Password" [required] [ref=f3e48]:
              - /placeholder: ••••••••
            - button "Show password" [ref=f3e49]
        - button "Sign in" [ref=f3e53]
      - paragraph [ref=f3e54]: Role home determined by server authorization.
```

# Test source

```ts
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
> 170 |     else expect(onRecord, 'recorded only if it left').toBe(requests.length - from);
      |                                                       ^ Error: recorded only if it left
  171 |     if (point !== 'same moment') expect(onRecord, point).toBe(1);
  172 |     await held?.release(); // after the sign-out: refused if it had not been stored
  173 |     await expect.poll(() => written(visit).orders).toBe(expected);
  174 |     await signInAgain(page, 'waiter');
  175 |     await openPos(page, visit);
  176 |     if ((await stored(page, SENT)).length > 0) {
  177 |       await page.getByRole('button', { name: 'Check earlier order' }).click();
  178 |       await expect(page.getByText(point === 'stored, no answer' ? /was received and is with the kitchen/ : /was not received and will not be placed/)).toBeVisible();
  179 |     }
  180 |     expect(await stored(page, SENT)).toEqual([]);
  181 |     expect(written(visit)).toMatchObject({ orders: expected, quantity: expected, tasks: expected, keys: expected });
  182 |     results.push(`${point}: ${requests.length - from} sent, ${onRecord} on record`);
  183 |   }
  184 |   record('orders', { results, written: written(visit) });
  185 |   expectNoProblems();
  186 | });
  187 | 
  188 | test('@payment MF-29: signing out while a payment is on its way: it is stored once, or not at all, and the bill says which', async ({ browser }) => {
  189 |   // The cashier's screen needs crypto.randomUUID, which plain HTTP does not have (CP12-F-03, a hosting item). Everything else here runs on both.
  190 |   test.skip(!/^https:|\/\/(127\.0\.0\.1|localhost)/.test(BASE), 'needs a secure address');
  191 |   test.setTimeout(150_000);
  192 |   const waiter = await signIn('waiter');
  193 |   const [kitchen, api] = [await signIn('kitchen'), await signIn('cashier')];
  194 |   const page = await newPage(browser);
  195 |   await login(page, 'cashier');
  196 |   const [menuItemId, version] = sql(`SELECT id || '|' || pricing_version FROM menu_items WHERE external_key = 'ram-item-rasam'`).split('|');
  197 |   for (const [i, table] of ['T2', 'T3', 'T4', 'T5'].entries()) {
  198 |     const arrives = i % 2 === 0;
  199 |     const visit = await openVisit(waiter, table);
  200 |     expect((await call(waiter, `/staff/sessions/${visit}/pos-orders`, { items: [{ menuItemId, quantity: 1, expectedPricingVersion: Number(version) }] })).status).toBe(201);
  201 |     const task = sql(`SELECT k.id FROM kitchen_tasks k JOIN order_items i ON i.id = k.order_item_id JOIN orders o ON o.id = i.order_id WHERE o.session_id = '${visit}'`);
  202 |     const at = () => Number(sql(`SELECT version FROM kitchen_tasks WHERE id = '${task}'`));
  203 |     expect((await call(kitchen, `/kitchen/tasks/${task}/start`, { expectedVersion: at() })).status).toBeLessThan(300);
  204 |     expect((await call(kitchen, `/kitchen/tasks/${task}/ready`, { expectedVersion: at() })).status).toBeLessThan(300);
  205 |     expect((await call(waiter, `/service/ready-items/${task}/serve`, { expectedVersion: at() })).status).toBeLessThan(300);
  206 |     expect((await call(api, `/billing/sessions/${visit}/begin-checkout`, { expectedVersion: Number(sql(`SELECT version FROM dining_sessions WHERE id = '${visit}'`)) })).status).toBe(201);
  207 |     const [bill, billVersion] = sql(`SELECT id || '|' || version FROM bills WHERE session_id = '${visit}'`).split('|');
  208 |     expect((await call(api, `/billing/bills/${bill}/finalize`, { expectedVersion: Number(billVersion) })).status).toBe(201);
  209 |     await page.getByRole('button', { name: `Select Table ${table} bill` }).first().click();
  210 |     await page.getByRole('button', { name: 'External UPI', exact: true }).click();
  211 |     await page.getByLabel(/I have verified full payment receipt/i).check();
  212 |     await page.getByRole('button', { name: /Record verified external payment/i }).click();
  213 |     const payment = await hold(page, '**/settle', arrives ? 'before the page' : 'before the server');
  214 |     await page.getByRole('button', { name: /Confirm & issue receipt/i }).click();
  215 |     await payment.arrived();
  216 |     await signOut(page).click();
  217 |     await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  218 |     await payment.release();
  219 |     const paid = () => sql(`SELECT count(*) FROM payments WHERE bill_id = '${bill}'`) + sql(`SELECT count(*) FROM receipts WHERE bill_id = '${bill}'`) + sql(`SELECT status FROM bills WHERE id = '${bill}'`);
  220 |     await page.waitForTimeout(300);
  221 |     expect(paid()).toBe(arrives ? '11SETTLED' : '00FINALIZED');
  222 |     await signInAgain(page, 'cashier');
  223 |     await page.waitForTimeout(300);
  224 |     expect(paid(), 'nothing is repeated by itself').toBe(arrives ? '11SETTLED' : '00FINALIZED');
  225 |     if (arrives) await page.getByRole('tab', { name: /^Transactions/ }).click();
  226 |     await expect(page.getByRole('button', { name: `Select Table ${table} bill` }).first()).toBeVisible();
  227 |     if (arrives) await expect(page.getByText(sql(`SELECT receipt_number FROM receipts WHERE bill_id = '${bill}'`)).first()).toBeVisible();
  228 |     await page.getByRole('tab', { name: /^Checkout queue/ }).click();
  229 |   }
  230 |   expectNoProblems();
  231 | });
  232 | 
  233 | test('@people MF-30: two tabs, a late answer, another person, and the Back button', async ({ browser }) => {
  234 |   test.setTimeout(120_000);
  235 |   const visit = await openVisit(await signIn('waiter'), 'T2');
  236 |   const page = await newPage(browser);
  237 |   const context = page.context();
  238 |   await login(page);
  239 |   const other = await context.newPage();
  240 |   await openPos(other, visit);
  241 |   for (let round = 1; round <= 3; round++) {
  242 |     await openPos(page, visit);
  243 |     await add(page, 'Rasam');
  244 |     await expect(dish(other, '1 × Rasam')).toBeVisible();
  245 |     // "Who is signed in?" is asked just before, and answered long after.
  246 |     const me = await hold(other, '**/auth/me', 'before the page', 'GET');
  247 |     await other.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  248 |     await signOut(page).click();
  249 |     for (const p of [page, other]) {
  250 |       await expect(p.getByRole('button', { name: 'Sign in' })).toBeVisible();
  251 |       expect(await stored(p, CART)).toEqual([]);
  252 |     }
  253 |     await me.release();
  254 |     await other.waitForTimeout(300);
  255 |     await expect(other.getByRole('button', { name: 'Sign in' })).toBeVisible();
  256 |     await page.goBack().catch(() => {});
  257 |     expect(await page.locator('body').innerText()).not.toMatch(/Rahul|Rasam|₹/);
  258 |     // Somebody else at the same tablet.
  259 |     await page.goto(`${BASE}/ops/login`);
  260 |     await signInAgain(page, 'manager');
  261 |     await other.reload();
  262 |     await expect(signOut(other)).toBeVisible();
  263 |     for (const p of [page, other]) expect(await p.locator('body').innerText()).not.toMatch(/Rahul Verma/);
  264 |     expect(await stored(page, CART)).toEqual([]);
  265 |     expect(activeSessions('manager')).toBe(1);
  266 |     await signOut(other).click();
  267 |     await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  268 |     await signInAgain(page, 'waiter');
  269 |     await other.goto(`${BASE}/ops/waiter`);
  270 |     await openPos(other, visit);
```