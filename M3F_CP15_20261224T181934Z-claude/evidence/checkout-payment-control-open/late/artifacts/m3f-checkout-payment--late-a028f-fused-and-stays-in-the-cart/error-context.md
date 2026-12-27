# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m3f\checkout-payment.spec.ts >> @late MF-12: a guest order that reaches the server after checkout began is refused and stays in the cart
- Location: tests\e2e\m3f\checkout-payment.spec.ts:70:1

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: "ACCEPTED"
Received: "ACCEPTED,PENDING"
```

# Page snapshot

```yaml
- main [ref=e3]:
  - generic [ref=e4]:
    - generic [ref=e5]:
      - paragraph [ref=e6]: WELCOME TO
      - heading "Ramanam" [level=1] [ref=e7]
      - paragraph [ref=e8]: Authentic South Indian
      - paragraph [ref=e9]: Table T2 · Main Hall
    - status [ref=e11]:
      - generic [ref=e14]: Bill preparation is underway. Additional food ordering is paused.
    - generic [ref=e15]:
      - button "Menu" [ref=e16]
      - button "Orders (1)" [ref=e17]
      - button "Service" [ref=e18]
      - button "Bill" [ref=e19]
    - generic [ref=e21]:
      - status [ref=e22]:
        - generic [ref=e26]: Verified table access active. You can track orders and submit additional orders anytime.
      - generic [ref=e28]:
        - generic [ref=e29]:
          - generic [ref=e30]:
            - paragraph [ref=e31]: ORD-000001 · Staff POS
            - paragraph [ref=e32]: 12:01 AM
          - generic [ref=e33]: ACCEPTED
        - generic [ref=e35]:
          - generic [ref=e36]:
            - paragraph [ref=e37]: 1 × Rasam
            - paragraph [ref=e38]: Order confirmed · Main Kitchen
          - generic [ref=e39]: ₹160
        - generic [ref=e40]:
          - generic [ref=e41]: Accepted food subtotal
          - generic [ref=e42]: ₹160
    - generic [ref=e43]: Menu prices exclude 5% demo tax.
