# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m2e-billing-settlement.spec.ts >> M2E Ramanam — Billing, Finalization, Manual Settlement & Immutable Receipts >> Scenarios A & B & Card: T1 ₹745.50 (CASH ₹800 -> ₹54.50 change), T2 ₹178.50 (UPI_EXTERNAL) isolation, T3 (CARD_EXTERNAL), and 7-viewport responsiveness
- Location: tests\e2e\m2e-billing-settlement.spec.ts:32:3

# Error details

```
Error: expect(locator).toBeEnabled() failed

Locator: getByRole('button', { name: 'Finalize bill' })
Expected: enabled
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toBeEnabled" getByRole('button', { name: 'Finalize bill' }) with timeout 10000ms
  - waiting for getByRole('button', { name: 'Finalize bill' })

```

```yaml
- banner:
  - paragraph: Ramanam · Cashier workspace
  - heading "Checkout command center" [level=1]
  - text: Meera Nair
  - button "Sign out"
- main:
  - paragraph: Review visits, finalize bills, and record verified payments.
  - text: Authorized
  - status: Authenticated cashier workspace · Actor verified by server
  - paragraph: Bill requests
  - paragraph: "0"
  - paragraph: Outstanding (3)
  - paragraph: ₹1102.50
  - paragraph: Collected (0)
  - paragraph: ₹0.00
  - tablist "Cashier views":
    - tab "Checkout queue (3)" [selected]
    - tab "Transactions (0)"
  - button "Refresh billing data": Refresh
  - button "Select Table T1 bill":
    - paragraph: Table T1
    - paragraph: Main Hall · 3 orders
    - text: DRAFT ₹745.50 Ready
  - button "Select Table T2 bill":
    - paragraph: Table T2
    - paragraph: Main Hall · 1 order
    - text: DRAFT ₹178.50 1 blocker
  - button "Select Table T3 bill":
    - paragraph: Table T3
    - paragraph: Main Hall · 1 order
    - text: DRAFT ₹178.50 1 blocker
  - paragraph: Table T1 · Main Hall
  - heading "Table T1 — Bill review" [level=2]
  - paragraph: 3 accepted orders · Visit CLOSING
  - text: DRAFT
  - paragraph: 2 × Masala Dosa
  - paragraph: ORD-083838-934 · Dosa · QUEUED
  - text: ₹340.00
  - paragraph: 1 × Fresh Lime Soda (Ginger/Sweet/Salty) [Sweet]
  - paragraph: ORD-083838-934 · Beverages · READY
  - text: ₹80.00
  - paragraph: 1 × South Indian Filter Coffee
  - paragraph: ORD-083845-537 · Beverages · READY
  - text: ₹80.00
  - paragraph: 1 × Thatte Idli
  - paragraph: ORD-083846-159 · Idli & Steaming · QUEUED
  - text: ₹210.00 Food subtotal ₹710.00 Demo CGST (2.5%) ₹17.75 Demo SGST (2.5%) ₹17.75 Total payable ₹745.50
  - paragraph: Demonstration tax (Demo GST (2.5% CGST + 2.5% SGST) — Non-fiscal academic policy) — not a statutory tax invoice.
  - text: Cannot finalize yet
  - list:
    - listitem: 2 dishes are still queued or preparing in the kitchen.
    - listitem: 2 ready dishes have not been marked served yet.
  - button "Reopen dining session"
```

# Test source

