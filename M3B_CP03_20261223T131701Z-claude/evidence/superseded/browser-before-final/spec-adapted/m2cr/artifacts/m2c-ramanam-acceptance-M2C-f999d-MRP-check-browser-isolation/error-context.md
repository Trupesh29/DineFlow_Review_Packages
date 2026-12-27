# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m2c-ramanam-acceptance.spec.ts >> M2C Ramanam — Authentic South Indian Acceptance Scenario >> Scenarios A–E: Ramanam QR ordering (₹420/₹441), verification, promotion, Staff POS (₹500/₹525), additional order, withdrawal, MRP check & browser isolation
- Location: tests\e2e\m2c-ramanam-acceptance.spec.ts:22:3

# Error details

```
Error: expect(received).toMatch(expected)

Expected pattern: /^dineflow_verify_m2cr_[a-z0-9_]+$/
Received string:  "postgres"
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
            - generic [ref=e57]: POS order ORD-140329-326 for Table T1 confirmed and sent to kitchen.
          - generic [ref=e59]:
            - generic [ref=e60]:
              - heading "New table order" [level=2] [ref=e61]
              - paragraph [ref=e62]: Table T1 · Main Hall · Active visit
            - generic [ref=e63]:
              - text: Active table
              - combobox "Active table" [ref=e64]:
                - option "Table T1 (Main Hall)" [selected]
          - generic [ref=e65]:
            - generic [ref=e66]:
              - searchbox "Search POS menu" [ref=e67]: South Indian Filter Coffee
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
              - generic [ref=e88]:
                - generic [ref=e89]:
                  - paragraph [ref=e90]: South Indian Filter Coffee
                  - generic [ref=e91]: ₹80
                - button "Add South Indian Filter Coffee to POS order" [ref=e93]: + Add
            - generic [ref=e94]:
              - heading "Current order" [level=3] [ref=e95]
              - paragraph [ref=e96]: Table T1 · Authorized staff entry
              - status [ref=e98]:
                - generic [ref=e101]: Select dishes from the menu to build an order.
```

# Test source

