# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: responsive.spec.ts >> Responsive role views and active workflow controls
- Location: docs\milestones\M2F_FINAL_ACCEPTANCE\probes\responsive.spec.ts:51:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByRole('button', { name: /T1 AVAILABLE/i })
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByRole('button', { name: /T1 AVAILABLE/i }) with timeout 5000ms
  - waiting for getByRole('button', { name: /T1 AVAILABLE/i })

```

```yaml
- banner:
  - paragraph: Ramanam · Waiter workspace
  - heading "Service workspace" [level=1]
  - button "Sign out"
- main:
  - paragraph: Live restaurant floor and dining-session activation.
  - text: Authorized
  - status: Authenticated waiter workspace · Actor verified by server
  - navigation "Waiter workspace sections":
    - button "Floor"
    - button "Orders"
    - button "POS"
    - button "Serving"
    - button "Requests"
  - alert: Table was modified. Refresh and retry.
  - paragraph: Available
  - paragraph: "7"
  - paragraph: Occupied
  - paragraph: "0"
  - paragraph: Cleaning
  - paragraph: "1"
  - paragraph: Disabled
  - paragraph: "0"
  - heading "Live floor" [level=2]
  - paragraph: Restaurant tables and active visits
  - button "Refresh"
  - heading "Main Hall" [level=3]
  - button "T1 CLEANING 4 seats":
    - text: T1 CLEANING
    - paragraph: 4 seats
  - button "T2 AVAILABLE 4 seats":
    - text: T2 AVAILABLE
    - paragraph: 4 seats
  - button "T3 AVAILABLE 4 seats":
    - text: T3 AVAILABLE
    - paragraph: 4 seats
  - button "T4 AVAILABLE 4 seats":
    - text: T4 AVAILABLE
    - paragraph: 4 seats
  - button "T5 AVAILABLE 6 seats":
    - text: T5 AVAILABLE
    - paragraph: 6 seats
  - heading "Courtyard" [level=3]
  - button "T6 AVAILABLE 4 seats":
    - text: T6 AVAILABLE
    - paragraph: 4 seats
  - button "T7 AVAILABLE 4 seats":
    - text: T7 AVAILABLE
    - paragraph: 4 seats
  - button "T8 AVAILABLE 2 seats":
    - text: T8 AVAILABLE
    - paragraph: 2 seats
  - heading "Table T1" [level=3]
  - status: Table T1 is in CLEANING state and cannot seat a new party until marked clean.
  - button "Mark table clean (AVAILABLE)"