```

# Test source

```ts
  1   | /** M3F CP15 (M3-T07, M3-T09): orders and decisions against checkout as people see it, and one payment from table to table. */
  2   | import { expect, test, type Browser } from '@playwright/test';
  3   | import {
  4   |   add, BASE, beginCheckout, call, closeAndClean, confirm, expectNoProblems, hold, login, newPage, openCart, openPos, openVisit, phoneAt, picture, putInCart, record, signIn, sql,
  5   |   startOrdering, submitOrder, tableAddress, written,
  6   | } from './support.ts';
  7   | 
  8   | const decisions = (visit: string) => sql(`SELECT string_agg(decision_status::text, ',' ORDER BY created_at) FROM orders WHERE session_id = '${visit}'`);
  9   | const serveAll = async (visit: string) => {
  10  |   const kitchen = await signIn('kitchen');
  11  |   const waiter = await signIn('waiter');
  12  |   for (const id of sql(`SELECT k.id FROM kitchen_tasks k JOIN order_items i ON i.id = k.order_item_id JOIN orders o ON o.id = i.order_id WHERE o.session_id = '${visit}' AND k.status = 'QUEUED'`).split('\n').filter(Boolean)) {
  13  |     const version = () => Number(sql(`SELECT version FROM kitchen_tasks WHERE id = '${id}'`));
  14  |     expect((await call(kitchen, `/kitchen/tasks/${id}/start`, { expectedVersion: version() })).status).toBeLessThan(300);
  15  |     expect((await call(kitchen, `/kitchen/tasks/${id}/ready`, { expectedVersion: version() })).status).toBeLessThan(300);
  16  |     expect((await call(waiter, `/service/ready-items/${id}/serve`, { expectedVersion: version() })).status).toBeLessThan(300);
  17  |   }
  18  | };
  19  | async function screens(browser: Browser) {
  20  |   const visit = await openVisit(await signIn('waiter'), 'T2');
  21  |   const guest = await phoneAt(browser, 'T2');
  22  |   const waiter = await newPage(browser);
  23  |   await login(waiter);
  24  |   return { visit, guest, waiter };
  25  | }
  26  | async function rasamFor(visit: string) {
  27  |   const [id, version] = sql(`SELECT id || '|' || pricing_version FROM menu_items WHERE external_key = 'ram-item-rasam'`).split('|');
  28  |   expect((await call(await signIn('waiter'), `/staff/sessions/${visit}/pos-orders`, { items: [{ menuItemId: id, quantity: 1, expectedPricingVersion: Number(version) }] })).status).toBe(201);
  29  | }
  30  | 
  31  | test('@race MF-12: a guest order, a staff order and an acceptance against checkout, on the screens', async ({ browser }) => {
  32  |   test.setTimeout(120_000);
  33  |   const { visit, guest, waiter } = await screens(browser);
  34  |   await rasamFor(visit);
  35  |   // Stored before checkout, answered after it.
  36  |   await putInCart(guest, 'Rasam');
  37  |   await openCart(guest);
  38  |   const answer = await hold(guest, '**/api/v1/guest/orders*', 'before the page');
  39  |   await submitOrder(guest).click();
  40  |   await answer.arrived();
  41  |   await openPos(waiter, visit);
  42  |   await add(waiter, 'Rasam');
  43  |   await expect(confirm(waiter)).toBeEnabled();
  44  |   const pos = await hold(waiter, '**/pos-orders', 'before the server');
  45  |   await confirm(waiter).click();
  46  |   await pos.arrived();
  47  |   await beginCheckout(visit);
  48  |   await answer.release();
  49  |   await expect(guest.getByText('PENDING').first()).toBeVisible();
  50  |   await pos.release();
  51  |   await expect(waiter.getByText(/only be created while the dining session is OPEN/).first()).toBeVisible();
  52  |   await picture(waiter, 'race-staff-order-too-late');
  53  |   expect(decisions(visit)).toBe('ACCEPTED,PENDING');
  54  |   expect(written(visit)).toMatchObject({ orders: 2, tasks: 1, billQuantity: 1, billTotalMinor: '16800' });
  55  |   // The bill cannot be closed over the undecided order, and the cashier sees why.
  56  |   const cashier = await newPage(browser);
  57  |   await login(cashier, 'cashier');
  58  |   await cashier.getByRole('button', { name: 'Select Table T2 bill' }).first().click();
  59  |   await expect(cashier.getByText(/blocker/i).first()).toBeVisible();
  60  |   await picture(cashier, 'race-cashier-blocked');
  61  |   // Acceptance after checkout began: refused, and nothing goes to the kitchen.
  62  |   await waiter.getByRole('button', { name: /^Orders\b/ }).first().click();
  63  |   await waiter.getByRole('button', { name: 'Accept order', exact: true }).click();
  64  |   await expect(waiter.getByText(/only be accepted while the dining session is OPEN/).first()).toBeVisible();
  65  |   expect(decisions(visit)).toBe('ACCEPTED,PENDING');
  66  |   expect(written(visit)).toMatchObject({ tasks: 1, billTotalMinor: '16800' });
  67  |   expectNoProblems();
  68  | });
  69  | 
  70  | test('@late MF-12: a guest order that reaches the server after checkout began is refused and stays in the cart', async ({ browser }) => {
  71  |   const { visit, guest } = await screens(browser);
  72  |   await rasamFor(visit);
  73  |   await putInCart(guest, 'Rasam');
  74  |   await openCart(guest);
  75  |   const order = await hold(guest, '**/api/v1/guest/orders*', 'before the server');
  76  |   await submitOrder(guest).click();
  77  |   await order.arrived();
  78  |   await beginCheckout(visit);
  79  |   await order.release();
  80  |   await expect.poll(async () => (await guest.locator('body').innerText()).match(/checkout|not open|no longer|closed|bill/i)?.[0] ?? '').not.toBe('');
  81  |   await picture(guest, 'late-guest-order');
> 82  |   expect(decisions(visit)).toBe('ACCEPTED');
      |                            ^ Error: expect(received).toBe(expected) // Object.is equality
  83  |   expect(written(visit)).toMatchObject({ orders: 1, billTotalMinor: '16800' });
  84  |   expectNoProblems();
  85  | });
  86  | 
  87  | test('@turnover MF-14 M3-T09: one payment, one receipt, and the next party sees nothing of it', async ({ browser }) => {
  88  |   test.setTimeout(120_000);
  89  |   const { visit, guest } = await screens(browser);
  90  |   await rasamFor(visit);
  91  |   await serveAll(visit);
  92  |   const cashier = await newPage(browser);
  93  |   await login(cashier, 'cashier');
  94  |   await cashier.getByRole('button', { name: 'Select Table T2 bill' }).first().click();
  95  |   await cashier.getByRole('button', { name: 'Begin checkout' }).click();
  96  |   await cashier.getByRole('button', { name: 'Finalize bill' }).click();
  97  |   await cashier.getByRole('button', { name: 'External UPI', exact: true }).click();
  98  |   await cashier.getByRole('checkbox').first().check();
  99  |   await cashier.getByRole('button', { name: /Record verified external payment/i }).click();
  100 |   await cashier.getByRole('button', { name: /Confirm & issue receipt/i }).dblclick();
  101 |   await expect(cashier.getByText(/Payment recorded .* Receipt RCP-/)).toBeVisible();
  102 |   const [number, payments, receipts, amount] = sql(`SELECT (SELECT receipt_number FROM receipts) || '|' || (SELECT count(*) FROM payments) || '|' || (SELECT count(*) FROM receipts) || '|' || (SELECT sum(amount_minor) FROM payments WHERE status = 'EFFECTIVE')`).split('|');
  103 |   expect([payments, receipts, amount]).toEqual(['1', '1', '16800']);
  104 |   await expect(cashier.getByText(new RegExp(`Receipt ${number}`)).first()).toBeVisible();
  105 |   await guest.getByRole('button', { name: /^Bill/ }).first().click();
  106 |   await expect(guest.getByText(new RegExp(`Receipt ${number}`))).toBeVisible();
  107 |   await picture(guest, 'turnover-guest-receipt');
  108 | 
  109 |   const waiter = await signIn('waiter');
  110 |   await closeAndClean(waiter, visit, 'T2');
  111 |   const next = await openVisit(waiter, 'T2');
  112 |   const newcomer = await newPage(browser, 390, 844);
  113 |   await newcomer.goto(tableAddress('T2'));
  114 |   await startOrdering(newcomer);
  115 |   for (const page of [newcomer, guest]) {
  116 |     await page.reload();
  117 |     await expect(page.getByText(/Ramanam/).first()).toBeVisible();
  118 |     expect(await page.locator('body').innerText()).not.toContain(number);
  119 |   }
  120 |   const old = await guest.evaluate(async (base) => (await fetch(`${base}/api/v1/guest/receipt`)).status, BASE);
  121 |   expect(old).toBe(401);
  122 |   expect(written(next)).toMatchObject({ orders: 0, billTotalMinor: '0' });
  123 |   record('turnover', { number, payments, receipts, amount });
  124 |   expectNoProblems();
  125 | });
  126 | 
```