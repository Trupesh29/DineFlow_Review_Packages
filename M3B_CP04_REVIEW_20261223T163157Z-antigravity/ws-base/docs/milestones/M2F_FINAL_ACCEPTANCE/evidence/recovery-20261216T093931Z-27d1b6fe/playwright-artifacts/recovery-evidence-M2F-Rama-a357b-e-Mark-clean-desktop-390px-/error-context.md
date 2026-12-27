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

Locator: getByText(/Table T1 marked clean and is now AVAILABLE/i)
Expected: visible
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText(/Table T1 marked clean and is now AVAILABLE/i) with timeout 10000ms
  - waiting for getByText(/Table T1 marked clean and is now AVAILABLE/i)

```

```yaml
- complementary:
  - text: D DineFlow
  - paragraph: Waiter workspace
  - navigation "Waiter workspace navigation":
    - button "Live floor"
    - button "Orders M2C"
    - button "POS M2C"
    - button "Serving M2D"
    - button "Requests M2D"
  - paragraph: Ramanam
  - paragraph: Authentic South Indian
  - paragraph: Rahul Verma · WAITER
- banner:
  - paragraph: Ramanam · Waiter workspace
  - heading "Service workspace" [level=1]
  - text: Rahul Verma
  - button "Sign out"
- main:
  - paragraph: Live restaurant floor and dining-session activation.
  - text: Authorized
  - status: Authenticated waiter workspace · Actor verified by server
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
```

# Test source

```ts
  105 |
  106 |     await kitchenPage.getByRole('button', { name: 'Unblock task' }).click();
  107 |     await expect(kitchenPage.getByRole('button', { name: 'Start preparing' }).first()).toBeEnabled({ timeout: 10_000 });
  108 |     await kitchenPage.getByRole('button', { name: 'Start preparing' }).first().click();
  109 |     await kitchenPage.getByRole('button', { name: 'Mark ready' }).first().click();
  110 |     await kitchenPage.setViewportSize({ width: 1440, height: 900 });
  111 |
  112 |     // Waiter serves Filter Coffee
  113 |     await waiterPage.getByRole('button', { name: /Serving/i }).first().click();
  114 |     await waiterPage.getByRole('button', { name: 'Mark served' }).first().click();
  115 |
  116 |     // 6. Manager opens Cashier view (/ops/cashier), sees ₹84.00 payable, tests UNCERTAIN -> FAILED -> CONFIRMED -> Reverse -> Re-settle Cash
  117 |     await managerPage.goto(`${BASE}/ops/cashier`);
  118 |     await expect(managerPage.getByRole('button', { name: 'Select Table T1 bill' })).toBeVisible({ timeout: 15_000 });
  119 |     await managerPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
  120 |     await expect(managerPage.getByText('₹84.00').first()).toBeVisible({ timeout: 10_000 });
  121 |
  122 |     await managerPage.setViewportSize({ width: 390, height: 844 });
  123 |     await managerPage.getByRole('button', { name: 'Begin checkout' }).click();
  124 |     await expect(managerPage.getByText(/Checkout started/i)).toBeVisible({ timeout: 10_000 });
  125 |
  126 |     await managerPage.getByRole('button', { name: 'Finalize bill' }).click();
  127 |     await expect(managerPage.getByText(/Bill finalized/i)).toBeVisible({ timeout: 10_000 });
  128 |     await managerPage.screenshot({ path: `${SHOT_DIR}/finalized-unpaid-390.png`, fullPage: true });
  129 |     await managerPage.getByRole('button', { name: 'Reopen finalized bill' }).click();
  130 |     await managerPage.getByPlaceholder('e.g. Guest requested additional dishes or line adjustment').fill('Guest requested a review');
  131 |     await managerPage.getByRole('button', { name: 'Confirm reopen' }).click();
  132 |     await expect(managerPage.getByRole('button', { name: 'Begin checkout' })).toBeVisible();
  133 |     await managerPage.screenshot({ path: `${SHOT_DIR}/reopened-superseded-390.png`, fullPage: true });
  134 |     await managerPage.getByRole('button', { name: 'Begin checkout' }).click();
  135 |     await managerPage.getByRole('button', { name: 'Finalize bill' }).click();
  136 |     await expect(managerPage.getByText(/Bill finalized/i)).toBeVisible();
  137 |     const revisionCounts = execFileSync('docker', ['exec','dineflow-postgres-test','psql','-U','dineflow_test','-d',VERIFY_DB,'-t','-A','-c',
  138 |       "SELECT count(*) FILTER (WHERE r.status='SUPERSEDED') || '|' || count(*) FILTER (WHERE r.status='CURRENT') FROM bill_revisions r JOIN bills b ON b.id=r.bill_id JOIN dining_sessions s ON s.id=b.session_id JOIN restaurant_tables t ON t.id=s.table_id WHERE t.table_number='T1'"], { encoding:'utf8' }).trim();
  139 |     expect(revisionCounts).toBe('1|1');
  140 |     await managerPage.setViewportSize({ width: 1440, height: 900 });
  141 |
  142 |     await managerPage.getByRole('button', { name: 'External UPI', exact: true }).click();
  143 |     await managerPage.getByRole('button', { name: 'Uncertain', exact: true }).click();
  144 |     await managerPage.getByRole('button', { name: /Record verified external payment/i }).click();
  145 |     await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
  146 |     await expect(managerPage.getByText(/Payment outcome uncertain/i)).toBeVisible({ timeout: 10_000 });
  147 |     await managerPage.screenshot({ path: `${SHOT_DIR}/payment-uncertain.png`, fullPage: true });
  148 |
  149 |     await managerPage.getByRole('button', { name: 'Mark payment failed' }).click();
  150 |     await expect(managerPage.getByText(/marked failed/i)).toBeVisible({ timeout: 10_000 });
  151 |     await managerPage.screenshot({ path: `${SHOT_DIR}/uncertainty-failed.png`, fullPage: true });
  152 |
  153 |     await managerPage.getByRole('button', { name: 'External UPI', exact: true }).click();
  154 |     await managerPage.getByRole('button', { name: 'Uncertain', exact: true }).click();
  155 |     await managerPage.getByRole('button', { name: /Record verified external payment/i }).click();
  156 |     await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
  157 |     await expect(managerPage.getByText(/Payment outcome uncertain/i)).toBeVisible();
  158 |     await managerPage.getByRole('button', { name: 'Confirm payment succeeded' }).click();
  159 |     await expect(managerPage.getByText(/Uncertain payment confirmed/i)).toBeVisible();
  160 |     await managerPage.screenshot({ path: `${SHOT_DIR}/uncertainty-confirmed.png`, fullPage: true });
  161 |     await managerPage.getByRole('tab', { name: /Transactions/i }).click();
  162 |     await managerPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
  163 |     await managerPage.getByRole('button', { name: 'Correct payment method' }).click();
  164 |     await managerPage.getByRole('button', { name: 'External Card', exact: true }).click();
  165 |     await managerPage.getByPlaceholder('Reason for payment method correction').fill('Recorded on card terminal');
  166 |     await managerPage.getByRole('button', { name: 'Save method correction' }).click();
  167 |     await expect(managerPage.getByText(/method.*corrected/i)).toBeVisible();
  168 |     await managerPage.screenshot({ path: `${SHOT_DIR}/method-corrected.png`, fullPage: true });
  169 |
  170 |     await managerPage.getByRole('tab', { name: /Transactions/i }).click();
  171 |     await managerPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
  172 |     await managerPage.getByRole('button', { name: 'Reverse settlement' }).click();
  173 |     await managerPage.getByPlaceholder('Reason for reversing settlement').fill('Switch to cash payment');
  174 |     await managerPage.getByRole('button', { name: 'Confirm settlement reversal' }).click();
  175 |     await expect(managerPage.getByText(/Settlement reversed/i)).toBeVisible({ timeout: 10_000 });
  176 |     await managerPage.screenshot({ path: `${SHOT_DIR}/reversed-receipt.png`, fullPage: true });
  177 |
  178 |     // M2F-A01: Verify Reopen finalized bill is NOT available on PAYMENT_REVERSED, then re-settle Cash
  179 |     await managerPage.getByRole('tab', { name: /Checkout queue/i }).click();
  180 |     await managerPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
  181 |     await expect(managerPage.getByRole('button', { name: 'Reopen finalized bill' })).toHaveCount(0);
  182 |
  183 |     await managerPage.getByRole('button', { name: 'Cash', exact: true }).click();
  184 |     await managerPage.getByPlaceholder(/84\.00/).fill('100');
  185 |     await managerPage.getByRole('button', { name: 'Review cash settlement' }).click();
  186 |     await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
  187 |     await expect(managerPage.getByText(/Receipt .* issued/i)).toBeVisible({ timeout: 10_000 });
  188 |     await managerPage.screenshot({ path: `${SHOT_DIR}/m2f-cashier-recovery-desktop.png` });
  189 |
  190 |     await managerPage.setViewportSize({ width: 390, height: 844 });
  191 |     await managerPage.screenshot({ path: `${SHOT_DIR}/m2f-cashier-recovery-390.png` });
  192 |
  193 |     // 7. V02/V03: Waiter closes T1 -> verifies immediate CLEANING state & counts -> Marks clean -> verifies immediate AVAILABLE
  194 |     await waiterPage.getByRole('button', { name: 'Live floor' }).click();
  195 |     await waiterPage.getByRole('button', { name: /T1/i }).first().click();
  196 |     await waiterPage.getByRole('button', { name: 'Refresh' }).click();
  197 |     await expect(waiterPage.getByText('CLOSING', { exact: true }).first()).toBeVisible();
  198 |     await waiterPage.getByLabel('Confirm guests have departed the table').check();
  199 |     await waiterPage.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
  200 |     await expect(waiterPage.getByText(/Table T1 session closed/i)).toBeVisible({ timeout: 10_000 });
  201 |     await expect(waiterPage.getByRole('button', { name: /T1 CLEANING/i })).toBeVisible({ timeout: 5_000 });
  202 |     await waiterPage.screenshot({ path: `${SHOT_DIR}/m2f-waiter-cleaning-desktop.png` });
  203 |
  204 |     await waiterPage.getByRole('button', { name: /Mark table clean/i }).click();
