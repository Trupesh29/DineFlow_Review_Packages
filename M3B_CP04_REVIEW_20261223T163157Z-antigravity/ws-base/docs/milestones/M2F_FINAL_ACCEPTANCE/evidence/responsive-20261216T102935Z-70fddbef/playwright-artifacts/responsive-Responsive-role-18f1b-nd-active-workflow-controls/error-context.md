# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: responsive.spec.ts >> Responsive role views and active workflow controls
- Location: docs\milestones\M2F_FINAL_ACCEPTANCE\probes\responsive.spec.ts:50:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText(/Order line cancelled.*POST_PREP_WAIVER/i)
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText(/Order line cancelled.*POST_PREP_WAIVER/i) with timeout 5000ms
  - waiting for getByText(/Order line cancelled.*POST_PREP_WAIVER/i)

```

```yaml
- banner:
  - paragraph: Ramanam · Cashier workspace
  - heading "Checkout command center" [level=1]
  - text: Ananya Patel
  - button "Sign out"
- main:
  - paragraph: Review visits, finalize bills, and record verified payments.
  - text: Authorized
  - status: Authenticated cashier workspace · Actor verified by server
  - paragraph: Bill requests
  - paragraph: "0"
  - paragraph: Outstanding (1)
  - paragraph: ₹178.50
  - paragraph: Collected (0)
  - paragraph: ₹0.00
  - tablist "Cashier views":
    - tab "Checkout queue (1)" [selected]
    - tab "Transactions (0)"
  - button "Refresh billing data": Refresh
  - button "Select Table T1 bill":
    - paragraph: Table T1
    - paragraph: Main Hall · 1 order
    - text: DRAFT ₹178.50 2 blockers
  - paragraph: Table T1 · Main Hall
  - heading "Table T1 — Bill review" [level=2]
  - paragraph: 1 accepted order · Visit OPEN
  - text: DRAFT
  - paragraph: 1 × Masala Dosa
  - paragraph: ORD-103111-239 · Dosa · PREPARING
  - text: ₹170.00
  - button "Cancel item" [disabled]
  - text: Food subtotal ₹170.00 Demo CGST (2.5%) ₹4.25 Demo SGST (2.5%) ₹4.25 Total payable ₹178.50
  - paragraph: Demonstration tax (Demo GST (2.5% CGST + 2.5% SGST) — Non-fiscal academic policy) — not a statutory tax invoice.
  - button "Begin checkout"
