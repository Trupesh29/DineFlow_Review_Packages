# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m2f-exceptions-recovery-closure.spec.ts >> M2F Ramanam — Corrections, Staff Cancellation, Financial Recovery & Table Turnover >> Waiter queued cancel (₹340), Kitchen block disabled DOM + unblock, Manager post-start cancel, Reversal+Re-settle, and Closure+Mark clean (desktop + 390px)
- Location: .verification-cache\r04hc-repro\cascade\m2f-exceptions-recovery-closure.spec.ts:118:3

# Error details

```
Error: R04HC-SIMULATED-STALL: test 1 stops before cancelling, leaving T1 tickets queued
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
        - button "Live floor" [ref=e11]
        - button "Orders M2C" [ref=e13]:
          - generic [ref=e14]: Orders
          - generic [ref=e15]: M2C
        - button "POS M2C" [ref=e16]:
          - generic [ref=e17]: POS
          - generic [ref=e18]: M2C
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
        - heading "Service workspace" [level=1] [ref=e33]
      - generic [ref=e34]:
        - generic [ref=e35]: Rahul Verma
        - button "Sign out" [ref=e36]
    - main [ref=e40]:
      - generic [ref=e41]:
        - generic [ref=e42]:
          - generic [ref=e43]:
            - paragraph [ref=e44]: Live restaurant floor and dining-session activation.
            - generic [ref=e45]: Authorized
          - status [ref=e47]:
            - generic [ref=e51]: Authenticated waiter workspace · Actor verified by server
        - generic [ref=e52]:
          - generic [ref=e53]:
            - generic [ref=e54]:
              - paragraph [ref=e55]: Available
              - paragraph [ref=e56]: "7"
            - generic [ref=e57]:
              - paragraph [ref=e58]: Occupied
              - paragraph [ref=e59]: "1"
            - generic [ref=e60]:
              - paragraph [ref=e61]: Cleaning
              - paragraph [ref=e62]: "0"
            - generic [ref=e63]:
              - paragraph [ref=e64]: Disabled
              - paragraph [ref=e65]: "0"
          - generic [ref=e66]:
            - generic [ref=e67]:
              - generic [ref=e68]:
                - generic [ref=e69]:
                  - heading "Live floor" [level=2] [ref=e70]
                  - paragraph [ref=e71]: Restaurant tables and active visits
                - button "Refresh" [ref=e72]
              - generic [ref=e73]:
                - generic [ref=e74]:
                  - heading "Main Hall" [level=3] [ref=e75]
                  - generic [ref=e76]:
                    - button "T1 OCCUPIED 2 guests" [active] [ref=e77]:
                      - generic [ref=e78]:
                        - generic [ref=e79]: T1
                        - generic [ref=e80]: OCCUPIED
                      - paragraph [ref=e81]: 2 guests
                    - button "T2 AVAILABLE 4 seats" [ref=e82]:
                      - generic [ref=e83]:
                        - generic [ref=e84]: T2
                        - generic [ref=e85]: AVAILABLE
                      - paragraph [ref=e86]: 4 seats
                    - button "T3 AVAILABLE 4 seats" [ref=e87]:
                      - generic [ref=e88]:
                        - generic [ref=e89]: T3
                        - generic [ref=e90]: AVAILABLE
                      - paragraph [ref=e91]: 4 seats
                    - button "T4 AVAILABLE 4 seats" [ref=e92]:
                      - generic [ref=e93]:
                        - generic [ref=e94]: T4
                        - generic [ref=e95]: AVAILABLE
                      - paragraph [ref=e96]: 4 seats
                    - button "T5 AVAILABLE 6 seats" [ref=e97]:
                      - generic [ref=e98]:
                        - generic [ref=e99]: T5
                        - generic [ref=e100]: AVAILABLE
                      - paragraph [ref=e101]: 6 seats
                - generic [ref=e102]:
                  - heading "Courtyard" [level=3] [ref=e103]
                  - generic [ref=e104]:
                    - button "T6 AVAILABLE 4 seats" [ref=e105]:
                      - generic [ref=e106]:
                        - generic [ref=e107]: T6
                        - generic [ref=e108]: AVAILABLE
                      - paragraph [ref=e109]: 4 seats
                    - button "T7 AVAILABLE 4 seats" [ref=e110]:
                      - generic [ref=e111]:
                        - generic [ref=e112]: T7
                        - generic [ref=e113]: AVAILABLE
                      - paragraph [ref=e114]: 4 seats
                    - button "T8 AVAILABLE 2 seats" [ref=e115]:
                      - generic [ref=e116]:
                        - generic [ref=e117]: T8
                        - generic [ref=e118]: AVAILABLE
                      - paragraph [ref=e119]: 2 seats
            - generic [ref=e120]:
              - heading "Table T1" [level=3] [ref=e121]
              - generic [ref=e122]:
                - paragraph [ref=e123]: Main Hall · Active visit · 2 guests
                - generic [ref=e124]:
                  - generic [ref=e125]:
                    - generic [ref=e126]: Session status
                    - generic [ref=e127]: OPEN
                  - generic [ref=e128]:
                    - generic [ref=e129]: Primary waiter
                    - generic [ref=e130]: Rahul Verma
                  - generic [ref=e131]:
                    - generic [ref=e132]: Guest access
                    - generic [ref=e133]: Not yet verified
                - generic [ref=e134]:
                  - generic [ref=e135]:
                    - generic [ref=e136]:
                      - generic [ref=e137]: Accepted orders
                      - generic [ref=e138]: "1"
                    - generic [ref=e139]:
                      - generic [ref=e140]: Pending QR orders
                      - generic [ref=e141]: "0"
                    - generic [ref=e142]:
                      - generic [ref=e143]: Accepted total before cancellations
                      - generic [ref=e144]: ₹420.00
                  - generic [ref=e145]:
                    - paragraph [ref=e146]: Accepted lines
                    - generic [ref=e148]:
                      - generic [ref=e149]:
                        - paragraph [ref=e150]: 2 × Masala Dosa
                        - paragraph [ref=e151]: ORD-171141-388 · QUEUED · ₹340.00
                      - button "Cancel item" [ref=e152]
                    - generic [ref=e154]:
                      - generic [ref=e155]:
                        - paragraph [ref=e156]: 1 × South Indian Filter Coffee
                        - paragraph [ref=e157]: ORD-171141-388 · QUEUED · ₹80.00
                      - button "Cancel item" [ref=e158]
                  - button "New POS order" [ref=e160]
                  - generic [ref=e161]:
                    - paragraph [ref=e162]: Session closure & turnover
                    - generic [ref=e163] [cursor=pointer]:
                      - checkbox "Confirm guests have departed the table" [ref=e164]
                      - generic [ref=e165]: Confirm guests have departed the table
                    - button "Close session & move to CLEANING" [disabled] [ref=e166]
```

