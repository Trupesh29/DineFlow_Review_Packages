# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3b\pos-draft-visit.spec.ts >> @stale checkout starts but the screen has not heard yet
- Location: tests\e2e\m3b\pos-draft-visit.spec.ts:193:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText(/Table T5 is no longer open for ordering/)
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText(/Table T5 is no longer open for ordering/) with timeout 5000ms
  - waiting for getByText(/Table T5 is no longer open for ordering/)

```

```yaml
- complementary:
  - text: D DineFlow
  - paragraph: Waiter workspace
  - navigation "Waiter workspace navigation":
    - button "Live floor M2B"
    - button "Orders M2C"
    - button "POS"
    - button "Serving M2D"
    - button "Requests M2D"
  - paragraph: Ramanam
  - paragraph: Authentic South Indian
  - paragraph: Rahul Verma · WAITER
- banner:
  - paragraph: Ramanam · Waiter workspace
  - heading "Staff POS" [level=1]
  - text: Rahul Verma
  - button "Sign out"
- main:
  - paragraph: Direct table-locked order entry using authoritative restaurant pricing.
  - text: Authorized
  - status: Authenticated waiter workspace · Actor verified by server
  - alert: POS orders can only be created while the dining session is OPEN.
  - heading "New table order" [level=2]
  - paragraph: Table T2 · Main Hall · Active visit
  - text: Active table
  - combobox "Active table":
    - option "Table T2 (Main Hall)" [selected]
  - searchbox "Search POS menu": Rasam
  - button "All"
  - button "Soups"
  - button "Starters"
  - button "Traditional Idli"
  - button "Rice Cakes"
  - button "Dosa"
  - button "Rava Dosa"
  - button "Ayyoo Dosa"
  - button "Vada"
  - button "Uthappa"
  - button "Sadam (Rice)"
  - button "Parotta"
  - button "Papadam"
  - button "Anna Thoda Extraa"
  - button "Dessertam"
  - button "Authentic Beverages"
  - button "Ayyoo Beverages"
  - paragraph: Rasam
  - text: ₹160
  - button "Add Rasam to POS order": + Add
  - paragraph: Rasam Idli
  - text: ₹170
  - button "Add Rasam Idli to POS order": + Add
  - paragraph: Rasam Vada
  - text: ₹180
  - button "Add Rasam Vada to POS order": + Add
  - paragraph: Steamed Rice with Rasam or Sambhar
  - text: ₹180
  - button "Add Steamed Rice with Rasam or Sambhar to POS order": + Add
  - heading "Current order" [level=3]
  - paragraph: Table T2 · Authorized staff entry
  - paragraph: 2 × Rasam
  - text: ₹320
  - button "−"
  - button "+"
  - text: Food subtotal ₹320 Est. total incl. 5% demo tax ₹336
  - button "Confirm & send to kitchen"
  - paragraph: Authorized staff order entry. No guest credential is required.
```

# Test source

```ts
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
  164 |   const run = await reactThenPress(page, async () => (await page.locator(`option[value="${t2}"]`).count()) === 1 && (await confirm(page).isEnabled()));
  165 |   await page.screenshot({ path: path.join(REPORT, 'path2.png'), fullPage: true });
  166 |   record('path2', { intendedVisit: t5, otherVisit: t2, ...run });
  167 |   expect(run.requests, 'the order goes to the table it was built for').toEqual([t5]);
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
> 213 |   await expect(blockedNotice(page, 'T5')).toBeVisible();
      |                                           ^ Error: expect(locator).toBeVisible() failed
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
  268 |   await orderDirectly(waiter, t5);
  269 |   await buildOrder(page, t5);
  270 |   await beginCheckout(t5);
  271 |   const seen: Record<string, unknown> = {};
  272 |   for (const width of [320, 390, 768, 1024, 1440]) {
  273 |     await page.setViewportSize({ width, height: 844 });
  274 |     const discard = page.getByRole('button', { name: 'Discard these dishes' });
  275 |     for (const target of [blockedNotice(page, 'T5'), discard]) {
  276 |       await target.scrollIntoViewIfNeeded();
  277 |       await expect(target).toBeInViewport({ ratio: 1 });
  278 |     }
  279 |     await discard.click({ trial: true });
  280 |     await expect(confirm(page)).toBeDisabled();
  281 |     const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  282 |     await page.screenshot({ path: path.join(REPORT, `blocked-${width}.png`), fullPage: true });
  283 |     seen[width] = { overflow };
  284 |     expect(overflow, `no sideways scrolling at ${width}`).toBeLessThanOrEqual(0);
  285 |   }
  286 |   record('widths', seen);
  287 | });
  288 | 
  289 | test('@access only authorized staff may write a POS order, and only to an open visit', async () => {
  290 |   const waiter = await signIn('waiter');
  291 |   const t5 = await openVisit(waiter, 'T5');
  292 |   await orderDirectly(waiter, t5);
  293 |   const [id, pricing] = sql(`SELECT id || '|' || pricing_version FROM menu_items WHERE external_key = 'ram-item-rasam'`).split('|');
  294 |   const body = { items: [{ menuItemId: id, quantity: 1, expectedPricingVersion: Number(pricing) }] };
  295 |   const actors = { nobody: null, kitchen: await signIn('kitchen'), cashier: await signIn('cashier') };
  296 |   await beginCheckout(t5);
  297 |   const before = database();
  298 |   const results = {
  299 |     nobody: (await call(actors.nobody, `/staff/sessions/${t5}/pos-orders`, body)).status,
  300 |     kitchen: (await call(actors.kitchen, `/staff/sessions/${t5}/pos-orders`, body)).status,
  301 |     cashier: (await call(actors.cashier, `/staff/sessions/${t5}/pos-orders`, body)).status,
  302 |     waiterDuringCheckout: await call(waiter, `/staff/sessions/${t5}/pos-orders`, body),
  303 |   };
  304 |   const after = database();
  305 |   record('access', { results, before, after });
  306 |   expect(results).toMatchObject({ nobody: 401, kitchen: 403, cashier: 403, waiterDuringCheckout: { status: 409, body: { error: { code: 'SESSION_NOT_OPEN' } } } });
  307 |   expect(after).toEqual(before);
  308 | });
  309 | 
```