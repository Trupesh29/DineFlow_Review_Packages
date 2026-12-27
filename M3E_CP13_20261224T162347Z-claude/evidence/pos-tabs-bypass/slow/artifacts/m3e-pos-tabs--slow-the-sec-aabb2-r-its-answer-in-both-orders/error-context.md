# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3e\pos-tabs.spec.ts >> @slow the second tab confirms while the first waits for its answer, in both orders
- Location: tests\e2e\m3e\pos-tabs.spec.ts:57:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText(/confirmed and sent to kitchen/)
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText(/confirmed and sent to kitchen/) with timeout 5000ms
  - waiting for getByText(/confirmed and sent to kitchen/)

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
  - alert: The earlier order was settled meanwhile. Check the order and confirm again.
  - status: An order for this table was not confirmed (1 × Rasam). It may already be in the kitchen.
  - button "Check earlier order"
  - heading "New table order" [level=2]
  - paragraph: Table T2 · Main Hall · Active visit
  - text: Active table
  - combobox "Active table":
    - option "Table T2 (Main Hall)" [selected]
  - searchbox "Search POS menu"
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
  - paragraph: Tomato Soup
  - text: ₹160
  - button "Add Tomato Soup to POS order": + Add
  - paragraph: Vegetable Upma
  - text: ₹130
  - button "Add Vegetable Upma to POS order": + Add
  - paragraph: Fried Idli
  - text: ₹140
  - button "Add Fried Idli to POS order": + Add
  - paragraph: French Fries
  - text: ₹140
  - button "Add French Fries to POS order": + Add
  - paragraph: Masala Boondi
  - text: ₹160
  - button "Add Masala Boondi to POS order": + Add
  - paragraph: Onion Thool Pakoras
  - text: ₹160
  - button "Add Onion Thool Pakoras to POS order": + Add
  - paragraph: Vegetable Appe
  - text: ₹160
  - button "Add Vegetable Appe to POS order": + Add
  - paragraph: Thayir Boondi
  - text: ₹160
  - button "Add Thayir Boondi to POS order": + Add
  - paragraph: Crispy Cheese Idli
  - text: ₹180
  - button "Add Crispy Cheese Idli to POS order": + Add
  - paragraph: Little Idli
  - text: ₹110
  - button "Add Little Idli to POS order": + Add
  - paragraph: Butter Idli
  - text: ₹135
  - button "Add Butter Idli to POS order": + Add
  - paragraph: Rasam Idli
  - text: ₹170
  - button "Add Rasam Idli to POS order": + Add
  - paragraph: Idli Vada
  - text: ₹170
  - button "Add Idli Vada to POS order": + Add
  - paragraph: Thatte Idli
  - text: ₹210
  - button "Add Thatte Idli to POS order": + Add
  - paragraph: Milagai Podi Idli
  - text: ₹190
  - button "Add Milagai Podi Idli to POS order": + Add
  - paragraph: Achari Idli
  - text: ₹190
  - button "Add Achari Idli to POS order": + Add
  - paragraph: Chettinad Idli
  - text: ₹190
  - button "Add Chettinad Idli to POS order": + Add
  - paragraph: Nilgiri Idli
  - text: ₹190
  - button "Add Nilgiri Idli to POS order": + Add
  - paragraph: Vaghar Idli
  - text: ₹190
  - button "Add Vaghar Idli to POS order": + Add
  - paragraph: Masala Vegetable Idli
  - text: ₹190
  - button "Add Masala Vegetable Idli to POS order": + Add
  - paragraph: Plain Dosa
  - text: ₹130
  - button "Add Plain Dosa to POS order": + Add
  - paragraph: Onion Plain Dosa
  - text: ₹150
  - button "Add Onion Plain Dosa to POS order": + Add
  - paragraph: Mysore Dosa
  - text: ₹150
  - button "Add Mysore Dosa to POS order": + Add
  - paragraph: Nilgiri Special Dosa
  - text: ₹150
  - button "Add Nilgiri Special Dosa to POS order": + Add
  - paragraph: Cheese Plain Dosa
  - text: ₹170
  - button "Add Cheese Plain Dosa to POS order": + Add
  - paragraph: Masala Dosa
  - text: ₹170
  - button "Add Masala Dosa to POS order": + Add
  - paragraph: Onion Masala Dosa
  - text: ₹170
  - button "Add Onion Masala Dosa to POS order": + Add
  - paragraph: Mysore Masala Dosa
  - text: ₹170
  - button "Add Mysore Masala Dosa to POS order": + Add
  - paragraph: Nilgiri Masala Dosa
  - text: ₹170
  - button "Add Nilgiri Masala Dosa to POS order": + Add
  - paragraph: Cheese Masala Dosa
  - text: ₹190
  - button "Add Cheese Masala Dosa to POS order": + Add
  - paragraph: Benne Dosa
  - text: ₹220
  - button "Add Benne Dosa to POS order": + Add
  - paragraph: Ghee Podi Plain Dosa
  - text: ₹180
  - button "Add Ghee Podi Plain Dosa to POS order": + Add
  - paragraph: Ghee Podi Masala Dosa
  - text: ₹210
  - button "Add Ghee Podi Masala Dosa to POS order": + Add
  - paragraph: Chettinad Spicy Dosa
  - text: ₹220
  - button "Add Chettinad Spicy Dosa to POS order": + Add
  - paragraph: Keerai Cheese Garlic Dosa
  - text: ₹220
  - button "Add Keerai Cheese Garlic Dosa to POS order": + Add
  - paragraph: Achari Onion Dosa
  - text: ₹220
  - button "Add Achari Onion Dosa to POS order": + Add
  - paragraph: Giant Delight Dosa
  - text: ₹300
  - button "Add Giant Delight Dosa to POS order": + Add
  - paragraph: Majestic Karara Dosa - 4 Feet Long
  - text: ₹1200
  - button "Add Majestic Karara Dosa - 4 Feet Long to POS order": + Add
  - paragraph: Rava Plain Dosa
  - text: ₹200
  - button "Add Rava Plain Dosa to POS order": + Add
  - paragraph: Rava Masala Dosa
  - text: ₹220
  - button "Add Rava Masala Dosa to POS order": + Add
  - paragraph: Onion / Capsicum Rava Dosa
  - text: ₹220
  - button "Add Onion / Capsicum Rava Dosa to POS order": + Add
  - paragraph: Onion / Capsicum Rava Masala Dosa
  - text: ₹240
  - button "Add Onion / Capsicum Rava Masala Dosa to POS order": + Add
  - paragraph: Udipi Rava Dosa
  - text: ₹220
  - button "Add Udipi Rava Dosa to POS order": + Add
  - paragraph: Udipi Rava Masala Dosa
  - text: ₹240
  - button "Add Udipi Rava Masala Dosa to POS order": + Add
  - paragraph: Kanchipuram Achari Rava
  - text: ₹290
  - button "Add Kanchipuram Achari Rava to POS order": + Add
  - paragraph: Ghee Podi Rava Plain Dosa
  - text: ₹250
  - button "Add Ghee Podi Rava Plain Dosa to POS order": + Add
  - paragraph: Ghee Podi Rava Masala Dosa
  - text: ₹270
  - button "Add Ghee Podi Rava Masala Dosa to POS order": + Add
  - paragraph: Peri Peri Dosa
  - text: ₹170
  - button "Add Peri Peri Dosa to POS order": + Add
  - paragraph: Cheese Peri Peri Dosa
  - text: ₹210
  - button "Add Cheese Peri Peri Dosa to POS order": + Add
  - paragraph: Surti Mysore Dosa
  - text: ₹230
  - button "Add Surti Mysore Dosa to POS order": + Add
  - paragraph: Cheese Corn Dosa
  - text: ₹230
  - button "Add Cheese Corn Dosa to POS order": + Add
  - paragraph: Spring Dosa
  - text: ₹280
  - button "Add Spring Dosa to POS order": + Add
  - paragraph: Schezwan Dosa
  - text: ₹280
  - button "Add Schezwan Dosa to POS order": + Add
  - paragraph: Paneer Dosa
  - text: ₹290
  - button "Add Paneer Dosa to POS order": + Add
  - paragraph: Pizza Dosa
  - text: ₹290
  - button "Add Pizza Dosa to POS order": + Add
  - paragraph: Jinny Roll Dosa
  - text: ₹320
  - button "Add Jinny Roll Dosa to POS order": + Add
  - paragraph: Palak Paneer
  - text: ₹340
  - button "Add Palak Paneer to POS order": + Add
  - paragraph: Dosa Platter
  - text: ₹320
  - button "Add Dosa Platter to POS order": + Add
  - paragraph: Matka Dosa
  - text: ₹360
  - button "Add Matka Dosa to POS order": + Add
  - paragraph: Medu Vada
  - text: ₹160
  - button "Add Medu Vada to POS order": + Add
  - paragraph: Rasam Vada
  - text: ₹180
  - button "Add Rasam Vada to POS order": + Add
  - paragraph: Thayir Vada
  - text: ₹180
  - button "Add Thayir Vada to POS order": + Add
  - paragraph: Double Roast Plain
  - text: ₹190
  - button "Add Double Roast Plain to POS order": + Add
  - paragraph: Double Roast Topping
  - text: ₹270
  - button "Add Double Roast Topping to POS order": + Add
  - paragraph: Podi Double Roast Plain
  - text: ₹220
  - button "Add Podi Double Roast Plain to POS order": + Add
  - paragraph: Cheese Chilly Uthappa
  - text: ₹260
  - button "Add Cheese Chilly Uthappa to POS order": + Add
  - paragraph: Tomato Corn Jain Uthappa
  - text: ₹260
  - button "Add Tomato Corn Jain Uthappa to POS order": + Add
  - paragraph: Panchavarna Uthappa
  - text: ₹320
  - button "Add Panchavarna Uthappa to POS order": + Add
  - paragraph: Paneer Uthappa
  - text: ₹320
  - button "Add Paneer Uthappa to POS order": + Add
  - paragraph: Steamed Rice with Rasam or Sambhar
  - text: ₹180
  - button "Add Steamed Rice with Rasam or Sambhar to POS order": + Add
  - paragraph: Thayir Sadam
  - text: ₹220
  - button "Add Thayir Sadam to POS order": + Add
  - paragraph: Lemon Rice
  - text: ₹240
  - button "Add Lemon Rice to POS order": + Add
  - paragraph: Bisi Bela Bhatt
  - text: ₹280
  - button "Add Bisi Bela Bhatt to POS order": + Add
  - paragraph: Vegetable Pulao
  - text: ₹250
  - button "Add Vegetable Pulao to POS order": + Add
  - paragraph: Cheese Pulao
  - text: ₹290
  - button "Add Cheese Pulao to POS order": + Add
  - paragraph: Malabari Parotta with Kurma
  - text: ₹280
  - button "Add Malabari Parotta with Kurma to POS order": + Add
  - paragraph: Extra Parotta
  - text: ₹60
  - button "Add Extra Parotta to POS order": + Add
  - paragraph: Appalam
  - text: ₹40
  - button "Add Appalam to POS order": + Add
  - paragraph: Fry / Roasted Papad
  - text: ₹30
  - button "Add Fry / Roasted Papad to POS order": + Add
  - paragraph: Masala Papad
  - text: ₹60
  - button "Add Masala Papad to POS order": + Add
  - paragraph: Butter
  - text: ₹25
  - button "Add Butter to POS order": + Add
  - paragraph: Cheese
  - text: ₹40
  - button "Add Cheese to POS order": + Add
  - paragraph: Ghee
  - text: ₹50
  - button "Add Ghee to POS order": + Add
  - paragraph: Raita
  - text: ₹60
  - button "Add Raita to POS order": + Add
  - paragraph: Payasam
  - text: ₹180
  - button "Add Payasam to POS order": + Add
  - paragraph: Kesari Halwa
  - text: ₹230
  - button "Add Kesari Halwa to POS order": + Add
  - paragraph: Sizzling Brownie
  - text: ₹230
  - button "Add Sizzling Brownie to POS order": + Add
  - paragraph: Cassatta Icecream
  - text: ₹90
  - button "Add Cassatta Icecream to POS order": + Add
  - paragraph: Neer Mor / Butter Milk
  - text: ₹60
  - button "Add Neer Mor / Butter Milk to POS order": + Add
  - paragraph: Ginger Tea
  - text: ₹80
  - button "Add Ginger Tea to POS order": + Add
  - paragraph: South Indian Filter Coffee
  - text: ₹80
  - button "Add South Indian Filter Coffee to POS order": + Add
  - paragraph: Bournvita Hot / Cold
  - text: ₹120
  - button "Add Bournvita Hot / Cold to POS order": + Add
  - paragraph: Sweet Lassi
  - text: ₹120
  - button "Add Sweet Lassi to POS order": + Add
  - paragraph: Mango Lassi
  - text: ₹150
  - button "Add Mango Lassi to POS order": + Add
  - paragraph: Coconut Twister
  - text: ₹150
  - button "Add Coconut Twister to POS order": + Add
  - paragraph: Cold Coffee
  - text: ₹150
  - button "Add Cold Coffee to POS order": + Add
  - paragraph: Fresh Lime Soda (Ginger/Sweet/Salty)
  - text: ₹80
  - button "Add Fresh Lime Soda (Ginger/Sweet/Salty) to POS order": + Add
  - paragraph: Fresh Fruit Juice (Mosambi/Pineapple/Orange)
  - text: ₹140
  - button "Add Fresh Fruit Juice (Mosambi/Pineapple/Orange) to POS order": + Add
  - paragraph: Mint Mojito
  - text: ₹150
  - button "Add Mint Mojito to POS order": + Add
  - paragraph: Pinacollada
  - text: ₹150
  - button "Add Pinacollada to POS order": + Add
  - paragraph: Fruit Punch
  - text: ₹150
  - button "Add Fruit Punch to POS order": + Add
  - paragraph: Lemon Lichi
  - text: ₹150
  - button "Add Lemon Lichi to POS order": + Add
  - paragraph: Blue Sea Surfer
  - text: ₹150
  - button "Add Blue Sea Surfer to POS order": + Add
  - paragraph: Aerated Soft Drinks
  - text: MRP Price required
  - button "Add Aerated Soft Drinks to POS order" [disabled]: + Add
  - paragraph: Bottled Water
  - text: MRP Price required
  - button "Add Bottled Water to POS order" [disabled]: + Add
  - heading "Current order" [level=3]
  - paragraph: Table T2 · Authorized staff entry
  - paragraph: 1 × Rasam
  - text: ₹160
  - button "−" [disabled]
  - button "+"
  - text: Food subtotal ₹160 Est. total incl. 5% demo tax ₹168
  - button "Confirm & send to kitchen"
  - paragraph: Authorized staff order entry. No guest credential is required.