```ts
  1   | import { expect, test, type Page } from '@playwright/test';
  2   | import { execFileSync } from 'node:child_process';
  3   | 
  4   | /** G06: the first order of a phone comes after pressing Start Ordering; later ones do not ask again. */
  5   | async function startOrderingIfAsked(guest: Page) {
  6   |   const start = guest.getByRole('dialog').getByRole('button', { name: 'Start Ordering' });
  7   |   await expect(start.or(guest.getByRole('button', { name: /Submit order/ })).first()).toBeVisible({ timeout: 10_000 });
  8   |   if (await start.count()) await start.click();
  9   | }
  10  | 
  11  | 
  12  | const ORIGIN = process.env.E2E_ORIGIN ?? 'http://127.0.0.1:8080';
  13  | const DEMO_PASS = process.env.DEMO_STAFF_PASSWORD ?? 'DineFlowDemo!2026';
  14  | const SHOT_DIR = process.env.DINEFLOW_SCREENSHOT_DIR ?? 'docs/milestones/M2C/screenshots';
  15  | const VERIFY_DB = new URL(process.env.DATABASE_URL ?? 'postgresql://localhost/postgres').pathname.slice(1);
  16  | function persistedTotals() {
> 17  |   expect(VERIFY_DB).toMatch(/^dineflow_verify_m2cr_[a-z0-9_]+$/);
      |                     ^ Error: expect(received).toMatch(expected)
  18  |   return JSON.parse(execFileSync('docker', ['exec', 'dineflow-postgres-test', 'psql', '-U', 'dineflow_test', '-d', VERIFY_DB, '-t', '-A', '-c', "SELECT json_build_object('accepted',(SELECT count(*)::int FROM orders WHERE decision_status='ACCEPTED'),'pending',(SELECT count(*)::int FROM orders WHERE decision_status='PENDING'),'tasks',(SELECT count(*)::int FROM kitchen_tasks WHERE status='QUEUED'),'items',(SELECT count(*)::int FROM bill_items),'bills',(SELECT count(*)::int FROM bills),'subtotal',(SELECT subtotal_minor::text FROM bills LIMIT 1),'total',(SELECT total_minor::text FROM bills LIMIT 1));"], { encoding: 'utf8' }).trim()) as Record<string, string | number>;
  19  | }
  20  | 
  21  | test.describe('M2C Ramanam — Authentic South Indian Acceptance Scenario', () => {
  22  |   test('Scenarios A–E: Ramanam QR ordering (₹420/₹441), verification, promotion, Staff POS (₹500/₹525), additional order, withdrawal, MRP check & browser isolation', async ({
  23  |     browser,
  24  |   }) => {
  25  |     test.setTimeout(240_000);
  26  |     const waiterCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  27  |     const guestCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  28  |     const guestCtxB = await browser.newContext({ viewport: { width: 390, height: 844 } });
  29  | 
  30  |     const waiterPage = await waiterCtx.newPage();
  31  |     const guestPage = await guestCtx.newPage();
  32  |     const guestPageB = await guestCtxB.newPage();
  33  | 
  34  |     // 1. Fetch T1 QR identifier as Ramanam owner & verify Ramanam identity
  35  |     await waiterPage.goto(`${ORIGIN}/ops/login`);
  36  |     await waiterPage.getByLabel('Email').fill('owner@ramanam.demo');
  37  |     await waiterPage.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
  38  |     await waiterPage.getByRole('button', { name: 'Sign in' }).click();
  39  |     await expect(waiterPage).toHaveURL(/\/ops\/owner/, { timeout: 10000 });
  40  |     await expect(waiterPage.getByText('Ramanam').first()).toBeVisible();
  41  | 
  42  |     const cfg = await waiterPage.evaluate(async () => {
  43  |       const r = await fetch('/api/v1/admin/config', { credentials: 'include' });
  44  |       return r.json() as Promise<{
  45  |         restaurant: { name: string; slug: string };
  46  |         tables: Array<{ id: string; tableNumber: string; qrIdentifier: string }>;
  47  |       }>;
  48  |     });
  49  |     expect(cfg.restaurant.name).toBe('Ramanam');
  50  |     expect(cfg.restaurant.slug).toBe('ramanam');
  51  |     const t1 = cfg.tables.find((t) => t.tableNumber === 'T1')!;
  52  |     await waiterPage.getByRole('button', { name: 'Sign out' }).click();
  53  | 
  54  |     // 2. Waiter logs in and opens Ramanam Table T1
  55  |     await waiterPage.getByLabel('Email').fill('waiter@ramanam.demo');
  56  |     await waiterPage.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
  57  |     await waiterPage.getByRole('button', { name: 'Sign in' }).click();
  58  |     await expect(waiterPage).toHaveURL(/\/ops\/waiter/, { timeout: 10000 });
  59  |     await waiterPage.getByRole('button', { name: /^T1\b/ }).click();
  60  |     await waiterPage.getByLabel('Number of guests').fill('2');
  61  |     await waiterPage.getByRole('button', { name: 'Activate table' }).click();
  62  |     await expect(waiterPage.getByText(/Table T1 activated/)).toBeVisible({ timeout: 10000 });
  63  | 
  64  |     // 3. Scenario A: Guest opens real Ramanam QR route (mobile & desktop screenshots)
  65  |     await guestPage.goto(`${ORIGIN}/guest/table/${t1.qrIdentifier}`);
  66  |     await expect(guestPage.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 10000 });
  67  |     await expect(guestPage.getByText('Authentic South Indian')).toBeVisible();
  68  |     await expect(guestPage.getByText('Masala Dosa').first()).toBeVisible();
  69  |     await guestPage.screenshot({ path: `${SHOT_DIR}/ramanam-guest-menu-390.png`, fullPage: false });
  70  | 
  71  |     await guestPage.setViewportSize({ width: 1440, height: 900 });
  72  |     await guestPage.screenshot({ path: `${SHOT_DIR}/ramanam-guest-menu-1440.png`, fullPage: false });
  73  |     await guestPage.setViewportSize({ width: 390, height: 844 });
  74  | 
  75  |     // Verify Bottled Water (MRP / PRICE_REQUIRED) is not orderable and capture MRP presentation
  76  |     await guestPage.getByPlaceholder(/Search/i).fill('Bottled Water');
  77  |     await expect(guestPage.getByText('Bottled Water').first()).toBeVisible();
  78  |     await expect(guestPage.getByRole('button', { name: 'Customize and add Bottled Water' })).toHaveCount(0);
  79  |     await guestPage.screenshot({ path: `${SHOT_DIR}/ramanam-mrp-unavailable-390.png`, fullPage: false });
  80  |     await guestPage.getByPlaceholder(/Search/i).fill('');
  81  | 
  82  |     // 4. Add 2 x Masala Dosa (₹170 each = ₹340)
  83  |     await guestPage.getByRole('button', { name: 'Customize and add Masala Dosa' }).click();
  84  |     await expect(guestPage.getByRole('dialog')).toBeVisible();
  85  |     await guestPage.getByRole('button', { name: 'Increase quantity' }).click();
  86  |     await guestPage.screenshot({ path: `${SHOT_DIR}/ramanam-masala-dosa-390.png`, fullPage: false });
  87  |     await guestPage.getByRole('button', { name: /Add to order · ₹340/ }).click();
  88  | 
  89  |     // 5. Add 1 x Fresh Lime Soda with Sweet modifier (₹80)
  90  |     await guestPage.getByRole('button', { name: 'Customize and add Fresh Lime Soda (Ginger/Sweet/Salty)' }).click();
  91  |     await expect(guestPage.getByRole('dialog')).toBeVisible();
  92  |     await guestPage.getByRole('dialog').getByRole('radio', { name: /Sweet/ }).check();
  93  |     await guestPage.screenshot({ path: `${SHOT_DIR}/ramanam-fresh-lime-soda-390.png`, fullPage: false });
  94  |     await guestPage.getByRole('button', { name: /Add to order · ₹80/ }).click();
  95  | 
  96  |     // 6. Open Cart and verify authoritative quotation: ₹420.00 subtotal, ₹10.50 CGST, ₹10.50 SGST, ₹441.00 total
  97  |     await guestPage.getByRole('button', { name: /View cart/ }).click();
  98  |     await expect(guestPage.getByText('₹420.00')).toBeVisible({ timeout: 10000 });
  99  |     await expect(guestPage.getByText('₹10.50').first()).toBeVisible();
  100 |     await expect(guestPage.getByText('₹441.00').first()).toBeVisible();
  101 |     await guestPage.screenshot({ path: `${SHOT_DIR}/ramanam-guest-cart-390.png`, fullPage: false });
  102 | 
  103 |     // 7. Submit order & verify DF-XXXX correlation reference
  104 |     await startOrderingIfAsked(guestPage);
  105 |     await guestPage.getByRole('button', { name: /Submit order · ₹441\.00/ }).click();
  106 |     await expect(guestPage.getByText('PENDING').first()).toBeVisible({ timeout: 10000 });
  107 |     await expect(guestPage.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 10000 });
  108 |     await guestPage.screenshot({ path: `${SHOT_DIR}/ramanam-guest-pending-390.png`, fullPage: true });
  109 | 
  110 |     // 8. Waiter sees Ramanam pending order in inbox & verifies + accepts
  111 |     await waiterPage.getByRole('button', { name: /Orders/ }).click();
  112 |     await expect(waiterPage.getByText(/Match the reference/)).toHaveCount(0);
  113 |     await expect(waiterPage.getByText(/2 × Masala Dosa/)).toBeVisible();
  114 |     await expect(waiterPage.getByText(/1 × Fresh Lime Soda/)).toBeVisible();
  115 |     await waiterPage.screenshot({ path: `${SHOT_DIR}/ramanam-waiter-inbox-1440.png`, fullPage: true });
  116 | 
  117 |     await waiterPage.getByRole('button', { name: 'Accept order' }).first().click();
```