```

# Test source

```ts
  1   | import { expect, test, type Page } from '@playwright/test';
  2   | import { writeFileSync } from 'node:fs';
  3   | import path from 'node:path';
  4   |
  5   | const base = process.env.BASE_URL!;
  6   | const shots = process.env.M2F_SHOT_DIR!;
  7   | const results: unknown[] = [];
  8   |
  9   | async function login(page: Page, role: string) {
  10  |   await page.goto(base + '/ops/login', { waitUntil: 'domcontentloaded' });
  11  |   await page.getByLabel('Email').fill(role + '@ramanam.demo');
  12  |   await page.getByRole('textbox', { name: 'Password' }).fill(process.env.DEMO_STAFF_PASSWORD!);
  13  |   await page.getByRole('button', { name: 'Sign in' }).click();
  14  |   await expect(page).toHaveURL(new RegExp('/ops/' + (role === 'manager' ? 'owner' : role)));
  15  | }
  16  |
  17  | async function measure(page: Page, view: string) {
  18  |   for (const width of [320, 390, 768, 779, 1024, 1440, 1920]) {
  19  |     await page.setViewportSize({ width, height: 900 });
  20  |     await expect(page.locator('main')).toBeVisible();
  21  |     const geometry = await page.evaluate(() => ({
  22  |       viewport: window.innerWidth,
  23  |       documentWidth: document.documentElement.scrollWidth,
  24  |       bodyWidth: document.body.scrollWidth,
  25  |     }));
  26  |     const buttons = page.locator('main button:visible:not([disabled])');
  27  |     const count = Math.min(await buttons.count(), 8);
  28  |     const controls = [];
  29  |     for (let i = 0; i < count; i++) {
  30  |       const button = buttons.nth(i);
  31  |       await button.scrollIntoViewIfNeeded();
  32  |       const control = await button.evaluate((element) => {
  33  |         const box = element.getBoundingClientRect();
  34  |         const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
  35  |         (element as HTMLElement).focus();
  36  |         return { text: (element.textContent ?? '').trim().slice(0, 65),
  37  |           centerReachable: !!hit && (hit === element || element.contains(hit)),
  38  |           focused: document.activeElement === element };
  39  |       });
  40  |       controls.push(control);
  41  |     }
  42  |     results.push({ view, width, geometry, controls });
  43  |     if (width === 768 || width === 779) {
  44  |       await page.evaluate(() => window.scrollTo(0, 0));
  45  |       await page.screenshot({ path: path.join(shots, view + '-' + width + '.png'), fullPage: true });
  46  |     }
  47  |   }
  48  | }
  49  |
  50  | test('Responsive role views and active workflow controls', async ({ browser }) => {
  51  |   const contexts = await Promise.all([browser.newContext(), browser.newContext(), browser.newContext()]);
  52  |   const [waiter, kitchen, manager] = await Promise.all(contexts.map((c) => c.newPage()));
  53  |   try {
  54  |     await login(waiter, 'waiter');
  55  |     await waiter.getByRole('button', { name: /T1/ }).first().click();
  56  |     await waiter.getByRole('button', { name: 'Activate table' }).click();
  57  |     await expect(waiter.getByText(/Table T1 activated/)).toBeVisible();
  58  |     await waiter.getByRole('button', { name: 'New POS order' }).click();
  59  |     await waiter.getByPlaceholder('Search Ramanam menu...').fill('Masala Dosa');
  60  |     await waiter.getByRole('button', { name: 'Add Masala Dosa to POS order' }).click();
  61  |     await waiter.getByRole('button', { name: /Confirm & send to kitchen/i }).click();
  62  |     await expect(waiter.getByText(/POS order .* sent to kitchen/i)).toBeVisible();
  63  |     await waiter.getByRole('button', { name: 'Live floor' }).click();
  64  |     await waiter.getByRole('button', { name: /T1/ }).first().click();
  65  |     await expect(waiter.getByRole('button', { name: 'Cancel item' })).toBeVisible();
  66  |     await measure(waiter, 'waiter-queued');
  67  |     await login(kitchen, 'kitchen');
  68  |     await kitchen.setViewportSize({ width: 320, height: 800 });
  69  |     await kitchen.getByRole('tab', { name: /^Dosa\b/ }).click();
  70  |     await kitchen.getByRole('button', { name: 'Report issue' }).first().click();
  71  |     await kitchen.getByPlaceholder(/Ingredient out of stock/i).fill('Responsive verification');
  72  |     await kitchen.getByRole('button', { name: 'Confirm block' }).click();
  73  |     await expect(kitchen.getByText('QUEUED · BLOCKED')).toBeVisible();
  74  |     await measure(kitchen, 'kitchen-blocked');
  75  |     await kitchen.getByRole('button', { name: 'Unblock task' }).click();
  76  |     await expect(kitchen.getByRole('button', { name: 'Start preparing' }).first()).toBeEnabled();
  77  |     await kitchen.getByRole('button', { name: 'Start preparing' }).first().click();
  78  |     await expect(kitchen.getByRole('button', { name: 'Mark ready' }).first()).toBeVisible();
  79  |     await login(manager, 'manager');
  80  |     await manager.goto(base + '/ops/cashier', { waitUntil: 'domcontentloaded' });
  81  |     await manager.getByRole('button', { name: 'Select Table T1 bill' }).click();
  82  |     await measure(manager, 'manager-bill');
  83  |     await manager.getByRole('button', { name: 'Cancel item' }).first().click();
  84  |     await manager.getByPlaceholder('Reason for post-start or queued cancellation').fill('Equipment issue');
  85  |     await manager.getByRole('button', { name: 'Confirm cancel line' }).click();
> 86  |     await expect(manager.getByText(/Order line cancelled.*POST_PREP_WAIVER/i)).toBeVisible();
      |                                                                                ^ Error: expect(locator).toBeVisible() failed
  87  |     await manager.screenshot({path:path.join(shots,'manager-post-start-cancel.png'),fullPage:true});
  88  |     await waiter.setViewportSize({width:390,height:844});
  89  |     await waiter.getByRole('button',{name:'Refresh'}).click();
  90  |     await waiter.getByLabel('Confirm guests have departed the table').check();
  91  |     await waiter.getByRole('button',{name:/Close session & move to CLEANING/i}).click();
  92  |     await expect(waiter.getByText(/Table T1 session closed \(NO_CHARGE\)/i)).toBeVisible();
  93  |     await waiter.screenshot({path:path.join(shots,'no-charge-390.png'),fullPage:true});
  94  |     await waiter.getByRole('button',{name:'Refresh'}).click();
  95  |     await waiter.getByRole('button',{name:/T1 CLEANING/i}).click();
  96  |     await waiter.getByRole('button',{name:/Mark table clean/i}).click();
  97  |     await expect(waiter.getByRole('button',{name:/T1 AVAILABLE/i})).toBeVisible();
  98  |   } finally {
  99  |     writeFileSync(path.join(shots, '../responsive.json'), JSON.stringify(results, null, 2));
  100 |     for (const context of contexts) await context.close();
  101 |   }
  102 | });
  103 |
```