- navigation "Mobile workspace navigation":
  - button "Live floor"
  - button "Orders"
  - button "POS"
  - button "Serving"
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
  38  |           hit: hit?.tagName + ':' + (hit?.textContent ?? '').trim().slice(0, 45),
  39  |           focused: document.activeElement === element };
  40  |       });
  41  |       controls.push(control);
  42  |     }
  43  |     results.push({ view, width, geometry, controls });
  44  |     if (width === 768 || width === 779) {
  45  |       await page.evaluate(() => window.scrollTo(0, 0));
  46  |       await page.screenshot({ path: path.join(shots, view + '-' + width + '.png'), fullPage: true });
  47  |     }
  48  |   }
  49  | }
  50  |
  51  | test('Responsive role views and active workflow controls', async ({ browser }) => {
  52  |   const contexts = await Promise.all([browser.newContext(), browser.newContext(), browser.newContext()]);
  53  |   const [waiter, kitchen, manager] = await Promise.all(contexts.map((c) => c.newPage()));
  54  |   try {
  55  |     await login(waiter, 'waiter');
  56  |     await waiter.getByRole('button', { name: /T1/ }).first().click();
  57  |     await waiter.getByRole('button', { name: 'Activate table' }).click();
  58  |     await expect(waiter.getByText(/Table T1 activated/)).toBeVisible();
  59  |     await waiter.getByRole('button', { name: 'New POS order' }).click();
  60  |     await waiter.getByPlaceholder('Search Ramanam menu...').fill('Masala Dosa');
  61  |     await waiter.getByRole('button', { name: 'Add Masala Dosa to POS order' }).click();
  62  |     await waiter.getByRole('button', { name: /Confirm & send to kitchen/i }).click();
  63  |     await expect(waiter.getByText(/POS order .* sent to kitchen/i)).toBeVisible();
  64  |     await waiter.getByRole('button', { name: 'Live floor' }).click();
  65  |     await waiter.getByRole('button', { name: /T1/ }).first().click();
  66  |     await expect(waiter.getByRole('button', { name: 'Cancel item' })).toBeVisible();
  67  |     await measure(waiter, 'waiter-queued');
  68  |     await login(kitchen, 'kitchen');
  69  |     await kitchen.setViewportSize({ width: 320, height: 800 });
  70  |     await kitchen.getByRole('tab', { name: /^Dosa\b/ }).click();
  71  |     await kitchen.getByRole('button', { name: 'Report issue' }).first().click();
  72  |     await kitchen.getByPlaceholder(/Ingredient out of stock/i).fill('Responsive verification');
  73  |     await kitchen.getByRole('button', { name: 'Confirm block' }).click();
  74  |     await expect(kitchen.getByText('QUEUED · BLOCKED')).toBeVisible();
  75  |     await measure(kitchen, 'kitchen-blocked');
  76  |     await kitchen.getByRole('button', { name: 'Unblock task' }).click();
  77  |     await expect(kitchen.getByRole('button', { name: 'Start preparing' }).first()).toBeEnabled();
  78  |     await kitchen.getByRole('button', { name: 'Start preparing' }).first().click();
  79  |     await expect(kitchen.getByRole('button', { name: 'Mark ready' }).first()).toBeVisible();
  80  |     await login(manager, 'manager');
  81  |     await manager.goto(base + '/ops/cashier', { waitUntil: 'domcontentloaded' });
  82  |     await manager.getByRole('button', { name: 'Select Table T1 bill' }).click();
  83  |     await measure(manager, 'manager-bill');
  84  |     await manager.getByRole('button', { name: 'Cancel item' }).first().click();
  85  |     await manager.getByPlaceholder('Reason for post-start or queued cancellation').fill('Equipment issue');
  86  |     await manager.getByRole('button', { name: 'Confirm cancel line' }).click();
  87  |     await expect(manager.getByText(/Order line cancelled.*POST_PREP_WAIVER/i)).toBeVisible({timeout:30000});
  88  |     await manager.screenshot({path:path.join(shots,'manager-post-start-cancel.png'),fullPage:true});
  89  |     await waiter.setViewportSize({width:390,height:844});
  90  |     await waiter.getByRole('button',{name:'Refresh'}).click();
  91  |     await waiter.getByLabel('Confirm guests have departed the table').check();
  92  |     await waiter.getByRole('button',{name:/Close session & move to CLEANING/i}).click();
  93  |     await expect(waiter.getByText(/Table T1 session closed \(NO_CHARGE\)/i)).toBeVisible();
  94  |     await waiter.screenshot({path:path.join(shots,'no-charge-390.png'),fullPage:true});
  95  |     await waiter.getByRole('button',{name:'Refresh'}).click();
  96  |     await waiter.getByRole('button',{name:/T1 CLEANING/i}).click();
  97  |     await waiter.getByRole('button',{name:/Mark table clean/i}).click();
> 98  |     await expect(waiter.getByRole('button',{name:/T1 AVAILABLE/i})).toBeVisible();
      |                                                                     ^ Error: expect(locator).toBeVisible() failed
  99  |   } finally {
  100 |     writeFileSync(path.join(shots, '../responsive.json'), JSON.stringify(results, null, 2));
  101 |     for (const context of contexts) await context.close();
  102 |   }
  103 | });
  104 |
```