> 205 |     await expect(waiterPage.getByText(/Table T1 marked clean and is now AVAILABLE/i)).toBeVisible({ timeout: 10_000 });
      |                                                                                       ^ Error: expect(locator).toBeVisible() failed
  206 |     await expect(waiterPage.getByRole('button', { name: /T1 AVAILABLE/i })).toBeVisible({ timeout: 5_000 });
  207 |
  208 |     await waiterPage.setViewportSize({ width: 390, height: 844 });
  209 |     await waiterPage.screenshot({ path: `${SHOT_DIR}/m2f-waiter-turnover-390.png` });
  210 |
  211 |     // 8. M2F-UI-CANCEL (Manager post-start cancellation on T2): Waiter opens T2 + orders Plain Dosa -> Kitchen starts -> Manager cancels PREPARING -> NO_CHARGE close
  212 |     await waiterPage.setViewportSize({ width: 1440, height: 900 });
  213 |     await waiterPage.getByRole('button', { name: /T2/i }).first().click();
  214 |     await waiterPage.getByRole('button', { name: 'Activate table' }).click();
  215 |     await expect(waiterPage.getByText(/Table T2 activated/i)).toBeVisible({ timeout: 10_000 });
  216 |
  217 |     await waiterPage.getByRole('button', { name: 'New POS order' }).click();
  218 |     await waiterPage.getByPlaceholder('Search Ramanam menu...').fill('Plain Dosa');
  219 |     await waiterPage.getByRole('button', { name: 'Add Plain Dosa to POS order' }).click();
  220 |     await waiterPage.getByRole('button', { name: /Confirm & send to kitchen/i }).click();
  221 |     await expect(waiterPage.getByText(/POS order .* sent to kitchen/i)).toBeVisible({ timeout: 10_000 });
  222 |
  223 |     await kitchenPage.getByRole('tab', { name: /^Dosa\b/ }).click();
  224 |     await kitchenPage.getByRole('button', { name: 'Start preparing' }).first().click();
  225 |     await expect(kitchenPage.getByRole('button', { name: 'Mark ready' }).first()).toBeVisible({ timeout: 10_000 });
  226 |
  227 |     // Waiter does NOT see Cancel item on PREPARING item
  228 |     await waiterPage.getByRole('button', { name: 'Live floor' }).click();
  229 |     await waiterPage.getByRole('button', { name: /T2/i }).first().click();
  230 |     await expect(waiterPage.getByRole('button', { name: 'Cancel item' })).toHaveCount(0);
  231 |
  232 |     // Manager cancels PREPARING Plain Dosa in Billing & Checkout
  233 |     await managerPage.setViewportSize({ width: 1440, height: 900 });
  234 |     await managerPage.getByRole('button', { name: 'Select Table T2 bill' }).click();
  235 |     await managerPage.getByRole('button', { name: 'Cancel item' }).first().click();
  236 |     await managerPage.getByPlaceholder('Reason for post-start or queued cancellation').fill('Kitchen equipment issue');
  237 |     await managerPage.getByRole('button', { name: 'Confirm cancel line' }).click();
  238 |     await expect(managerPage.getByText(/Order line cancelled.*POST_PREP_WAIVER/i)).toBeVisible({ timeout: 10_000 });
  239 |     await managerPage.screenshot({ path: `${SHOT_DIR}/m2f-manager-post-prep-cancel-desktop.png` });
  240 |
  241 |     // Waiter closes T2 as NO_CHARGE
  242 |     await waiterPage.getByLabel('Confirm guests have departed the table').check();
  243 |     await waiterPage.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
  244 |     await expect(waiterPage.getByText(/Table T2 session closed \(NO_CHARGE\)/i)).toBeVisible({ timeout: 10_000 });
  245 |     await waiterPage.screenshot({ path: `${SHOT_DIR}/no-charge-departure.png`, fullPage: true });
  246 |
  247 |     await Promise.all([waiterCtx.close(), kitchenCtx.close(), managerCtx.close(), guestCtx.close()]);
  248 |   });
  249 | });
  250 |
```
