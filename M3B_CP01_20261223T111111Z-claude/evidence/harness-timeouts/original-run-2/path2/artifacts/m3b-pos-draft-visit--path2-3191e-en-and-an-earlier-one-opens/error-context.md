# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3b\pos-draft-visit.spec.ts >> @path2 no table was chosen and an earlier one opens
- Location: tests\e2e\m3b\pos-draft-visit.spec.ts:159:1

# Error details

```
Error: the order goes to the table it was built for

expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 1

  Array [
-   "d41ad0d3-268e-40a1-9fc0-65a24b93d5d4",
+   "a71ddf29-cd6b-4735-8260-4b1f8bebabd3",
  ]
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
        - generic [ref=e52]:
          - status [ref=e53]:
            - generic [ref=e57]: POS order ORD-112958-618 for Table T2 confirmed and sent to kitchen.
          - generic [ref=e59]:
            - generic [ref=e60]:
              - heading "New table order" [level=2] [ref=e61]
              - paragraph [ref=e62]: Table T2 · Main Hall · Active visit
            - generic [ref=e63]:
              - text: Active table
              - combobox "Active table" [ref=e64]:
                - option "Table T2 (Main Hall)" [selected]
                - option "Table T5 (Main Hall)"
          - generic [ref=e65]:
            - generic [ref=e66]:
              - searchbox "Search POS menu" [ref=e67]: Rasam
              - generic [ref=e68]:
                - button "All" [ref=e69]
                - button "Soups" [ref=e70]
                - button "Starters" [ref=e71]
                - button "Traditional Idli" [ref=e72]
                - button "Rice Cakes" [ref=e73]
                - button "Dosa" [ref=e74]
                - button "Rava Dosa" [ref=e75]
                - button "Ayyoo Dosa" [ref=e76]
                - button "Vada" [ref=e77]
                - button "Uthappa" [ref=e78]
                - button "Sadam (Rice)" [ref=e79]
                - button "Parotta" [ref=e80]
                - button "Papadam" [ref=e81]
                - button "Anna Thoda Extraa" [ref=e82]
                - button "Dessertam" [ref=e83]
                - button "Authentic Beverages" [ref=e84]
                - button "Ayyoo Beverages" [ref=e85]
              - generic [ref=e86]:
                - generic [ref=e88]:
                  - generic [ref=e89]:
                    - paragraph [ref=e90]: Rasam
                    - generic [ref=e91]: ₹160
                  - button "Add Rasam to POS order" [ref=e93]: + Add
                - generic [ref=e95]:
                  - generic [ref=e96]:
                    - paragraph [ref=e97]: Rasam Idli
                    - generic [ref=e98]: ₹170
                  - button "Add Rasam Idli to POS order" [ref=e100]: + Add
                - generic [ref=e102]:
                  - generic [ref=e103]:
                    - paragraph [ref=e104]: Rasam Vada
                    - generic [ref=e105]: ₹180
                  - button "Add Rasam Vada to POS order" [ref=e107]: + Add
                - generic [ref=e109]:
                  - generic [ref=e110]:
                    - paragraph [ref=e111]: Steamed Rice with Rasam or Sambhar
                    - generic [ref=e112]: ₹180
                  - button "Add Steamed Rice with Rasam or Sambhar to POS order" [ref=e114]: + Add
            - generic [ref=e115]:
              - heading "Current order" [level=3] [ref=e116]
              - paragraph [ref=e117]: Table T2 · Authorized staff entry
              - status [ref=e119]:
                - generic [ref=e122]: Select dishes from the menu to build an order.
```

# Test source