```ts
  100 |     await guest2Page.getByRole('button', { name: 'Customize and add Masala Dosa' }).click();
  101 |     await guest2Page.getByRole('button', { name: /Add to order · ₹170/ }).click();
  102 |     await guest2Page.getByRole('button', { name: /View cart/ }).click();
  103 |     await guest2Page.getByRole('button', { name: /Submit order · ₹178\.50/ }).click();
  104 |     await expect(guest2Page.getByText(/Awaiting waiter verification/i)).toBeVisible({ timeout: 10000 });
  105 | 
  106 |     // 5. T3 Guest Order 1: 1 x Masala Dosa = ₹170 (for CARD_EXTERNAL verification)
  107 |     await guest3Page.goto(`${BASE}/guest/table/${t3Qr}`);
  108 |     await expect(guest3Page.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 10000 });
  109 |     await guest3Page.getByRole('button', { name: 'Customize and add Masala Dosa' }).click();
  110 |     await guest3Page.getByRole('button', { name: /Add to order · ₹170/ }).click();
  111 |     await guest3Page.getByRole('button', { name: /View cart/ }).click();
  112 |     await guest3Page.getByRole('button', { name: /Submit order · ₹178\.50/ }).click();
  113 |     await expect(guest3Page.getByText(/Awaiting waiter verification/i)).toBeVisible({ timeout: 10000 });
  114 | 
  115 |     // 6. Waiter accepts all 3 initial QR orders -> all 3 guests promote
  116 |     await waiterPage.getByRole('button', { name: /^Orders/ }).first().click();
  117 |     await expect(waiterPage.getByRole('button', { name: 'Verify & accept' })).toHaveCount(3, { timeout: 10000 });
  118 |     for (let i = 0; i < 3; i++) {
  119 |       await waiterPage.getByRole('button', { name: 'Verify & accept' }).first().click();
  120 |       await expect(waiterPage.getByRole('button', { name: 'Verify & accept' })).toHaveCount(2 - i, { timeout: 10000 });
  121 |     }
  122 |     await expect(guest1Page.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15000 });
  123 |     await expect(guest2Page.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15000 });
  124 |     await expect(guest3Page.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15000 });
  125 | 
  126 |     // 7. Waiter places T1 POS Order 2 (South Indian Filter Coffee ₹80)
  127 |     await waiterPage.getByRole('button', { name: /^POS\b/ }).first().click();
  128 |     const tableSelect = waiterPage.locator('select').first();
  129 |     await expect(tableSelect).toBeVisible({ timeout: 10000 });
  130 |     const t1OptionValue = await tableSelect.locator('option', { hasText: 'Table T1' }).getAttribute('value');
  131 |     await tableSelect.selectOption(t1OptionValue!);
  132 |     await waiterPage.getByLabel('Search POS menu').fill('South Indian Filter Coffee');
  133 |     await waiterPage.getByRole('button', { name: 'Add South Indian Filter Coffee to POS order' }).click();
  134 |     await expect(waiterPage.getByRole('button', { name: /Confirm & send to kitchen/ })).toBeEnabled({ timeout: 10000 });
  135 |     await waiterPage.getByRole('button', { name: /Confirm & send to kitchen/ }).click();
  136 |     await expect(waiterPage.getByText(/POS order .* confirmed and sent to kitchen/i)).toBeVisible({ timeout: 10000 });
  137 | 
  138 |     // 8. T1 Approved guest places Order 3 (1 x Thatte Idli ₹210) -> Waiter accepts
  139 |     await guest1Page.getByRole('button', { name: /^Menu$/ }).click();
  140 |     await guest1Page.getByRole('button', { name: 'Customize and add Thatte Idli' }).click();
  141 |     await guest1Page.getByRole('button', { name: /Add to order · ₹210/ }).click();
  142 |     await guest1Page.getByRole('button', { name: /View cart/ }).click();
  143 |     await guest1Page.getByRole('button', { name: /Submit order/ }).click();
  144 |     await expect(guest1Page.getByText('PENDING').first()).toBeVisible({ timeout: 10000 });
  145 | 
  146 |     await waiterPage.getByRole('button', { name: /^Orders/ }).first().click();
  147 |     await waiterPage.getByRole('button', { name: 'Accept order' }).first().click();
  148 |     await expect(waiterPage.getByText(/accepted and queued for kitchen/i)).toBeVisible({ timeout: 10000 });
  149 | 
  150 |     // 9. Cashier sees queue with T1 (₹745.50) & T2 (₹178.50) before kitchen completion -> captures queue & blockers
  151 |     await expect(cashierPage.getByRole('button', { name: 'Select Table T1 bill' })).toBeVisible({ timeout: 10000 });
  152 |     await cashierPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
  153 |     await expect(cashierPage.getByText('₹745.50').first()).toBeVisible({ timeout: 10000 });
  154 |     await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-cashier-queue-1440.png`, fullPage: false });
  155 | 
  156 |     // 10. Guest T1 views running bill & requests bill -> Waiter cannot complete BILL generically
  157 |     await guest1Page.getByRole('button', { name: /^Bill$/ }).click();
  158 |     await expect(guest1Page.getByText('₹745.50')).toBeVisible({ timeout: 10000 });
  159 |     await guest1Page.screenshot({ path: `${SHOT_DIR}/m2e-guest-running-bill-390.png`, fullPage: false });
  160 | 
  161 |     await guest1Page.getByRole('button', { name: 'Request bill' }).click();
  162 |     await expect(guest1Page.getByText(/Bill preparation is underway/i).first()).toBeVisible({ timeout: 10000 });
  163 | 
  164 |     // Cashier begins checkout on T1 while tasks are still unserved -> sees blockers
  165 |     await expect(cashierPage.getByText('Bill requested').first()).toBeVisible({ timeout: 10000 });
  166 |     await cashierPage.getByRole('button', { name: 'Begin checkout' }).click();
  167 |     await expect(cashierPage.getByText('Cannot finalize yet')).toBeVisible({ timeout: 10000 });
  168 |     await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-cashier-blockers-1440.png`, fullPage: false });
  169 | 
  170 |     // 11. Kitchen prepares & marks ready all tasks across stations; Waiter serves all 6 tasks
  171 |     for (const stationPrefix of ['Beverages', 'Dosa', 'Idli & Steaming']) {
  172 |       await kitchenPage.getByRole('tab', { name: new RegExp(`^${stationPrefix}\\b`) }).click();
  173 |       await expect(kitchenPage.getByRole('button', { name: 'Start preparing' }).first()).toBeVisible({ timeout: 10000 });
  174 |       // Drain all QUEUED and PREPARING tasks in this station
  175 |       while ((await kitchenPage.getByRole('button', { name: 'Start preparing' }).count()) > 0) {
  176 |         const startBtns = kitchenPage.getByRole('button', { name: 'Start preparing' });
  177 |         const before = await startBtns.count();
  178 |         await startBtns.first().click();
  179 |         await expect(startBtns).toHaveCount(before - 1, { timeout: 10000 });
  180 |       }
  181 |       while ((await kitchenPage.getByRole('button', { name: 'Mark ready' }).count()) > 0) {
  182 |         const readyBtns = kitchenPage.getByRole('button', { name: 'Mark ready' });
  183 |         const before = await readyBtns.count();
  184 |         await readyBtns.first().click();
  185 |         await expect(readyBtns).toHaveCount(before - 1, { timeout: 10000 });
  186 |       }
  187 |     }
  188 | 
  189 |     await waiterPage.getByRole('button', { name: /^Serving/ }).first().click();
  190 |     const serveBtns = waiterPage.getByRole('button', { name: 'Mark served' });
  191 |     await expect(serveBtns).toHaveCount(6, { timeout: 10000 });
  192 |     for (let remaining = 5; remaining >= 0; remaining--) {
  193 |       await expect(serveBtns.first()).toBeEnabled({ timeout: 10000 });
  194 |       await serveBtns.first().click();
  195 |       await expect(serveBtns).toHaveCount(remaining, { timeout: 10000 });
  196 |     }
  197 | 
  198 |     // 12. Cashier reviews T1 bill -> Finalizes -> Guest receives FINALIZED update -> Cash ₹800 -> ₹54.50 change
  199 |     await cashierPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
> 200 |     await expect(cashierPage.getByRole('button', { name: 'Finalize bill' })).toBeEnabled({ timeout: 10000 });
      |                                                                              ^ Error: expect(locator).toBeEnabled() failed
  201 |     await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-cashier-bill-review-1440.png`, fullPage: false });
  202 | 
  203 |     await cashierPage.getByRole('button', { name: 'Finalize bill' }).click();
  204 |     await expect(cashierPage.getByText('FINALIZED').first()).toBeVisible({ timeout: 10000 });
  205 |     await expect(cashierPage.getByRole('button', { name: 'Finalize bill' })).toHaveCount(0);
  206 |     await expect(cashierPage.getByRole('button', { name: 'Select Table T1 bill' })).not.toContainText(/blocker/i);
  207 |     await expect(cashierPage.getByText('Cannot finalize yet')).toHaveCount(0);
  208 |     await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-cashier-finalized-1440.png`, fullPage: false });
  209 | 
  210 |     // Multi-cashier Socket.IO convergence check
  211 |     const cashier2Ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  212 |     const cashier2Page = await cashier2Ctx.newPage();
  213 |     await cashier2Page.goto(`${BASE}/ops/login`);
  214 |     await cashier2Page.getByLabel('Email').fill('cashier@ramanam.demo');
  215 |     await cashier2Page.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
  216 |     await cashier2Page.getByRole('button', { name: 'Sign in' }).click();
  217 |     await expect(cashier2Page).toHaveURL(/\/ops\/cashier/, { timeout: 15000 });
  218 |     await expect(cashier2Page.getByRole('button', { name: 'Select Table T1 bill' })).toContainText('FINALIZED', {
  219 |       timeout: 10000,
  220 |     });
  221 | 
  222 |     await expect(guest1Page.getByText(/Bill finalized and ready for payment/i)).toBeVisible({ timeout: 10000 });
  223 |     await guest1Page.screenshot({ path: `${SHOT_DIR}/m2e-guest-finalized-bill-390.png`, fullPage: false });
  224 | 
  225 |     // M2E-G01: Mobile 390px cash tender validation & interactive controls
  226 |     await cashierPage.setViewportSize({ width: 390, height: 844 });
  227 |     await cashierPage.getByLabel(/Cash tendered/i).fill('500');
  228 |     await expect(cashierPage.getByRole('button', { name: 'Review cash settlement' })).toBeDisabled();
  229 |     await cashierPage.getByLabel(/Cash tendered/i).fill('800');
  230 |     await expect(cashierPage.getByText('₹54.50')).toBeVisible({ timeout: 5000 });
  231 |     await expect(cashierPage.getByRole('button', { name: 'Review cash settlement' })).toBeEnabled();
  232 |     await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-cashier-cash-payment-390.png`, fullPage: false });
  233 |     await cashierPage.setViewportSize({ width: 1440, height: 900 });
  234 |     await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-cashier-cash-payment-1440.png`, fullPage: false });
  235 | 
  236 |     await cashierPage.getByRole('button', { name: 'Review cash settlement' }).click();
  237 |     await cashierPage.getByRole('button', { name: 'Confirm & issue receipt' }).click();
  238 |     await expect(cashierPage.getByText(/Payment recorded/i)).toBeVisible({ timeout: 10000 });
  239 |     await expect(cashierPage.getByRole('button', { name: 'Review cash settlement' })).toHaveCount(0);
  240 |     await expect(cashier2Page.getByText('Collected (1)')).toBeVisible({ timeout: 10000 });
  241 |     await cashier2Ctx.close();
  242 |     await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-cashier-settlement-success-1440.png`, fullPage: false });
  243 | 
  244 |     // Guest T1 sees SETTLED + Receipt with V05 consistent banner (no "Bill preparation is underway")
  245 |     await expect(guest1Page.getByText(/Payment recorded and receipt available/i)).toBeVisible({ timeout: 10000 });
  246 |     await expect(guest1Page.getByText(/Bill preparation is underway/i)).toHaveCount(0);
  247 |     await expect(guest1Page.getByText('Payment recorded', { exact: true })).toBeVisible({ timeout: 10000 });
  248 |     await guest1Page.screenshot({ path: `${SHOT_DIR}/m2e-guest-settled-bill-390.png`, fullPage: false });
  249 |     await expect(guest1Page.getByRole('button', { name: /Print \/ save receipt/i })).toBeVisible({ timeout: 10000 });
  250 |     await guest1Page.screenshot({ path: `${SHOT_DIR}/m2e-guest-receipt-390.png`, fullPage: false });
  251 | 
  252 |     // M2E-G02: Guest receipt print-media emulation + PDF output
  253 |     await guest1Page.emulateMedia({ media: 'print' });
  254 |     await guest1Page.screenshot({ path: `${SHOT_DIR}/m2e-guest-receipt-print-390.png`, fullPage: false });
  255 |     await guest1Page.pdf({ path: `${SHOT_DIR}/m2e-guest-receipt-sample.pdf`, format: 'A4', printBackground: true });
  256 |     await guest1Page.emulateMedia({ media: 'screen' });
  257 | 
  258 |     // T2 isolation check: T2 is still DRAFT in Cashier queue while T1 is SETTLED!
  259 |     await expect(cashierPage.getByRole('button', { name: 'Select Table T2 bill' })).toBeVisible({ timeout: 10000 });
  260 |     await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-two-table-isolation-1440.png`, fullPage: false });
  261 | 
  262 |     // Cashier switches to Transactions tab -> views T1 receipt + M2E-G02 print-media & PDF
  263 |     await cashierPage.getByRole('tab', { name: /^Transactions/ }).click();
  264 |     await cashierPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
  265 |     await expect(cashierPage.getByText('Immutable digital receipt')).toBeVisible({ timeout: 10000 });
  266 |     await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-cashier-receipt-1440.png`, fullPage: false });
  267 |     await cashierPage.emulateMedia({ media: 'print' });
  268 |     await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-staff-receipt-print-1440.png`, fullPage: false });
  269 |     await cashierPage.pdf({ path: `${SHOT_DIR}/m2e-staff-receipt-sample.pdf`, format: 'A4', printBackground: true });
  270 |     await cashierPage.emulateMedia({ media: 'screen' });
  271 | 
  272 |     // 13. Scenario B (M2E-G01): Settle T2 (₹178.50) via UPI_EXTERNAL completely at 390px mobile viewport
  273 |     await cashierPage.setViewportSize({ width: 390, height: 844 });
  274 |     await cashierPage.getByRole('button', { name: 'Back to queue' }).click();
  275 |     await cashierPage.getByRole('tab', { name: /^Checkout queue/ }).click();
  276 |     await cashierPage.getByRole('button', { name: 'Select Table T2 bill' }).click();
  277 |     await cashierPage.getByRole('button', { name: 'Begin checkout' }).click();
  278 |     await expect(cashierPage.getByRole('button', { name: 'Finalize bill' })).toBeEnabled({ timeout: 10000 });
  279 |     await cashierPage.getByRole('button', { name: 'Finalize bill' }).click();
  280 |     await expect(cashierPage.getByRole('button', { name: 'External UPI' })).toBeVisible({ timeout: 10000 });
  281 |     await cashierPage.getByRole('button', { name: 'External UPI' }).click();
  282 |     await cashierPage.getByLabel(/External reference/i).fill('UPI-RAMANAM-2026');
  283 |     await cashierPage.getByLabel(/I have verified full payment receipt/i).check();
  284 |     await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-cashier-upi-payment-390.png`, fullPage: false });
  285 |     await cashierPage.getByRole('button', { name: 'Record verified external payment' }).click();
  286 |     await cashierPage.getByRole('button', { name: 'Confirm & issue receipt' }).click();
  287 |     await expect(cashierPage.getByText('₹924.00')).toBeVisible({ timeout: 10000 });
  288 |     await cashierPage.setViewportSize({ width: 1440, height: 900 });
  289 | 
  290 |     // 14. T3 settled via CARD_EXTERNAL
  291 |     await cashierPage.getByRole('button', { name: 'Select Table T3 bill' }).click();
  292 |     await cashierPage.getByRole('button', { name: 'Begin checkout' }).click();
  293 |     await expect(cashierPage.getByRole('button', { name: 'Finalize bill' })).toBeEnabled({ timeout: 10000 });
  294 |     await cashierPage.getByRole('button', { name: 'Finalize bill' }).click();
  295 |     await cashierPage.getByRole('button', { name: 'External Card' }).click();
  296 |     await cashierPage.getByLabel(/External reference/i).fill('CARD-RRN-8821');
  297 |     await cashierPage.getByLabel(/I have verified full payment receipt/i).check();
  298 |     await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-cashier-card-payment-1440.png`, fullPage: false });
  299 |     await cashierPage.getByRole('button', { name: 'Record verified external payment' }).click();
  300 |     await cashierPage.getByRole('button', { name: 'Confirm & issue receipt' }).click();
```