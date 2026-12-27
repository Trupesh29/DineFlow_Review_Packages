# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3f\menu-live.spec.ts >> @price MF-18: a new price shows on the phone and in the staff order by itself, is accepted by hand, and changes nothing that was ordered
- Location: tests\e2e\m3f\menu-live.spec.ts:58:1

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
  14  | let waiterAccount: Actor | null = null;
  15  | const pos = async (visit: string, quantity = 1) => {
  16  |   waiterAccount ??= await signIn('waiter');
  17  |   const version = Number(sql(`SELECT pricing_version FROM menu_items WHERE id = '${rasam()}'`));
  18  |   return call(waiterAccount, `/staff/sessions/${visit}/pos-orders`, { items: [{ menuItemId: rasam(), quantity, expectedPricingVersion: version }] });
  19  | };
  20  | 
  21  | /** The live connection of a page in the test's hands: events can be kept, repeated, turned round, and the line can be cut. */
  22  | async function wire(page: Page) {
  23  |   const state = { keep: false, kept: [] as string[], connects: 0 };
  24  |   let live: { page: WebSocketRoute; server: WebSocketRoute } | null = null;
  25  |   // Without a network a new connection fails at once. Playwright cannot refuse one, so the page then dials a port where nobody listens.
  26  |   await page.addInitScript(() => {
  27  |     const Real = window.WebSocket;
  28  |     window.WebSocket = class extends Real {
  29  |       constructor(url: string | URL, protocols?: string | string[]) {
  30  |         super((window as { lineCut?: boolean }).lineCut ? 'ws://127.0.0.1:9/' : url, protocols);
  31  |       }
  32  |     };
  33  |   });
  34  |   const cutNow = (cut: boolean) => page.evaluate((c) => { (window as { lineCut?: boolean }).lineCut = c; }, cut);
  35  |   await page.routeWebSocket(/socket\.io/, (ws) => {
  36  |     state.connects += 1;
  37  |     const server = ws.connectToServer();
  38  |     live = { page: ws, server };
  39  |     ws.onMessage((m) => server.send(m));
  40  |     server.onMessage((m) => {
  41  |       if (state.keep && String(m).includes('df:invalidation')) state.kept.push(String(m));
  42  |       else ws.send(m);
  43  |     });
  44  |   });
  45  |   return {
  46  |     state,
  47  |     deliver: (frames: string[]) => frames.forEach((f) => live!.page.send(f)),
  48  |     async cut() {
  49  |       await cutNow(true);
  50  |       await live!.server.close();
  51  |       await live!.page.close({ code: 1012 });
  52  |     },
  53  |     mend: () => cutNow(false),
  54  |   };
  55  | }
  56  | const guestPrice = (page: Page, rupees: number) => page.getByText(new RegExp(`₹${rupees}(\\.00)?$`)).first();
  57  | 
  58  | test('@price MF-18: a new price shows on the phone and in the staff order by itself, is accepted by hand, and changes nothing that was ordered', async ({ browser }) => {
  59  |   test.setTimeout(90_000);
  60  |   const owner = await signIn('owner');
  61  |   const waiter = await signIn('waiter');
  62  |   const visit = await openVisit(waiter, 'T2');
  63  |   expect((await pos(visit)).status).toBe(201);
  64  |   const before = written(visit);
  65  |   const guest = await phoneAt(browser, 'T2');
  66  |   await putInCart(guest, 'Rasam');
  67  |   await openCart(guest);
  68  |   const staff = await newPage(browser);
  69  |   await login(staff);
  70  |   await openPos(staff, visit);
  71  |   await add(staff, 'Rasam', 2);
  72  |   await staff.getByRole('button', { name: 'Add note for Rasam' }).click();
  73  |   await staff.getByRole('textbox', { name: 'Note for Rasam' }).fill('less salt');
  74  |   await staff.getByRole('textbox', { name: 'Note for Rasam' }).press('Enter');
  75  |   await expect(confirm(staff)).toBeEnabled();
  76  |   const sent = [...orderRequests(staff)];
  77  |   const loads = { guest: 0, staff: 0 };
  78  |   guest.on('load', () => (loads.guest += 1));
  79  |   staff.on('load', () => (loads.staff += 1));
  80  |   await setPrice(owner, 187);
> 81  |   await expect(staff.getByText('Rasam, note: less salt: ₹160 → ₹187')).toBeVisible();
      |                                                                        ^ Error: expect(locator).toBeVisible() failed
  82  |   await expect(staff.getByText('Food subtotal: ₹320 → ₹374')).toBeVisible();
  83  |   await expect(confirm(staff)).toBeDisabled();
  84  |   await expect(guest.getByText(/Menu pricing changed since you added items/)).toBeVisible();
  85  |   await expect(guestPrice(guest, 187)).toBeVisible();
  86  |   await picture(guest, 'price-guest');
  87  |   await picture(staff, 'price-staff');
  88  |   expect([loads, sent]).toEqual([{ guest: 0, staff: 0 }, []]);
  89  |   expect(written(visit), 'what was ordered keeps its price').toEqual(before);
  90  |   await staff.getByRole('button', { name: 'Use the new prices' }).click();
  91  |   await expect(confirm(staff)).toBeEnabled();
  92  |   await confirm(staff).click();
  93  |   await expect(staff.getByText(/confirmed and sent to kitchen/)).toBeVisible();
  94  |   // 16000 once and 18700 twice, with 2.5% and 2.5%.
  95  |   expect(written(visit)).toMatchObject({ orders: 2, quantity: 3, billTotalMinor: '56070' });
  96  |   await guest.getByRole('button', { name: /accept|updated price|use/i }).first().click();
  97  |   await submitOrder(guest).click();
  98  |   await expect(guest.getByText('PENDING').first()).toBeVisible();
  99  |   expect(sql(`SELECT quoted_unit_price_minor FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.source = 'QR'`)).toBe('18700');
  100 |   expectNoProblems();
  101 | });
  102 | 
  103 | test('@stale MF-19: a screen that heard nothing is refused by name; nothing is replaced', async ({ browser }) => {
  104 |   test.setTimeout(90_000);
  105 |   const owner = await signIn('owner');
  106 |   const visit = await openVisit(await signIn('waiter'), 'T2');
  107 |   const staff = await newPage(browser);
  108 |   const guest = await newPage(browser, 390, 844);
  109 |   const lines = [await wire(staff), await wire(guest)];
  110 |   await login(staff);
  111 |   await openPos(staff, visit);
  112 |   await guest.goto(tableAddress('T2'));
  113 |   await startOrdering(guest);
  114 |   await add(staff, 'Rasam');
  115 |   await expect(confirm(staff)).toBeEnabled();
  116 |   await putInCart(guest, 'Rasam');
  117 |   await openCart(guest);
  118 |   await expect(submitOrder(guest)).toBeEnabled();
  119 |   for (const l of lines) l.state.keep = true;
  120 |   for (const [change, words] of [[() => setPrice(owner, 187), /"?Rasam"? changed/], [() => setAvailable(owner, false), /Rasam/]] as const) {
  121 |     await change();
  122 |     await confirm(staff).click();
  123 |     await expect(staff.getByText(words).first()).toBeVisible();
  124 |     await submitOrder(guest).click();
  125 |     await expect(guest.getByText(words).first()).toBeVisible();
  126 |     expect(sql(`SELECT count(*) FROM orders`)).toBe('0');
  127 |     if (words.source.includes('changed')) {
  128 |       await staff.getByRole('button', { name: 'Use the new prices' }).click();
  129 |       await expect(confirm(staff)).toBeEnabled();
  130 |       await guest.getByRole('button', { name: /accept|updated price|use/i }).first().click();
  131 |       await expect(submitOrder(guest)).toBeEnabled();
  132 |     }
  133 |   }
  134 |   await picture(staff, 'stale-staff');
  135 |   await picture(guest, 'stale-guest');
  136 |   await expect(staff.getByText(/Sold out: Rasam/)).toBeVisible();
  137 |   expect(written(visit)).toMatchObject({ orders: 0, billTotalMinor: '0' });
  138 |   expectNoProblems();
  139 | });
  140 | 
  141 | test('@order MF-20: events that come late, twice or the wrong way round leave the newest price on both screens, ten times', async ({ browser }) => {
  142 |   test.setTimeout(150_000);
  143 |   const owner = await signIn('owner');
  144 |   const visit = await openVisit(await signIn('waiter'), 'T2');
  145 |   const staff = await newPage(browser);
  146 |   const guest = await newPage(browser, 390, 844);
  147 |   const lines = [await wire(staff), await wire(guest)];
  148 |   await login(staff);
  149 |   await openPos(staff, visit);
  150 |   await staff.getByLabel('Search POS menu').fill('Rasam');
  151 |   await guest.goto(tableAddress('T2'));
  152 |   await startOrdering(guest);
  153 |   await guest.getByPlaceholder(/Search/).first().fill('Rasam');
  154 |   for (let round = 1; round <= 10; round++) {
  155 |     for (const l of lines) Object.assign(l.state, { keep: true, kept: [] });
  156 |     await setPrice(owner, 200 + 2 * round);
  157 |     await setPrice(owner, 201 + 2 * round);
  158 |     for (const l of lines) await expect.poll(() => l.state.kept.length).toBeGreaterThanOrEqual(2);
  159 |     for (const l of lines) {
  160 |       l.state.keep = false;
  161 |       const [older, newer] = l.state.kept.slice(-2) as [string, string];
  162 |       l.deliver([newer, older, older, newer, older]);
  163 |     }
  164 |     for (const p of [staff, guest]) await expect(guestPrice(p, 201 + 2 * round), `round ${round}`).toBeVisible();
  165 |   }
  166 |   expectNoProblems();
  167 | });
  168 | 
  169 | test('@reconnect MF-21 M3-S14 M3-T10: what happened while the line was cut is on every screen once it is back, ten times', async ({ browser }) => {
  170 |   test.setTimeout(240_000);
  171 |   const owner = await signIn('owner');
  172 |   const waiterApi = await signIn('waiter');
  173 |   const visit = await openVisit(waiterApi, 'T2');
  174 |   const names = ['waiter', 'kitchen', 'cashier', 'manager', 'owner'] as const;
  175 |   const screens = {} as Record<(typeof names)[number] | 'guest' | 'floor', { page: Page; line: Awaited<ReturnType<typeof wire>> }>;
  176 |   for (const name of [...names, 'floor'] as const) {
  177 |     const page = await newPage(browser);
  178 |     screens[name] = { page, line: await wire(page) };
  179 |     await login(page, name === 'floor' ? 'waiter' : name);
  180 |   }
  181 |   const guest = await newPage(browser, 390, 844);
```