```ts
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
  127 |   const shown = (await page.locator('h2:text-is("New table order") + p').textContent())?.trim();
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
  164 |   const run = await reactThenPress(page, async () => (await page.locator(`option[value="${t2}"]`).count()) === 1 && (await confirm(page).isEnabled()));
  165 |   await page.screenshot({ path: path.join(REPORT, 'path2.png'), fullPage: true });
  166 |   record('path2', { intendedVisit: t5, otherVisit: t2, ...run });
> 167 |   expect(run.requests, 'the order goes to the table it was built for').toEqual([t5]);
      |                                                                        ^ Error: the order goes to the table it was built for
  168 |   expect(run.after.visits[t2], 'the other table is untouched').toEqual(run.before.visits[t2]);
  169 |   // Two Rasam at 16000 paise, 2.5% CGST and 2.5% SGST: 32000 + 800 + 800.
  170 |   expect(run.after.visits[t5]).toMatchObject({ orders: 1, lines: 1, quantity: 2, tasks: 1, billLines: 1, billTotalMinor: '33600' });
  171 | });
  172 | 
  173 | for (const [tag, next] of [['@path3 the last visit closes and another table opens', 'T2'], ['@path3b the same table receives a new party', 'T5']] as const) {
  174 |   test(tag, async ({ page }) => {
  175 |     const waiter = await signIn('waiter');
  176 |     const t5 = await openVisit(waiter, 'T5');
  177 |     await buildOrder(page, t5);
  178 |     await closeAndClean(waiter, t5, 'T5');
  179 |     await expect.poll(async () => (await blocked(page)) || (await page.getByText(/No active OPEN dining sessions found/).isVisible())).toBe(true);
  180 |     const later = await openVisit(waiter, next);
  181 |     const run = await reactThenPress(page, async () =>
  182 |       (await page.locator(`option[value="${later}"]`).count()) === 1 && ((await blocked(page)) || (await confirm(page).isEnabled())));
  183 |     const name = tag.split(' ')[0]!.slice(1);
  184 |     await page.screenshot({ path: path.join(REPORT, `${name}.png`), fullPage: true });
  185 |     record(name, { intendedVisit: t5, laterVisit: later, ...run });
  186 |     expect(run.requests, 'no order leaves the browser').toEqual([]);
  187 |     expect(run.after, 'nothing is written anywhere').toEqual(run.before);
  188 |     await expect(blockedNotice(page, 'T5')).toBeVisible();
  189 |     await expect(line(page)).toBeVisible();
  190 |   });
  191 | }
  192 | 
  193 | test('@stale checkout starts but the screen has not heard yet', async ({ page }) => {
  194 |   const waiter = await signIn('waiter');
  195 |   await openVisit(waiter, 'T2');
  196 |   const t5 = await openVisit(waiter, 'T5');
  197 |   await orderDirectly(waiter, t5);
  198 |   await buildOrder(page, t5);
  199 |   let release!: () => void;
  200 |   const held = new Promise<void>((r) => { release = r; });
  201 |   await page.route('**/api/v1/staff/floor', async (route) => { await held; await route.continue(); });
  202 |   await beginCheckout(t5);
  203 |   const before = database();
  204 |   const answer = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/pos-orders'));
  205 |   await confirm(page).click();
  206 |   const refusal = await answer;
  207 |   const after = database();
  208 |   record('stale', { intendedVisit: t5, status: refusal.status(), before, after });
  209 |   expect(refusal.status()).toBe(409);
  210 |   expect(refusal.url()).toContain(t5);
  211 |   expect(after, 'the server refuses and writes nothing').toEqual(before);
  212 |   release();
  213 |   await expect(blockedNotice(page, 'T5')).toBeVisible();
  214 |   await expect(line(page)).toBeVisible();
  215 | });
  216 | 
  217 | test('@lost a committed order whose answer was lost stays with its visit', async ({ page }) => {
  218 |   const waiter = await signIn('waiter');
  219 |   const t2 = await openVisit(waiter, 'T2');
  220 |   const t5 = await openVisit(waiter, 'T5');
  221 |   await buildOrder(page, t5);
  222 |   await page.route('**/pos-orders', async (route) => { await route.fetch(); await route.abort('connectionreset'); }, { times: 1 });
  223 |   await confirm(page).click();
  224 |   await expect(page.getByText(/An order for this table was not confirmed/)).toBeVisible();
  225 |   const committed = database();
  226 |   expect(committed.visits[t5]).toMatchObject({ orders: 1, tasks: 1, billLines: 1, billTotalMinor: '33600' });
  227 |   await beginCheckout(t5);
  228 |   await expect(blockedNotice(page, 'T5')).toBeVisible();
  229 |   const posts: string[] = [];
  230 |   page.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/pos-orders')) posts.push(r.url().split('/api/v1')[1]!); });
  231 |   await page.getByRole('button', { name: 'Discard these dishes' }).click();
  232 |   await expect(page.getByText(/An order for this table was not confirmed/)).toBeVisible();
  233 |   await page.getByRole('button', { name: 'Check earlier order' }).click();
  234 |   await expect(page.getByText(/was received and is with the kitchen/)).toBeVisible();
  235 |   const after = database();
  236 |   record('lost', { intendedVisit: t5, otherVisit: t2, posts, committed, after });
  237 |   expect(posts, 'only the check is sent, for its own visit').toEqual([`/staff/sessions/${t5}/pos-orders/reconcile`]);
  238 |   expect({ ...after.visits[t5], status: 'OPEN' }).toEqual(committed.visits[t5]);
  239 |   expect(after.visits[t2]).toEqual(committed.visits[t2]);
  240 | });
  241 | 
  242 | test('@discard dishes are dropped only by choice and a new order starts clean', async ({ page }) => {
  243 |   const waiter = await signIn('waiter');
  244 |   const t2 = await openVisit(waiter, 'T2');
  245 |   const t5 = await openVisit(waiter, 'T5');
  246 |   await orderDirectly(waiter, t5);
  247 |   await buildOrder(page, t5);
  248 |   await beginCheckout(t5);
  249 |   await expect(blockedNotice(page, 'T5')).toBeVisible();
  250 |   const before = database();
  251 |   await page.getByRole('button', { name: 'Discard these dishes' }).click();
  252 |   await expect(line(page)).toHaveCount(0);
  253 |   expect(database(), 'discarding writes nothing').toEqual(before);
  254 |   await page.getByRole('button', { name: 'Add Rasam to POS order' }).click();
  255 |   await confirm(page).click();
  256 |   await expect(page.getByText(/for Table T2 confirmed/)).toBeVisible();
  257 |   const after = database();
  258 |   record('discard', { closedVisit: t5, newVisit: t2, before, after });
  259 |   // One Rasam: 16000 + 400 + 400.
  260 |   expect(after.visits[t2]).toMatchObject({ orders: 1, lines: 1, quantity: 1, tasks: 1, billLines: 1, billTotalMinor: '16800' });
  261 |   expect(after.visits[t5]).toEqual(before.visits[t5]);
  262 | });
  263 | 
  264 | test('@widths the notice and its action are reachable at every POS width', async ({ page }) => {
  265 |   const waiter = await signIn('waiter');
  266 |   await openVisit(waiter, 'T2');
  267 |   const t5 = await openVisit(waiter, 'T5');
```