# Test source

```ts
  68  |           resolve({ ready: false, closed: true, frames });
  69  |         }
  70  |         if (msg.includes('df:ready')) {
  71  |           ready = true;
  72  |           clearTimeout(timer);
  73  |           ws.close();
  74  |           resolve({ ready: true, closed: false, frames });
  75  |         }
  76  |       };
  77  |       ws.onclose = () => {
  78  |         clearTimeout(timer);
  79  |         resolve({ ready, closed: true, frames });
  80  |       };
  81  |       ws.onerror = () => {
  82  |         clearTimeout(timer);
  83  |         resolve({ ready, closed: true, frames });
  84  |       };
  85  |     });
  86  |   });
  87  | }
  88  | 
  89  | const BASE = process.env.BASE_URL || 'http://127.0.0.1:8080';
  90  | const SHOT_DIR = process.env.M2F_SHOT_DIR || 'docs/evidence/verification-runs/M2F_RAMANAM/latest/screenshots';
  91  | const DEMO_PASS = process.env.DEMO_STAFF_PASSWORD || 'DineFlowDemo!2026';
  92  | const VERIFY_DB = process.env.VERIFY_DB_NAME || '';
  93  | 
  94  | function lookupTableQr(tableNumber: string): string {
  95  |   if (!VERIFY_DB) throw new Error('VERIFY_DB_NAME is required');
  96  |   return execFileSync(
  97  |     'docker',
  98  |     [
  99  |       'exec',
  100 |       'dineflow-postgres-test',
  101 |       'psql',
  102 |       '-U',
  103 |       'dineflow_test',
  104 |       '-d',
  105 |       VERIFY_DB,
  106 |       '-t',
  107 |       '-A',
  108 |       '-c',
  109 |       `SELECT qr_identifier FROM restaurant_tables WHERE table_number='${tableNumber}' LIMIT 1;`,
  110 |     ],
  111 |     { encoding: 'utf8' },
  112 |   ).trim();
  113 | }
  114 | 
  115 | test.describe('M2F Ramanam — Corrections, Staff Cancellation, Financial Recovery & Table Turnover', () => {
  116 |   test.setTimeout(240_000);
  117 | 
  118 |   test('Waiter queued cancel (₹340), Kitchen block disabled DOM + unblock, Manager post-start cancel, Reversal+Re-settle, and Closure+Mark clean (desktop + 390px)', async ({
  119 |     browser,
  120 |   }) => {
  121 |     const t1Qr = lookupTableQr('T1');
  122 | 
  123 |     const waiterCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  124 |     const kitchenCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  125 |     const managerCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  126 |     const guestCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  127 | 
  128 |     const waiterPage = await waiterCtx.newPage();
  129 |     const kitchenPage = await kitchenCtx.newPage();
  130 |     const managerPage = await managerCtx.newPage();
  131 |     const guestPage = await guestCtx.newPage();
  132 | 
  133 |     // 1. Login Waiter, Kitchen, Manager
  134 |     for (const [page, email, expectedUrl] of [
  135 |       [waiterPage, 'waiter@ramanam.demo', /\/ops\/waiter/],
  136 |       [kitchenPage, 'kitchen@ramanam.demo', /\/ops\/kitchen/],
  137 |       [managerPage, 'manager@ramanam.demo', /\/ops\/owner/],
  138 |     ] as const) {
  139 |       await page.goto(`${BASE}/ops/login`);
  140 |       await page.getByLabel('Email').fill(email);
  141 |       await page.getByRole('textbox', { name: 'Password' }).fill(DEMO_PASS);
  142 |       await page.getByRole('button', { name: 'Sign in' }).click();
  143 |       await expect(page).toHaveURL(expectedUrl, { timeout: 15_000 });
  144 |     }
  145 | 
  146 |     // 2. Waiter activates Table T1 and Guest views QR
  147 |     await waiterPage.getByRole('button', { name: /T1/i }).first().click();
  148 |     await waiterPage.getByRole('button', { name: 'Activate table' }).click();
  149 |     await expect(waiterPage.getByText(/Table T1 activated/i)).toBeVisible({ timeout: 10_000 });
  150 | 
  151 |     await guestPage.goto(`${BASE}/guest/table/${t1Qr}`);
  152 |     await expect(guestPage.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 15_000 });
  153 | 
  154 |     // 3. Waiter places POS order on T1: 2 x Masala Dosa (₹340) + 1 x South Indian Filter Coffee (₹80)
  155 |     await waiterPage.getByRole('button', { name: 'New POS order' }).click();
  156 |     await waiterPage.getByPlaceholder('Search Ramanam menu...').fill('Masala Dosa');
  157 |     await waiterPage.getByRole('button', { name: 'Add Masala Dosa to POS order' }).click();
  158 |     await waiterPage.getByRole('button', { name: 'Add Masala Dosa to POS order' }).click();
  159 |     await waiterPage.getByPlaceholder('Search Ramanam menu...').fill('South Indian Filter Coffee');
  160 |     await waiterPage.getByRole('button', { name: 'Add South Indian Filter Coffee to POS order' }).click();
  161 |     await waiterPage.getByRole('button', { name: /Confirm & send to kitchen/i }).click();
  162 |     await expect(waiterPage.getByText(/POS order .* sent to kitchen/i)).toBeVisible({ timeout: 10_000 });
  163 | 
  164 |     // 4. M2F-UI-CANCEL + V05: Waiter cancels queued 2 x Masala Dosa (₹340 adjustment) leaving ₹84.00 Filter Coffee
  165 |     await waiterPage.getByRole('button', { name: 'Live floor' }).click();
  166 |     await waiterPage.getByRole('button', { name: /T1/i }).first().click();
  167 |     await expect(waiterPage.getByRole('button', { name: 'Cancel item' })).toHaveCount(2);
> 168 |     throw new Error('R04HC-SIMULATED-STALL: test 1 stops before cancelling, leaving T1 tickets queued');
      |           ^ Error: R04HC-SIMULATED-STALL: test 1 stops before cancelling, leaving T1 tickets queued
  169 | 
  170 |     // Hold a genuine in-flight GET /api/v1/staff/orders request (triggered by re-selecting T1) while cancelling, then release it after reconciliation
  171 |     let releaseHeldOrdersGet!: () => void;
  172 |     const heldOrdersGetPromise = new Promise<void>((resolve) => {
  173 |       releaseHeldOrdersGet = resolve;
  174 |     });
  175 |     let heldOrdersGetSeen!: () => void;
  176 |     const heldOrdersGetSeenPromise = new Promise<void>((resolve) => {
  177 |       heldOrdersGetSeen = resolve;
  178 |     });
  179 |     await waiterPage.getByRole('button', { name: /T2/i }).first().click();
  180 |     await waiterPage.route('**/api/v1/staff/orders*', async (route) => {
  181 |       if (route.request().method() === 'GET') {
  182 |         const response = await route.fetch();
  183 |         heldOrdersGetSeen();
  184 |         await heldOrdersGetPromise;
  185 |         await route.fulfill({ response });
  186 |       } else {
  187 |         await route.continue();
  188 |       }
  189 |     }, { times: 1 });
  190 |     await waiterPage.getByRole('button', { name: /T1/i }).first().click();
  191 |     await heldOrdersGetSeenPromise;
  192 | 
  193 |     await waiterPage.getByRole('button', { name: 'Cancel item' }).first().click();
  194 |     await waiterPage.getByPlaceholder('Reason for queued cancellation').fill('Guest changed mind on dosa');
  195 |     await waiterPage.getByRole('button', { name: 'Confirm cancel line' }).click();
  196 |     await expect(waiterPage.getByText(/Cancelled entire line.*340\.00/i)).toBeVisible({ timeout: 10_000 });
  197 |     // V05: Immediately after success, Masala Dosa is CANCELLED and only Filter Coffee retains Cancel item
  198 |     await expect(waiterPage.getByRole('button', { name: 'Cancel item' })).toHaveCount(1);
  199 | 
  200 |     // Release the genuine held pre-cancellation in-flight GET and verify CANCELLED is not overwritten
  201 |     releaseHeldOrdersGet();
  202 |     await expect(waiterPage.getByRole('button', { name: 'Cancel item' })).toHaveCount(1);
  203 |     await waiterPage.screenshot({ path: `${SHOT_DIR}/m2f-waiter-queued-cancel-desktop.png` });
  204 | 
  205 |     // 5. V01: Kitchen blocks Filter Coffee, verifies Start preparing is disabled in DOM (1440px & 320px), then unblocks & starts
  206 |     await kitchenPage.getByRole('tab', { name: /^Beverages\b/ }).click();
  207 |     await kitchenPage.getByRole('button', { name: 'Report issue' }).first().click();
  208 |     await kitchenPage.getByPlaceholder(/Ingredient out of stock/i).fill('Filter decoction brewing');
  209 |     await kitchenPage.getByRole('button', { name: 'Confirm block' }).click();
  210 |     await expect(kitchenPage.getByText('QUEUED · BLOCKED')).toBeVisible({ timeout: 10_000 });
  211 |     await expect(kitchenPage.getByRole('button', { name: 'Start preparing' }).first()).toBeDisabled();
  212 |     await kitchenPage.setViewportSize({ width: 320, height: 640 });
  213 |     await expect(kitchenPage.getByRole('button', { name: 'Start preparing' }).first()).toBeDisabled();
  214 |     const overflow320 = await kitchenPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  215 |     expect(overflow320).toBe(false);
  216 |     // Keyboard Tab traversal at 320px must never focus disabled Start preparing
  217 |     for (let i = 0; i < 12; i++) {
  218 |       await kitchenPage.keyboard.press('Tab');
  219 |       const focusedText = await kitchenPage.evaluate(() => document.activeElement?.textContent?.trim() ?? '');
  220 |       expect(focusedText).not.toBe('Start preparing');
  221 |     }
  222 |     await kitchenPage.setViewportSize({ width: 1440, height: 900 });
  223 |     await kitchenPage.screenshot({ path: `${SHOT_DIR}/m2f-kitchen-blocked-desktop.png` });
  224 | 
  225 |     await kitchenPage.getByRole('button', { name: 'Unblock task' }).click();
  226 |     await expect(kitchenPage.getByRole('button', { name: 'Start preparing' }).first()).toBeEnabled({ timeout: 10_000 });
  227 |     await kitchenPage.getByRole('button', { name: 'Start preparing' }).first().click();
  228 |     await kitchenPage.getByRole('button', { name: 'Mark ready' }).first().click();
  229 | 
  230 |     // Waiter serves Filter Coffee
  231 |     await waiterPage.getByRole('button', { name: /Serving/i }).first().click();
  232 |     await waiterPage.getByRole('button', { name: 'Mark served' }).first().click();
  233 | 
  234 |     // 6. Manager opens Cashier view (/ops/cashier), sees ₹84.00 payable, tests UNCERTAIN -> FAILED -> CONFIRMED -> Reverse -> Re-settle Cash
  235 |     await managerPage.goto(`${BASE}/ops/cashier`);
  236 |     await expect(managerPage.getByRole('button', { name: 'Select Table T1 bill' })).toBeVisible({ timeout: 15_000 });
  237 |     await managerPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
  238 |     await expect(managerPage.getByText('₹84.00').first()).toBeVisible({ timeout: 10_000 });
  239 | 
  240 |     await managerPage.getByRole('button', { name: 'Begin checkout' }).click();
  241 |     await expect(managerPage.getByText(/Checkout started/i)).toBeVisible({ timeout: 10_000 });
  242 | 
  243 |     await managerPage.getByRole('button', { name: 'Finalize bill' }).click();
  244 |     await expect(managerPage.getByText(/Bill finalized/i)).toBeVisible({ timeout: 10_000 });
  245 | 
  246 |     await managerPage.getByRole('button', { name: 'External UPI', exact: true }).click();
  247 |     await managerPage.getByRole('button', { name: 'Uncertain', exact: true }).click();
  248 |     await managerPage.getByRole('button', { name: /Record verified external payment/i }).click();
  249 |     await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
  250 |     await expect(managerPage.getByText(/Payment outcome uncertain/i)).toBeVisible({ timeout: 10_000 });
  251 | 
  252 |     await managerPage.getByRole('button', { name: 'Mark payment failed' }).click();
  253 |     await expect(managerPage.getByText(/marked failed/i)).toBeVisible({ timeout: 10_000 });
  254 | 
  255 |     await managerPage.getByRole('button', { name: 'External UPI', exact: true }).click();
  256 |     await managerPage.getByRole('button', { name: 'Verified', exact: true }).click();
  257 |     await managerPage.getByLabel(/I have verified full payment receipt/i).check();
  258 |     await managerPage.getByRole('button', { name: /Record verified external payment/i }).click();
  259 |     await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
  260 |     await expect(managerPage.getByText(/Receipt .* issued/i)).toBeVisible({ timeout: 10_000 });
  261 | 
  262 |     await managerPage.getByRole('tab', { name: /Transactions/i }).click();
  263 |     await managerPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
  264 |     await managerPage.getByRole('button', { name: 'Reverse settlement' }).click();
  265 |     await managerPage.getByPlaceholder('Reason for reversing settlement').fill('Switch to cash payment');
  266 |     await managerPage.getByRole('button', { name: 'Confirm settlement reversal' }).click();
  267 |     await expect(managerPage.getByText(/Settlement reversed/i)).toBeVisible({ timeout: 10_000 });
  268 | 
```