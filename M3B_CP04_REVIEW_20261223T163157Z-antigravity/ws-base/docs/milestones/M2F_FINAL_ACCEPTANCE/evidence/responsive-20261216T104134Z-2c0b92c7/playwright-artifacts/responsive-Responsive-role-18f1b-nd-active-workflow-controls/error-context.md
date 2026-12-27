# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: responsive.spec.ts >> Responsive role views and active workflow controls
- Location: docs\milestones\M2F_FINAL_ACCEPTANCE\probes\responsive.spec.ts:60:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByRole('button', { name: /T1 AVAILABLE/i })
Expected: visible
Timeout: 30000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByRole('button', { name: /T1 AVAILABLE/i }) with timeout 30000ms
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
  41  |       let reachableAfterCenterScroll = control.centerReachable;
  42  |       if (!control.centerReachable) {
  43  |         reachableAfterCenterScroll = await button.evaluate((element) => {
  44  |           element.scrollIntoView({block:'center'});
  45  |           const box=element.getBoundingClientRect();
  46  |           const hit=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2);
  47  |           return !!hit && (hit===element || element.contains(hit));
  48  |         });
  49  |       }
  50  |       controls.push({...control,reachableAfterCenterScroll});
  51  |     }
  52  |     results.push({ view, width, geometry, controls });
  53  |     if (width === 768 || width === 779) {
  54  |       await page.evaluate(() => window.scrollTo(0, 0));
  55  |       await page.screenshot({ path: path.join(shots, view + '-' + width + '.png'), fullPage: true });
  56  |     }
  57  |   }
  58  | }
  59  |
  60  | test('Responsive role views and active workflow controls', async ({ browser }) => {
  61  |   const contexts = await Promise.all([browser.newContext(), browser.newContext(), browser.newContext()]);
  62  |   const [waiter, kitchen, manager] = await Promise.all(contexts.map((c) => c.newPage()));
  63  |   try {
  64  |     await login(waiter, 'waiter');
  65  |     await waiter.getByRole('button', { name: /T1/ }).first().click();
  66  |     await waiter.getByRole('button', { name: 'Activate table' }).click();
  67  |     await expect(waiter.getByText(/Table T1 activated/)).toBeVisible();
  68  |     await waiter.getByRole('button', { name: 'New POS order' }).click();
  69  |     await waiter.getByPlaceholder('Search Ramanam menu...').fill('Masala Dosa');
  70  |     await waiter.getByRole('button', { name: 'Add Masala Dosa to POS order' }).click();
  71  |     await waiter.getByRole('button', { name: /Confirm & send to kitchen/i }).click();
  72  |     await expect(waiter.getByText(/POS order .* sent to kitchen/i)).toBeVisible();
  73  |     await waiter.getByRole('button', { name: 'Live floor' }).click();
  74  |     await waiter.getByRole('button', { name: /T1/ }).first().click();
  75  |     await expect(waiter.getByRole('button', { name: 'Cancel item' })).toBeVisible();
  76  |     await measure(waiter, 'waiter-queued');
  77  |     await login(kitchen, 'kitchen');
  78  |     await kitchen.setViewportSize({ width: 320, height: 800 });
  79  |     await kitchen.getByRole('tab', { name: /^Dosa\b/ }).click();
  80  |     await kitchen.getByRole('button', { name: 'Report issue' }).first().click();
  81  |     await kitchen.getByPlaceholder(/Ingredient out of stock/i).fill('Responsive verification');
  82  |     await kitchen.getByRole('button', { name: 'Confirm block' }).click();
  83  |     await expect(kitchen.getByText('QUEUED · BLOCKED')).toBeVisible();
  84  |     await measure(kitchen, 'kitchen-blocked');
  85  |     await kitchen.getByRole('button', { name: 'Unblock task' }).click();
  86  |     await expect(kitchen.getByRole('button', { name: 'Start preparing' }).first()).toBeEnabled();
  87  |     await kitchen.getByRole('button', { name: 'Start preparing' }).first().click();
  88  |     await expect(kitchen.getByRole('button', { name: 'Mark ready' }).first()).toBeVisible();
  89  |     await login(manager, 'manager');
  90  |     await manager.goto(base + '/ops/cashier', { waitUntil: 'domcontentloaded' });
  91  |     await manager.getByRole('button', { name: 'Select Table T1 bill' }).click();
  92  |     await measure(manager, 'manager-bill');
  93  |     await manager.getByRole('button', { name: 'Cancel item' }).first().click();
  94  |     await manager.getByPlaceholder('Reason for post-start or queued cancellation').fill('Equipment issue');
  95  |     await manager.getByRole('button', { name: 'Confirm cancel line' }).click();
  96  |     await expect(manager.getByText(/Order line cancelled.*POST_PREP_WAIVER/i)).toBeVisible({timeout:30000});
  97  |     await manager.screenshot({path:path.join(shots,'manager-post-start-cancel.png'),fullPage:true});
  98  |     await waiter.setViewportSize({width:390,height:844});
  99  |     await waiter.getByRole('button',{name:'Refresh'}).click();
  100 |     await waiter.getByLabel('Confirm guests have departed the table').check();
  101 |     await waiter.getByRole('button',{name:/Close session & move to CLEANING/i}).click();
  102 |     await expect(waiter.getByText(/Table T1 session closed \(NO_CHARGE\)/i)).toBeVisible();
  103 |     await waiter.screenshot({path:path.join(shots,'no-charge-390.png'),fullPage:true});
  104 |     await waiter.getByRole('button',{name:'Refresh'}).click();
  105 |     await waiter.getByRole('button',{name:/T1 CLEANING/i}).click();
  106 |     const firstClean = waiter.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/mark-clean'));
  107 |     await waiter.getByRole('button',{name:/Mark table clean/i}).click();
  108 |     const firstStatus = (await firstClean).status();
  109 |     let retryStatus: number | null = null;
  110 |     if (firstStatus === 409) {
  111 |       const refreshed = waiter.waitForResponse((r) => r.request().method() === 'GET' && r.url().endsWith('/staff/floor'));
  112 |       await waiter.getByRole('button',{name:'Refresh'}).click();
  113 |       await (await refreshed).finished();
  114 |       await waiter.waitForTimeout(500);
  115 |       const retry = waiter.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/mark-clean'));
  116 |       await waiter.getByRole('button',{name:/Mark table clean/i}).click();
  117 |       retryStatus = (await retry).status();
  118 |     }
  119 |     results.push({view:'mark-clean-390',firstStatus,retryStatus});
> 120 |     await expect(waiter.getByRole('button',{name:/T1 AVAILABLE/i})).toBeVisible({timeout:30000});
      |                                                                     ^ Error: expect(locator).toBeVisible() failed
  121 |   } finally {
  122 |     writeFileSync(path.join(shots, '../responsive.json'), JSON.stringify(results, null, 2));
  123 |     for (const context of contexts) await context.close();
  124 |   }
  125 | });
  126 |
```