```

# Test source

```ts
  1   | /**
  2   |  * M3E CP13 (M3-POS-07): two tabs of one browser place one order. The suite runs on the origin BASE_URL names: a plain HTTP address of
  3   |  * the local network, where Web Locks do not exist, and a secure one. No flag makes the first look like the second.
  4   |  */
  5   | import { expect, test, type BrowserContext, type Page } from '@playwright/test';
  6   | import {
  7   |   add, BASE, CART, choose, confirm, dish, holdAnswers, isOrder, login, openPos, openVisit, orderRequests, picture, record, SENT, signIn, stored, written,
  8   | } from './pos-support.ts';
  9   | 
  10  | const LAN = !/^https:|\/\/(127\.0\.0\.1|localhost)/.test(BASE);
  11  | async function twoTabs(context: BrowserContext, page: Page, visit: string) {
  12  |   await login(page);
  13  |   await openPos(page, visit);
  14  |   const other = await context.newPage();
  15  |   await openPos(other, visit);
  16  |   expect(await page.evaluate(() => [isSecureContext, 'locks' in navigator]), 'what this origin really offers').toEqual(LAN ? [false, false] : [true, true]);
  17  |   return other;
  18  | }
  19  | const settled = async (...pages: Page[]) => {
  20  |   for (const p of pages) await expect(p.getByText('Select dishes from the menu to build an order.')).toBeVisible();
  21  | };
  22  | /** Pressed inside the page at one agreed moment, so that neither the test's own messages nor its order decide. */
  23  | const pressAt = (page: Page, at: number) =>
  24  |   page.evaluate(
  25  |     (t) =>
  26  |       new Promise<void>((done) => {
  27  |         const button = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Confirm & send to kitchen')!;
  28  |         const wait = () => (Date.now() >= t ? (button.click(), done()) : setTimeout(wait, 0));
  29  |         wait();
  30  |       }),
  31  |     at,
  32  |   );
  33  | 
  34  | test('@same both tabs confirm the same order at the same moment, 20 times', async ({ page, context }) => {
  35  |   test.setTimeout(180_000);
  36  |   const visit = await openVisit(await signIn('waiter'), 'T2');
  37  |   const other = await twoTabs(context, page, visit);
  38  |   const [here, there] = [orderRequests(page), orderRequests(other)];
  39  |   for (let round = 1; round <= 20; round++) {
  40  |     await add(page, 'Rasam');
  41  |     for (const p of [page, other]) {
  42  |       await expect(dish(p, '1 × Rasam')).toBeVisible();
  43  |       await expect(confirm(p)).toBeEnabled();
  44  |     }
  45  |     const at = Date.now() + 80;
  46  |     await Promise.all((round % 2 ? [page, other] : [other, page]).map((p) => pressAt(p, at)));
  47  |     await settled(page, other);
  48  |     expect(written(visit).orders, `round ${round}`).toBe(round);
  49  |   }
  50  |   const keys = [...here, ...there].map((r) => r.key);
  51  |   record('same', { requestsByTab: [here.length, there.length], keys: new Set(keys).size, written: written(visit) });
  52  |   expect(new Set(keys).size, 'one key for each order').toBe(20);
  53  |   // 20 Rasam at 16000 paise with 2.5% CGST and 2.5% SGST.
  54  |   expect(written(visit)).toMatchObject({ orders: 20, quantity: 20, tasks: 20, billQuantity: 20, billTotalMinor: '336000', keys: 20 });
  55  | });
  56  | 
  57  | test('@slow the second tab confirms while the first waits for its answer, in both orders', async ({ page, context }) => {
  58  |   const visit = await openVisit(await signIn('waiter'), 'T2');
  59  |   const other = await twoTabs(context, page, visit);
  60  |   let placed = 0;
  61  |   for (const [first, second] of [[page, other], [other, page]] as const) {
  62  |     const late = orderRequests(second);
  63  |     await add(first, 'Rasam');
  64  |     await expect(confirm(second)).toBeEnabled();
  65  |     const held = await holdAnswers(first);
  66  |     await confirm(first).click();
  67  |     await expect.poll(() => held.length).toBe(1);
  68  |     await expect(second.getByText(/was not confirmed \(1 × Rasam\)/)).toBeVisible();
  69  |     // Staff press anyway: the same order is asked for under the same key, so the server answers with the first one.
  70  |     await confirm(second).click();
> 71  |     await expect(second.getByText(/confirmed and sent to kitchen/)).toBeVisible();
      |                                                                     ^ Error: expect(locator).toBeVisible() failed
  72  |     await held[0]!();
  73  |     await settled(first, second);
  74  |     await first.unroute('**/pos-orders');
  75  |     placed += 1;
  76  |     expect(late).toHaveLength(1);
  77  |     expect(written(visit)).toMatchObject({ orders: placed, quantity: placed, tasks: placed, keys: placed });
  78  |   }
  79  |   // The same dish again, on purpose, is another order.
  80  |   await add(other, 'Rasam');
  81  |   await confirm(other).click();
  82  |   await settled(page, other);
  83  |   expect(written(visit)).toMatchObject({ orders: 3, quantity: 3, tasks: 3, keys: 3 });
  84  | });
  85  | 
  86  | test('@lost a tab that ends before sending or before the answer leaves one order', async ({ page, context }) => {
  87  |   const visit = await openVisit(await signIn('waiter'), 'T2');
  88  |   const other = await twoTabs(context, page, visit);
  89  |   // Recorded, but the request never left.
  90  |   const first = await context.newPage();
  91  |   await openPos(first, visit);
  92  |   await add(first, 'Rasam');
  93  |   await expect(confirm(first)).toBeEnabled();
  94  |   let reached = false;
  95  |   await first.route('**/pos-orders', () => { reached = true; });
  96  |   await confirm(first).click();
  97  |   await expect.poll(() => reached).toBe(true);
  98  |   await first.close();
  99  |   await expect(page.getByText(/was not confirmed \(1 × Rasam\)/)).toBeVisible();
  100 |   expect(written(visit).orders).toBe(0);
  101 |   const [recorded] = await stored(page, SENT);
  102 |   const { key } = JSON.parse(recorded![1]) as { key: string };
  103 |   const again = orderRequests(page);
  104 |   await page.reload();
  105 |   await openPos(page, visit);
  106 |   await confirm(page).click();
  107 |   await settled(page, other);
  108 |   expect(again.map((r) => r.key)).toEqual([key]);
  109 |   expect(written(visit)).toMatchObject({ orders: 1, quantity: 1, keys: 1 });
  110 |   // Committed, but the tab ended before the answer.
  111 |   const second = await context.newPage();
  112 |   await openPos(second, visit);
  113 |   await add(second, 'Rasam');
  114 |   await expect(confirm(second)).toBeEnabled();
  115 |   const held = await holdAnswers(second);
  116 |   await confirm(second).click();
  117 |   await expect.poll(() => held.length).toBe(1);
  118 |   await second.close();
  119 |   expect(written(visit).orders).toBe(2);
  120 |   // Something else was added meanwhile: it may not go out until the earlier order is settled, and is not taken out with it.
  121 |   await add(other, 'Rasam');
  122 |   await expect(dish(page, '2 × Rasam')).toBeVisible();
  123 |   await expect(confirm(page)).toBeDisabled();
  124 |   await picture(page, 'lost-blocked');
  125 |   await page.getByRole('button', { name: 'Check earlier order' }).click();
  126 |   await expect(page.getByText(/was received and is with the kitchen: 1 × Rasam/)).toBeVisible();
  127 |   for (const p of [page, other]) await expect(dish(p, '1 × Rasam')).toBeVisible();
  128 |   await expect(confirm(other)).toBeDisabled();
  129 |   await other.getByRole('button', { name: 'Send these too' }).click();
  130 |   await confirm(other).click();
  131 |   await settled(page, other);
  132 |   expect(written(visit)).toMatchObject({ orders: 3, quantity: 3, tasks: 3, keys: 3 });
  133 | });
  134 | 
  135 | test('@again double presses, lost answers and two repeats at once: ten of each', async ({ page, context }) => {
  136 |   test.setTimeout(240_000);
  137 |   const visit = await openVisit(await signIn('waiter'), 'T2');
  138 |   const other = await twoTabs(context, page, visit);
  139 |   const [here, there] = [orderRequests(page), orderRequests(other)];
  140 |   let placed = 0;
  141 |   for (let round = 1; round <= 10; round++) {
  142 |     await add(page, 'Rasam');
  143 |     await expect(confirm(page)).toBeEnabled();
  144 |     await confirm(page).dblclick();
  145 |     await settled(page, other);
  146 |     expect(written(visit).orders, `double press ${round}`).toBe((placed += 1));
  147 |     expect(here.length, 'one request').toBe(placed);
  148 |   }
  149 |   for (let round = 1; round <= 10; round++) {
  150 |     // The server stores the order; its answer never arrives.
  151 |     await page.route('**/pos-orders', async (route) => { await route.fetch(); await route.abort(); });
  152 |     await add(page, 'Rasam');
  153 |     await confirm(page).click();
  154 |     await expect(page.getByText(/was not confirmed \(1 × Rasam\)/)).toBeVisible();
  155 |     await page.unroute('**/pos-orders');
  156 |     expect(written(visit).orders).toBe((placed += 1));
  157 |     for (const p of [page, other]) await expect(confirm(p)).toBeEnabled();
  158 |     const at = Date.now() + 80;
  159 |     await Promise.all((round % 2 ? [page, other] : [other, page]).map((p) => pressAt(p, at)));
  160 |     await settled(page, other);
  161 |     expect(written(visit).orders, `lost answer ${round}`).toBe(placed);
  162 |   }
  163 |   const keys = new Set([...here, ...there].map((r) => r.key));
  164 |   record('again', { requestsByTab: [here.length, there.length], keys: keys.size, written: written(visit) });
  165 |   expect(keys.size).toBe(20);
  166 |   expect(written(visit)).toMatchObject({ orders: 20, quantity: 20, tasks: 20, billQuantity: 20, billTotalMinor: '336000', keys: 20 });
  167 | });
  168 | 
  169 | test('@refuse without a durable record nothing is sent', async ({ page, context }) => {
  170 |   const visit = await openVisit(await signIn('waiter'), 'T2');
  171 |   const other = await twoTabs(context, page, visit);
```