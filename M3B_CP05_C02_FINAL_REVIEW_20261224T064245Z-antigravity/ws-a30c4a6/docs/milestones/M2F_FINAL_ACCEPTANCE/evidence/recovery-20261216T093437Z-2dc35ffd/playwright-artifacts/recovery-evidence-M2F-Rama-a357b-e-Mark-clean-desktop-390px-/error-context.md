# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: recovery-evidence.spec.ts >> M2F Ramanam — Corrections, Staff Cancellation, Financial Recovery & Table Turnover >> Waiter queued cancel (₹340), Kitchen block disabled DOM + unblock, Manager post-start cancel, Reversal+Re-settle, and Closure+Mark clean (desktop + 390px)
- Location: docs\milestones\M2F_FINAL_ACCEPTANCE\probes\recovery-evidence.spec.ts:33:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText(/Checkout reopened/i)
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText(/Checkout reopened/i) with timeout 5000ms
  - waiting for getByText(/Checkout reopened/i)

```

```yaml
- banner:
  - paragraph: Ramanam · Cashier workspace
  - heading "Checkout command center" [level=1]
  - button "Sign out"
- main:
  - paragraph: Review visits, finalize bills, and record verified payments.
  - text: Authorized
  - status: Authenticated cashier workspace · Actor verified by server
  - paragraph: Bill requests
  - paragraph: "0"
  - paragraph: Outstanding (1)
  - paragraph: ₹84.00
  - paragraph: Collected (0)
  - paragraph: ₹0.00
  - tablist "Cashier views":
    - tab "Checkout queue (1)" [selected]
    - tab "Transactions (0)"
  - button "Refresh billing data": Refresh
  - status: Bill finalized. Immutable payable revision locked.
  - button "Back to queue"
  - paragraph: Table T1 · Main Hall
  - heading "Table T1 — Bill review" [level=2]
  - paragraph: 1 accepted order · Visit OPEN
  - text: DRAFT
  - paragraph: 2 × Masala Dosa
  - paragraph: ORD-093640-411 · Dosa · Adjusted (Guest changed mind on dosa)
  - text: ₹340.00
  - paragraph: 1 × South Indian Filter Coffee
  - paragraph: ORD-093640-411 · Beverages · Served
  - text: ₹80.00
  - button "Waive"
  - text: Food subtotal ₹420.00 Adjustments / waivers -₹340.00 Demo CGST (2.5%) ₹2.00 Demo SGST (2.5%) ₹2.00 Total payable ₹84.00
  - paragraph: Demonstration tax (Demo GST (2.5% CGST + 2.5% SGST) — Non-fiscal academic policy) — not a statutory tax invoice.
  - button "Begin checkout"
