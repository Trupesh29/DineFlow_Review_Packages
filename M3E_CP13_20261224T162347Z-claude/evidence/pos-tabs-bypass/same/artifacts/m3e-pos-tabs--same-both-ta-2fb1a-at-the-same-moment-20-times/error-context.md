# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3e\pos-tabs.spec.ts >> @same both tabs confirm the same order at the same moment, 20 times
- Location: tests\e2e\m3e\pos-tabs.spec.ts:34:1

# Error details

```
Error: round 1

expect(received).toBe(expected) // Object.is equality

Expected: 1
Received: 2
```

# Page snapshot

```yaml
- generic [ref=f1e3]:
  - complementary [ref=f1e4]:
    - generic [ref=f1e5]:
      - generic [ref=f1e6]:
        - generic [ref=f1e7]: D
        - generic [ref=f1e8]: DineFlow
      - paragraph [ref=f1e9]: Waiter workspace
      - navigation "Waiter workspace navigation" [ref=f1e10]:
        - button "Live floor M2B" [ref=f1e11]:
          - generic [ref=f1e12]: Live floor
          - generic [ref=f1e13]: M2B
        - button "Orders M2C" [ref=f1e14]:
          - generic [ref=f1e15]: Orders
          - generic [ref=f1e16]: M2C
        - button "POS" [ref=f1e17]
        - button "Serving M2D" [ref=f1e19]:
          - generic [ref=f1e20]: Serving
          - generic [ref=f1e21]: M2D
        - button "Requests M2D" [ref=f1e22]:
          - generic [ref=f1e23]: Requests
          - generic [ref=f1e24]: M2D
    - generic [ref=f1e25]:
      - paragraph [ref=f1e26]: Ramanam
      - paragraph [ref=f1e27]: Authentic South Indian
      - paragraph [ref=f1e28]: Rahul Verma · WAITER
  - generic [ref=f1e29]:
    - banner [ref=f1e30]:
      - generic [ref=f1e31]:
        - paragraph [ref=f1e32]: Ramanam · Waiter workspace
        - heading "Staff POS" [level=1] [ref=f1e33]
      - generic [ref=f1e34]:
        - generic [ref=f1e35]: Rahul Verma
        - button "Sign out" [ref=f1e36]
    - main [ref=f1e40]:
      - generic [ref=f1e41]:
        - generic [ref=f1e42]:
          - generic [ref=f1e43]:
            - paragraph [ref=f1e44]: Direct table-locked order entry using authoritative restaurant pricing.
            - generic [ref=f1e45]: Authorized
          - status [ref=f1e47]:
            - generic [ref=f1e51]: Authenticated waiter workspace · Actor verified by server
        - generic [ref=f1e52]:
          - status [ref=f1e53]:
            - generic [ref=f1e57]: POS order ORD-000001 for Table T2 confirmed and sent to kitchen.
          - generic [ref=f1e59]:
            - generic [ref=f1e60]:
              - heading "New table order" [level=2] [ref=f1e61]
              - paragraph [ref=f1e62]: Table T2 · Main Hall · Active visit
            - generic [ref=f1e63]:
              - text: Active table
              - combobox "Active table" [ref=f1e64]:
                - option "Table T2 (Main Hall)" [selected]
          - generic [ref=f1e65]:
            - generic [ref=f1e66]:
              - searchbox "Search POS menu" [ref=f1e67]: Rasam
              - generic [ref=f1e68]:
                - button "All" [ref=f1e69]
                - button "Soups" [ref=f1e70]
                - button "Starters" [ref=f1e71]
                - button "Traditional Idli" [ref=f1e72]
                - button "Rice Cakes" [ref=f1e73]
                - button "Dosa" [ref=f1e74]
                - button "Rava Dosa" [ref=f1e75]
                - button "Ayyoo Dosa" [ref=f1e76]
                - button "Vada" [ref=f1e77]
                - button "Uthappa" [ref=f1e78]
                - button "Sadam (Rice)" [ref=f1e79]
                - button "Parotta" [ref=f1e80]
                - button "Papadam" [ref=f1e81]
                - button "Anna Thoda Extraa" [ref=f1e82]
                - button "Dessertam" [ref=f1e83]
                - button "Authentic Beverages" [ref=f1e84]
                - button "Ayyoo Beverages" [ref=f1e85]
              - generic [ref=f1e86]:
                - generic [ref=f1e88]:
                  - generic [ref=f1e89]:
                    - paragraph [ref=f1e90]: Rasam
                    - generic [ref=f1e91]: ₹160
                  - button "Add Rasam to POS order" [active] [ref=f1e93]: + Add
                - generic [ref=f1e95]:
                  - generic [ref=f1e96]:
                    - paragraph [ref=f1e97]: Rasam Idli
                    - generic [ref=f1e98]: ₹170
                  - button "Add Rasam Idli to POS order" [ref=f1e100]: + Add
                - generic [ref=f1e102]:
                  - generic [ref=f1e103]:
                    - paragraph [ref=f1e104]: Rasam Vada
                    - generic [ref=f1e105]: ₹180
                  - button "Add Rasam Vada to POS order" [ref=f1e107]: + Add
                - generic [ref=f1e109]:
                  - generic [ref=f1e110]:
                    - paragraph [ref=f1e111]: Steamed Rice with Rasam or Sambhar
                    - generic [ref=f1e112]: ₹180
                  - button "Add Steamed Rice with Rasam or Sambhar to POS order" [ref=f1e114]: + Add
            - generic [ref=f1e115]:
              - heading "Current order" [level=3] [ref=f1e116]
              - paragraph [ref=f1e117]: Table T2 · Authorized staff entry
              - status [ref=f1e119]:
                - generic [ref=f1e122]: Select dishes from the menu to build an order.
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
> 48  |     expect(written(visit).orders, `round ${round}`).toBe(round);
      |                                                     ^ Error: round 1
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
  71  |     await expect(second.getByText(/confirmed and sent to kitchen/)).toBeVisible();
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
```