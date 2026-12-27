# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3f\menu-live.spec.ts >> @price MF-18: a new price shows on the phone and in the staff order by itself, is accepted by hand, and changes nothing that was ordered
- Location: tests\e2e\m3f\menu-live.spec.ts:48:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText('Rasam, note: less salt: ₹160 → ₹187')
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText('Rasam, note: less salt: ₹160 → ₹187') with timeout 5000ms
  - waiting for getByText('Rasam, note: less salt: ₹160 → ₹187')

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
  - region "Current order":
    - heading "Current order" [level=3]
    - paragraph: Table T2 · Authorized staff entry
    - paragraph: 2 × Rasam
    - text: ₹320
    - 'button "One less Rasam, note: less salt"': −
    - 'button "One more Rasam, note: less salt"': +
    - text: Note for Rasam
    - textbox "Note for Rasam": less salt
    - paragraph: A note is a request to the kitchen, not an allergy guarantee. If the guest has an allergy, speak to the kitchen before you send.
    - text: Food subtotal ₹320 Est. total incl. 5% demo tax ₹336
    - button "Confirm & send to kitchen"
    - paragraph: Authorized staff order entry. No guest credential is required.
```

# Test source

```ts
  1   | /** M3F CP16 (M3-SYNC-02, 03; M3-T08, T10, S14, S15, S21): open menus follow the menu, and every screen is right again after what it missed. */
  2   | import { expect, test, type Page, type WebSocketRoute } from '@playwright/test';
  3   | import {
  4   |   add, call, closeAndClean, confirm, expectNoProblems, hold, login, newPage, openCart, openPos, openVisit, orderRequests, phoneAt, picture, putInCart, record, signIn, sql,
  5   |   startOrdering, submitOrder, tableAddress, written, type Actor,
  6   | } from './support.ts';
  7   | 
  8   | const rasam = () => sql(`SELECT id FROM menu_items WHERE external_key = 'ram-item-rasam'`);
  9   | const versionOf = (id: string) => Number(sql(`SELECT version FROM menu_items WHERE id = '${id}'`));
  10  | const setPrice = async (owner: Actor, rupees: number) =>
  11  |   expect((await call(owner, `/admin/menu/items/${rasam()}`, { basePriceMinor: `${rupees}00`, expectedVersion: versionOf(rasam()) }, 'PATCH')).status).toBe(200);
  12  | const setAvailable = async (owner: Actor, available: boolean) =>
  13  |   expect((await call(owner, `/admin/menu/items/${rasam()}/availability`, { available, expectedVersion: versionOf(rasam()) })).status).toBe(200);
  14  | const pos = async (visit: string, quantity = 1) => {
  15  |   const version = Number(sql(`SELECT pricing_version FROM menu_items WHERE id = '${rasam()}'`));
  16  |   return call(await signIn('waiter'), `/staff/sessions/${visit}/pos-orders`, { items: [{ menuItemId: rasam(), quantity, expectedPricingVersion: version }] });
  17  | };
  18  | 
  19  | /** The live connection of a page in the test's hands: events can be kept, repeated, turned round, and the line can be cut. */
  20  | async function wire(page: Page) {
  21  |   const state = { keep: false, kept: [] as string[], cut: false, connects: 0 };
  22  |   let live: { page: WebSocketRoute; server: WebSocketRoute } | null = null;
  23  |   await page.routeWebSocket(/socket\.io/, (ws) => {
  24  |     if (state.cut) return void ws.close({ code: 1013 });
  25  |     state.connects += 1;
  26  |     const server = ws.connectToServer();
  27  |     live = { page: ws, server };
  28  |     ws.onMessage((m) => server.send(m));
  29  |     server.onMessage((m) => {
  30  |       if (state.keep && String(m).includes('df:invalidation')) state.kept.push(String(m));
  31  |       else ws.send(m);
  32  |     });
  33  |   });
  34  |   await page.route('**/socket.io/**', (route) => (state.cut ? route.abort() : route.fallback()));
  35  |   return {
  36  |     state,
  37  |     deliver: (frames: string[]) => frames.forEach((f) => live!.page.send(f)),
  38  |     async cut() {
  39  |       state.cut = true;
  40  |       await live!.server.close();
  41  |       await live!.page.close({ code: 1012 });
  42  |     },
  43  |     mend: () => { state.cut = false; },
  44  |   };
  45  | }
  46  | const guestPrice = (page: Page, rupees: number) => page.getByText(new RegExp(`₹${rupees}(\\.00)?$`)).first();
  47  | 
  48  | test('@price MF-18: a new price shows on the phone and in the staff order by itself, is accepted by hand, and changes nothing that was ordered', async ({ browser }) => {
  49  |   test.setTimeout(90_000);
  50  |   const owner = await signIn('owner');
  51  |   const waiter = await signIn('waiter');
  52  |   const visit = await openVisit(waiter, 'T2');
  53  |   expect((await pos(visit)).status).toBe(201);
  54  |   const before = written(visit);
  55  |   const guest = await phoneAt(browser, 'T2');
  56  |   await putInCart(guest, 'Rasam');
  57  |   await openCart(guest);
  58  |   const staff = await newPage(browser);
  59  |   await login(staff);
  60  |   await openPos(staff, visit);
  61  |   await add(staff, 'Rasam', 2);
  62  |   await staff.getByRole('button', { name: 'Add note for Rasam' }).click();
  63  |   await staff.getByRole('textbox', { name: 'Note for Rasam' }).fill('less salt');
  64  |   await staff.getByRole('textbox', { name: 'Note for Rasam' }).press('Enter');
  65  |   await expect(confirm(staff)).toBeEnabled();
  66  |   const sent = [...orderRequests(staff)];
  67  |   const loads = { guest: 0, staff: 0 };
  68  |   guest.on('load', () => (loads.guest += 1));
  69  |   staff.on('load', () => (loads.staff += 1));
  70  |   await setPrice(owner, 187);
> 71  |   await expect(staff.getByText('Rasam, note: less salt: ₹160 → ₹187')).toBeVisible();
      |                                                                        ^ Error: expect(locator).toBeVisible() failed
  72  |   await expect(staff.getByText('Food subtotal: ₹320 → ₹374')).toBeVisible();
  73  |   await expect(confirm(staff)).toBeDisabled();
  74  |   await expect(guest.getByText(/Menu pricing changed since you added items/)).toBeVisible();
  75  |   await expect(guestPrice(guest, 187)).toBeVisible();
  76  |   await picture(guest, 'price-guest');
  77  |   await picture(staff, 'price-staff');
  78  |   expect([loads, sent]).toEqual([{ guest: 0, staff: 0 }, []]);
  79  |   expect(written(visit), 'what was ordered keeps its price').toEqual(before);
  80  |   await staff.getByRole('button', { name: 'Use the new prices' }).click();
  81  |   await expect(confirm(staff)).toBeEnabled();
  82  |   await confirm(staff).click();
  83  |   await expect(staff.getByText(/confirmed and sent to kitchen/)).toBeVisible();
  84  |   // 16000 once and 18700 twice, with 2.5% and 2.5%.
  85  |   expect(written(visit)).toMatchObject({ orders: 2, quantity: 3, billTotalMinor: '56070' });
  86  |   await guest.getByRole('button', { name: /accept|updated price|use/i }).first().click();
  87  |   await submitOrder(guest).click();
  88  |   await expect(guest.getByText('PENDING').first()).toBeVisible();
  89  |   expect(sql(`SELECT quoted_unit_price_minor FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.source = 'QR'`)).toBe('18700');
  90  |   expectNoProblems();
  91  | });
  92  | 
  93  | test('@stale MF-19: a screen that heard nothing is refused by name; nothing is replaced', async ({ browser }) => {
  94  |   test.setTimeout(90_000);
  95  |   const owner = await signIn('owner');
  96  |   const visit = await openVisit(await signIn('waiter'), 'T2');
  97  |   const staff = await newPage(browser);
  98  |   const guest = await newPage(browser, 390, 844);
  99  |   const lines = [await wire(staff), await wire(guest)];
  100 |   await login(staff);
  101 |   await openPos(staff, visit);
  102 |   await guest.goto(tableAddress('T2'));
  103 |   await startOrdering(guest);
  104 |   await add(staff, 'Rasam');
  105 |   await expect(confirm(staff)).toBeEnabled();
  106 |   await putInCart(guest, 'Rasam');
  107 |   await openCart(guest);
  108 |   await expect(submitOrder(guest)).toBeEnabled();
  109 |   for (const l of lines) l.state.keep = true;
  110 |   for (const [change, words] of [[() => setPrice(owner, 187), /"?Rasam"? changed/], [() => setAvailable(owner, false), /Rasam/]] as const) {
  111 |     await change();
  112 |     await confirm(staff).click();
  113 |     await expect(staff.getByText(words).first()).toBeVisible();
  114 |     await submitOrder(guest).click();
  115 |     await expect(guest.getByText(words).first()).toBeVisible();
  116 |     expect(sql(`SELECT count(*) FROM orders`)).toBe('0');
  117 |     if (words.source.includes('changed')) {
  118 |       await staff.getByRole('button', { name: 'Use the new prices' }).click();
  119 |       await expect(confirm(staff)).toBeEnabled();
  120 |       await guest.getByRole('button', { name: /accept|updated price|use/i }).first().click();
  121 |       await expect(submitOrder(guest)).toBeEnabled();
  122 |     }
  123 |   }
  124 |   await picture(staff, 'stale-staff');
  125 |   await picture(guest, 'stale-guest');
  126 |   await expect(staff.getByText(/Sold out: Rasam/)).toBeVisible();
  127 |   expect(written(visit)).toMatchObject({ orders: 0, billTotalMinor: '0' });
  128 |   expectNoProblems();
  129 | });
  130 | 
  131 | test('@order MF-20: events that come late, twice or the wrong way round leave the newest price on both screens, ten times', async ({ browser }) => {
  132 |   test.setTimeout(150_000);
  133 |   const owner = await signIn('owner');
  134 |   const visit = await openVisit(await signIn('waiter'), 'T2');
  135 |   const staff = await newPage(browser);
  136 |   const guest = await newPage(browser, 390, 844);
  137 |   const lines = [await wire(staff), await wire(guest)];
  138 |   await login(staff);
  139 |   await openPos(staff, visit);
  140 |   await staff.getByLabel('Search POS menu').fill('Rasam');
  141 |   await guest.goto(tableAddress('T2'));
  142 |   await startOrdering(guest);
  143 |   await guest.getByPlaceholder(/Search/).first().fill('Rasam');
  144 |   for (let round = 1; round <= 10; round++) {
  145 |     for (const l of lines) Object.assign(l.state, { keep: true, kept: [] });
  146 |     await setPrice(owner, 200 + 2 * round);
  147 |     await setPrice(owner, 201 + 2 * round);
  148 |     for (const l of lines) await expect.poll(() => l.state.kept.length).toBeGreaterThanOrEqual(2);
  149 |     for (const l of lines) {
  150 |       l.state.keep = false;
  151 |       const [older, newer] = l.state.kept.slice(-2) as [string, string];
  152 |       l.deliver([newer, older, older, newer, older]);
  153 |     }
  154 |     for (const p of [staff, guest]) await expect(guestPrice(p, 201 + 2 * round), `round ${round}`).toBeVisible();
  155 |   }
  156 |   expectNoProblems();
  157 | });
  158 | 
  159 | test('@reconnect MF-21 M3-S14 M3-T10: what happened while the line was cut is on every screen once it is back, ten times', async ({ browser }) => {
  160 |   test.setTimeout(240_000);
  161 |   const owner = await signIn('owner');
  162 |   const waiterApi = await signIn('waiter');
  163 |   const visit = await openVisit(waiterApi, 'T2');
  164 |   const names = ['waiter', 'kitchen', 'cashier', 'manager', 'owner'] as const;
  165 |   const screens = {} as Record<(typeof names)[number] | 'guest' | 'floor', { page: Page; line: Awaited<ReturnType<typeof wire>> }>;
  166 |   for (const name of [...names, 'floor'] as const) {
  167 |     const page = await newPage(browser);
  168 |     screens[name] = { page, line: await wire(page) };
  169 |     await login(page, name === 'floor' ? 'waiter' : name);
  170 |   }
  171 |   const guest = await newPage(browser, 390, 844);
```