```

# Test source

```ts
  24  |       `SELECT qr_identifier FROM restaurant_tables WHERE table_number='${tableNumber}' LIMIT 1;`,
  25  |     ],
  26  |     { encoding: 'utf8' },
  27  |   ).trim();
  28  | }
  29  |
  30  | test.describe('M2F Ramanam — Corrections, Staff Cancellation, Financial Recovery & Table Turnover', () => {
  31  |   test.setTimeout(480_000);
  32  |
  33  |   test('Waiter queued cancel (₹340), Kitchen block disabled DOM + unblock, Manager post-start cancel, Reversal+Re-settle, and Closure+Mark clean (desktop + 390px)', async ({
  34  |     browser,
  35  |   }) => {
  36  |     const t1Qr = lookupTableQr('T1');
  37  |
  38  |     const waiterCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  39  |     const kitchenCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  40  |     const managerCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  41  |     const guestCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  42  |
  43  |     const waiterPage = await waiterCtx.newPage();
  44  |     const kitchenPage = await kitchenCtx.newPage();
  45  |     const managerPage = await managerCtx.newPage();
  46  |     const guestPage = await guestCtx.newPage();
  47  |
  48  |     // 1. Login Waiter, Kitchen, Manager
  49  |     for (const [page, email, expectedUrl] of [
  50  |       [waiterPage, 'waiter@ramanam.demo', /\/ops\/waiter/],
  51  |       [kitchenPage, 'kitchen@ramanam.demo', /\/ops\/kitchen/],
  52  |       [managerPage, 'manager@ramanam.demo', /\/ops\/owner/],
  53  |     ] as const) {
  54  |       await page.goto(`${BASE}/ops/login`);
  55  |       await page.getByLabel('Email').fill(email);
  56  |       await page.getByRole('textbox', { name: 'Password' }).fill(DEMO_PASS);
  57  |       await page.getByRole('button', { name: 'Sign in' }).click();
  58  |       await expect(page).toHaveURL(expectedUrl, { timeout: 15_000 });
  59  |     }
  60  |
  61  |     // 2. Waiter activates Table T1 and Guest views QR
  62  |     await waiterPage.getByRole('button', { name: /T1/i }).first().click();
  63  |     await waiterPage.getByRole('button', { name: 'Activate table' }).click();
  64  |     await expect(waiterPage.getByText(/Table T1 activated/i)).toBeVisible({ timeout: 10_000 });
  65  |
  66  |     await guestPage.goto(`${BASE}/guest/table/${t1Qr}`);
  67  |     await expect(guestPage.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 15_000 });
  68  |
  69  |     // 3. Waiter places POS order on T1: 2 x Masala Dosa (₹340) + 1 x South Indian Filter Coffee (₹80)
  70  |     await waiterPage.getByRole('button', { name: 'New POS order' }).click();
  71  |     await waiterPage.getByPlaceholder('Search Ramanam menu...').fill('Masala Dosa');
  72  |     await waiterPage.getByRole('button', { name: 'Add Masala Dosa to POS order' }).click();
  73  |     await waiterPage.getByRole('button', { name: 'Add Masala Dosa to POS order' }).click();
  74  |     await waiterPage.getByPlaceholder('Search Ramanam menu...').fill('South Indian Filter Coffee');
  75  |     await waiterPage.getByRole('button', { name: 'Add South Indian Filter Coffee to POS order' }).click();
  76  |     await waiterPage.getByRole('button', { name: /Confirm & send to kitchen/i }).click();
  77  |     await expect(waiterPage.getByText(/POS order .* sent to kitchen/i)).toBeVisible({ timeout: 10_000 });
  78  |
  79  |     // 4. M2F-UI-CANCEL: Waiter cancels queued 2 x Masala Dosa (₹340 adjustment) leaving ₹84.00 Filter Coffee
  80  |     await waiterPage.getByRole('button', { name: 'Live floor' }).click();
  81  |     await waiterPage.getByRole('button', { name: /T1/i }).first().click();
  82  |     await waiterPage.getByRole('button', { name: 'Cancel item' }).first().click();
  83  |     await waiterPage.getByPlaceholder('Reason for queued cancellation').fill('Guest changed mind on dosa');
  84  |     await waiterPage.getByRole('button', { name: 'Confirm cancel line' }).click();
  85  |     await expect(waiterPage.getByText(/Cancelled entire line.*340\.00/i)).toBeVisible({ timeout: 10_000 });
  86  |     await waiterPage.screenshot({ path: `${SHOT_DIR}/m2f-waiter-queued-cancel-desktop.png` });
  87  |
  88  |     await kitchenPage.setViewportSize({ width: 320, height: 800 });
  89  |     // 5. V01: Kitchen blocks Filter Coffee, verifies Start preparing is disabled in DOM, then unblocks & starts
  90  |     await kitchenPage.getByRole('tab', { name: /^Beverages\b/ }).click();
  91  |     await kitchenPage.getByRole('button', { name: 'Report issue' }).first().click();
  92  |     await kitchenPage.getByPlaceholder(/Ingredient out of stock/i).fill('Filter decoction brewing');
  93  |     await kitchenPage.getByRole('button', { name: 'Confirm block' }).click();
  94  |     await expect(kitchenPage.getByText('QUEUED · BLOCKED')).toBeVisible({ timeout: 10_000 });
  95  |     await expect(kitchenPage.getByRole('button', { name: 'Start preparing' }).first()).toBeDisabled();
  96  |     await kitchenPage.screenshot({ path: `${SHOT_DIR}/m2f-kitchen-blocked-desktop.png` });
  97  |
  98  |     await kitchenPage.getByRole('button', { name: 'Unblock task' }).click();
  99  |     await expect(kitchenPage.getByRole('button', { name: 'Start preparing' }).first()).toBeEnabled({ timeout: 10_000 });
  100 |     await kitchenPage.getByRole('button', { name: 'Start preparing' }).first().click();
  101 |     await kitchenPage.getByRole('button', { name: 'Mark ready' }).first().click();
  102 |     await kitchenPage.setViewportSize({ width: 1440, height: 900 });
  103 |
  104 |     // Waiter serves Filter Coffee
  105 |     await waiterPage.getByRole('button', { name: /Serving/i }).first().click();
  106 |     await waiterPage.getByRole('button', { name: 'Mark served' }).first().click();
  107 |
  108 |     // 6. Manager opens Cashier view (/ops/cashier), sees ₹84.00 payable, tests UNCERTAIN -> FAILED -> CONFIRMED -> Reverse -> Re-settle Cash
  109 |     await managerPage.goto(`${BASE}/ops/cashier`);
  110 |     await expect(managerPage.getByRole('button', { name: 'Select Table T1 bill' })).toBeVisible({ timeout: 15_000 });
  111 |     await managerPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
  112 |     await expect(managerPage.getByText('₹84.00').first()).toBeVisible({ timeout: 10_000 });
  113 |
  114 |     await managerPage.setViewportSize({ width: 390, height: 844 });
  115 |     await managerPage.getByRole('button', { name: 'Begin checkout' }).click();
  116 |     await expect(managerPage.getByText(/Checkout started/i)).toBeVisible({ timeout: 10_000 });
  117 |
  118 |     await managerPage.getByRole('button', { name: 'Finalize bill' }).click();
  119 |     await expect(managerPage.getByText(/Bill finalized/i)).toBeVisible({ timeout: 10_000 });
  120 |     await managerPage.screenshot({ path: `${SHOT_DIR}/finalized-unpaid-390.png`, fullPage: true });
  121 |     await managerPage.getByRole('button', { name: 'Reopen finalized bill' }).click();
  122 |     await managerPage.getByPlaceholder('e.g. Guest requested additional dishes or line adjustment').fill('Guest requested a review');
  123 |     await managerPage.getByRole('button', { name: 'Confirm reopen' }).click();
> 124 |     await expect(managerPage.getByText(/Checkout reopened/i)).toBeVisible();
      |                                                               ^ Error: expect(locator).toBeVisible() failed
  125 |     await managerPage.screenshot({ path: `${SHOT_DIR}/reopened-superseded-390.png`, fullPage: true });
  126 |     await managerPage.getByRole('button', { name: 'Begin checkout' }).click();
  127 |     await managerPage.getByRole('button', { name: 'Finalize bill' }).click();
  128 |     await expect(managerPage.getByText(/Bill finalized/i)).toBeVisible();
  129 |     const revisionCounts = execFileSync('docker', ['exec','dineflow-postgres-test','psql','-U','dineflow_test','-d',VERIFY_DB,'-t','-A','-c',
  130 |       "SELECT count(*) FILTER (WHERE r.status='SUPERSEDED') || '|' || count(*) FILTER (WHERE r.status='CURRENT') FROM bill_revisions r JOIN bills b ON b.id=r.bill_id JOIN dining_sessions s ON s.id=b.session_id JOIN restaurant_tables t ON t.id=s.table_id WHERE t.table_number='T1'"], { encoding:'utf8' }).trim();
  131 |     expect(revisionCounts).toBe('1|1');
  132 |     await managerPage.setViewportSize({ width: 1440, height: 900 });
  133 |
  134 |     await managerPage.getByRole('button', { name: 'External UPI', exact: true }).click();
  135 |     await managerPage.getByRole('button', { name: 'Uncertain', exact: true }).click();
  136 |     await managerPage.getByRole('button', { name: /Record verified external payment/i }).click();
  137 |     await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
  138 |     await expect(managerPage.getByText(/Payment outcome uncertain/i)).toBeVisible({ timeout: 10_000 });
  139 |     await managerPage.screenshot({ path: `${SHOT_DIR}/payment-uncertain.png`, fullPage: true });
  140 |
  141 |     await managerPage.getByRole('button', { name: 'Mark payment failed' }).click();
  142 |     await expect(managerPage.getByText(/marked failed/i)).toBeVisible({ timeout: 10_000 });
  143 |     await managerPage.screenshot({ path: `${SHOT_DIR}/uncertainty-failed.png`, fullPage: true });
  144 |
  145 |     await managerPage.getByRole('button', { name: 'External UPI', exact: true }).click();
  146 |     await managerPage.getByRole('button', { name: 'Uncertain', exact: true }).click();
  147 |     await managerPage.getByRole('button', { name: /Record verified external payment/i }).click();
  148 |     await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
  149 |     await expect(managerPage.getByText(/Payment outcome uncertain/i)).toBeVisible();
  150 |     await managerPage.getByRole('button', { name: 'Confirm payment succeeded' }).click();
  151 |     await expect(managerPage.getByText(/Uncertain payment confirmed/i)).toBeVisible();
  152 |     await managerPage.screenshot({ path: `${SHOT_DIR}/uncertainty-confirmed.png`, fullPage: true });
  153 |     await managerPage.getByRole('tab', { name: /Transactions/i }).click();
  154 |     await managerPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
  155 |     await managerPage.getByRole('button', { name: 'Correct payment method' }).click();
  156 |     await managerPage.getByRole('button', { name: 'External Card', exact: true }).click();
  157 |     await managerPage.getByPlaceholder('Reason for payment method correction').fill('Recorded on card terminal');
  158 |     await managerPage.getByRole('button', { name: 'Save method correction' }).click();
  159 |     await expect(managerPage.getByText(/method.*corrected/i)).toBeVisible();
  160 |     await managerPage.screenshot({ path: `${SHOT_DIR}/method-corrected.png`, fullPage: true });
  161 |
  162 |     await managerPage.getByRole('tab', { name: /Transactions/i }).click();
  163 |     await managerPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
  164 |     await managerPage.getByRole('button', { name: 'Reverse settlement' }).click();
  165 |     await managerPage.getByPlaceholder('Reason for reversing settlement').fill('Switch to cash payment');
  166 |     await managerPage.getByRole('button', { name: 'Confirm settlement reversal' }).click();
  167 |     await expect(managerPage.getByText(/Settlement reversed/i)).toBeVisible({ timeout: 10_000 });
  168 |     await managerPage.screenshot({ path: `${SHOT_DIR}/reversed-receipt.png`, fullPage: true });
  169 |
  170 |     // M2F-A01: Verify Reopen finalized bill is NOT available on PAYMENT_REVERSED, then re-settle Cash
  171 |     await managerPage.getByRole('tab', { name: /Checkout queue/i }).click();
  172 |     await managerPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
  173 |     await expect(managerPage.getByRole('button', { name: 'Reopen finalized bill' })).toHaveCount(0);
  174 |
  175 |     await managerPage.getByRole('button', { name: 'Cash', exact: true }).click();
  176 |     await managerPage.getByPlaceholder(/84\.00/).fill('100');
  177 |     await managerPage.getByRole('button', { name: 'Review cash settlement' }).click();
  178 |     await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
  179 |     await expect(managerPage.getByText(/Receipt .* issued/i)).toBeVisible({ timeout: 10_000 });
  180 |     await managerPage.screenshot({ path: `${SHOT_DIR}/m2f-cashier-recovery-desktop.png` });
  181 |
  182 |     await managerPage.setViewportSize({ width: 390, height: 844 });
  183 |     await managerPage.screenshot({ path: `${SHOT_DIR}/m2f-cashier-recovery-390.png` });
  184 |
  185 |     // 7. V02/V03: Waiter closes T1 -> verifies immediate CLEANING state & counts -> Marks clean -> verifies immediate AVAILABLE
  186 |     await waiterPage.getByRole('button', { name: 'Live floor' }).click();
  187 |     await waiterPage.getByRole('button', { name: /T1/i }).first().click();
  188 |     await waiterPage.getByRole('button', { name: 'Refresh' }).click();
  189 |     await expect(waiterPage.getByText('CLOSING', { exact: true }).first()).toBeVisible();
  190 |     await waiterPage.getByLabel('Confirm guests have departed the table').check();
  191 |     await waiterPage.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
  192 |     await expect(waiterPage.getByText(/Table T1 session closed/i)).toBeVisible({ timeout: 10_000 });
  193 |     await expect(waiterPage.getByRole('button', { name: /T1 CLEANING/i })).toBeVisible({ timeout: 5_000 });
  194 |     await waiterPage.screenshot({ path: `${SHOT_DIR}/m2f-waiter-cleaning-desktop.png` });
  195 |
  196 |     await waiterPage.getByRole('button', { name: /Mark table clean/i }).click();
  197 |     await expect(waiterPage.getByText(/Table T1 marked clean and is now AVAILABLE/i)).toBeVisible({ timeout: 10_000 });
  198 |     await expect(waiterPage.getByRole('button', { name: /T1 AVAILABLE/i })).toBeVisible({ timeout: 5_000 });
  199 |
  200 |     await waiterPage.setViewportSize({ width: 390, height: 844 });
  201 |     await waiterPage.screenshot({ path: `${SHOT_DIR}/m2f-waiter-turnover-390.png` });
  202 |
  203 |     // 8. M2F-UI-CANCEL (Manager post-start cancellation on T2): Waiter opens T2 + orders Plain Dosa -> Kitchen starts -> Manager cancels PREPARING -> NO_CHARGE close
  204 |     await waiterPage.setViewportSize({ width: 1440, height: 900 });
  205 |     await waiterPage.getByRole('button', { name: /T2/i }).first().click();
  206 |     await waiterPage.getByRole('button', { name: 'Activate table' }).click();
  207 |     await expect(waiterPage.getByText(/Table T2 activated/i)).toBeVisible({ timeout: 10_000 });
  208 |
  209 |     await waiterPage.getByRole('button', { name: 'New POS order' }).click();
  210 |     await waiterPage.getByPlaceholder('Search Ramanam menu...').fill('Plain Dosa');
  211 |     await waiterPage.getByRole('button', { name: 'Add Plain Dosa to POS order' }).click();
  212 |     await waiterPage.getByRole('button', { name: /Confirm & send to kitchen/i }).click();
  213 |     await expect(waiterPage.getByText(/POS order .* sent to kitchen/i)).toBeVisible({ timeout: 10_000 });
  214 |
  215 |     await kitchenPage.getByRole('tab', { name: /^Dosa\b/ }).click();
  216 |     await kitchenPage.getByRole('button', { name: 'Start preparing' }).first().click();
  217 |     await expect(kitchenPage.getByRole('button', { name: 'Mark ready' }).first()).toBeVisible({ timeout: 10_000 });
  218 |
  219 |     // Waiter does NOT see Cancel item on PREPARING item
  220 |     await waiterPage.getByRole('button', { name: 'Live floor' }).click();
  221 |     await waiterPage.getByRole('button', { name: /T2/i }).first().click();
  222 |     await expect(waiterPage.getByRole('button', { name: 'Cancel item' })).toHaveCount(0);
  223 |
  224 |     // Manager cancels PREPARING Plain Dosa in Billing & Checkout
```
