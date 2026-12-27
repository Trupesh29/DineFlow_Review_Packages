# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m2f-exceptions-recovery-closure.spec.ts >> M2F Ramanam — Corrections, Staff Cancellation, Financial Recovery & Table Turnover >> Waiter queued cancel (₹340), Kitchen block disabled DOM + unblock, Manager post-start cancel, Reversal+Re-settle, and Closure+Mark clean (desktop + 390px)
- Location: tests\e2e\m2f-exceptions-recovery-closure.spec.ts:118:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText(/Order line cancelled.*POST_PREP_WAIVER/i)
Expected: visible
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText(/Order line cancelled.*POST_PREP_WAIVER/i) with timeout 10000ms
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
  - paragraph: ₹136.50
  - paragraph: Collected (1)
  - paragraph: ₹84.00
  - tablist "Cashier views":
    - tab "Checkout queue (1)" [selected]
    - tab "Transactions (1)"
  - button "Refresh billing data": Refresh
  - alert: Kitchen task was modified. Refresh and retry.
  - button "Select Table T2 bill":
    - paragraph: Table T2
    - paragraph: Main Hall · 1 order
    - text: DRAFT ₹136.50 2 blockers
  - paragraph: Table T2 · Main Hall
  - heading "Table T2 — Bill review" [level=2]
  - paragraph: 1 accepted order · Visit OPEN
  - text: DRAFT
  - paragraph: 1 × Plain Dosa
  - paragraph: ORD-165705-567 · Dosa · PREPARING
  - text: ₹130.00
  - button "Cancel item"
  - paragraph: "Cancel complete line (1 × Plain Dosa · state: PREPARING · financial adjustment: -₹130.00)"
  - textbox "Reason for post-start or queued cancellation": Kitchen equipment issue
  - button "Confirm cancel line"
  - button "Keep item"
  - text: Food subtotal ₹130.00 Demo CGST (2.5%) ₹3.25 Demo SGST (2.5%) ₹3.25 Total payable ₹136.50
  - paragraph: Demonstration tax (Demo GST (2.5% CGST + 2.5% SGST) — Non-fiscal academic policy) — not a statutory tax invoice.
  - button "Begin checkout"
```

# Test source

```ts
  242 |     await managerPage.getByRole('button', { name: 'Finalize bill' }).click();
  243 |     await expect(managerPage.getByText(/Bill finalized/i)).toBeVisible({ timeout: 10_000 });
  244 | 
  245 |     await managerPage.getByRole('button', { name: 'External UPI', exact: true }).click();
  246 |     await managerPage.getByRole('button', { name: 'Uncertain', exact: true }).click();
  247 |     await managerPage.getByRole('button', { name: /Record verified external payment/i }).click();
  248 |     await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
  249 |     await expect(managerPage.getByText(/Payment outcome uncertain/i)).toBeVisible({ timeout: 10_000 });
  250 | 
  251 |     await managerPage.getByRole('button', { name: 'Mark payment failed' }).click();
  252 |     await expect(managerPage.getByText(/marked failed/i)).toBeVisible({ timeout: 10_000 });
  253 | 
  254 |     await managerPage.getByRole('button', { name: 'External UPI', exact: true }).click();
  255 |     await managerPage.getByRole('button', { name: 'Verified', exact: true }).click();
  256 |     await managerPage.getByLabel(/I have verified full payment receipt/i).check();
  257 |     await managerPage.getByRole('button', { name: /Record verified external payment/i }).click();
  258 |     await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
  259 |     await expect(managerPage.getByText(/Receipt .* issued/i)).toBeVisible({ timeout: 10_000 });
  260 | 
  261 |     await managerPage.getByRole('tab', { name: /Transactions/i }).click();
  262 |     await managerPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
  263 |     await managerPage.getByRole('button', { name: 'Reverse settlement' }).click();
  264 |     await managerPage.getByPlaceholder('Reason for reversing settlement').fill('Switch to cash payment');
  265 |     await managerPage.getByRole('button', { name: 'Confirm settlement reversal' }).click();
  266 |     await expect(managerPage.getByText(/Settlement reversed/i)).toBeVisible({ timeout: 10_000 });
  267 | 
  268 |     // M2F-A01: Verify Reopen finalized bill is NOT available on PAYMENT_REVERSED, then re-settle Cash
  269 |     await managerPage.getByRole('tab', { name: /Checkout queue/i }).click();
  270 |     await managerPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
  271 |     await expect(managerPage.getByRole('button', { name: 'Reopen finalized bill' })).toHaveCount(0);
  272 | 
  273 |     await managerPage.getByRole('button', { name: 'Cash', exact: true }).click();
  274 |     await managerPage.getByPlaceholder(/84\.00/).fill('100');
  275 |     await managerPage.getByRole('button', { name: 'Review cash settlement' }).click();
  276 |     await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
  277 |     await expect(managerPage.getByText(/Receipt .* issued/i)).toBeVisible({ timeout: 10_000 });
  278 |     await managerPage.screenshot({ path: `${SHOT_DIR}/m2f-cashier-recovery-desktop.png` });
  279 | 
  280 |     await managerPage.setViewportSize({ width: 390, height: 844 });
  281 |     await managerPage.screenshot({ path: `${SHOT_DIR}/m2f-cashier-recovery-390.png` });
  282 | 
  283 |     // 7. V02/V03: Waiter closes T1 -> verifies immediate CLEANING state & committed version -> protects against stale floor GET -> Marks clean
  284 |     const preCloseFloorPromise = waiterPage.waitForResponse(
  285 |       (r) => r.url().endsWith('/api/v1/staff/floor') && r.request().method() === 'GET' && r.status() === 200,
  286 |     );
  287 |     await waiterPage.getByRole('button', { name: 'Live floor' }).click();
  288 |     await waiterPage.getByRole('button', { name: /T1/i }).first().click();
  289 |     const staleFloorBody = await (await preCloseFloorPromise).json();
  290 | 
  291 |     await waiterPage.getByLabel('Confirm guests have departed the table').check();
  292 |     await waiterPage.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
  293 |     await expect(waiterPage.getByText(/Table T1 session closed/i)).toBeVisible({ timeout: 10_000 });
  294 |     await expect(waiterPage.getByRole('button', { name: /T1 CLEANING/i })).toBeVisible({ timeout: 5_000 });
  295 | 
  296 |     // Inject a delayed stale pre-closure GET /staff/floor response and verify version/CLEANING does not regress
  297 |     await waiterPage.route('**/api/v1/staff/floor', async (route) => {
  298 |       if (route.request().method() === 'GET') {
  299 |         await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(staleFloorBody) });
  300 |       } else {
  301 |         await route.continue();
  302 |       }
  303 |     }, { times: 1 });
  304 |     await waiterPage.getByRole('button', { name: 'Refresh' }).first().click();
  305 |     await expect(waiterPage.getByRole('button', { name: /T1 CLEANING/i })).toBeVisible({ timeout: 5_000 });
  306 |     await waiterPage.screenshot({ path: `${SHOT_DIR}/m2f-waiter-cleaning-desktop.png` });
  307 | 
  308 |     await waiterPage.getByRole('button', { name: /Mark table clean/i }).click();
  309 |     await expect(waiterPage.getByText(/Table T1 marked clean and is now AVAILABLE/i)).toBeVisible({ timeout: 10_000 });
  310 |     await expect(waiterPage.getByRole('button', { name: /T1 AVAILABLE/i })).toBeVisible({ timeout: 5_000 });
  311 | 
  312 |     await waiterPage.setViewportSize({ width: 390, height: 844 });
  313 |     await waiterPage.screenshot({ path: `${SHOT_DIR}/m2f-waiter-turnover-390.png` });
  314 | 
  315 |     // 8. M2F-UI-CANCEL (Manager post-start cancellation on T2): Waiter opens T2 + orders Plain Dosa -> Kitchen starts -> Manager cancels PREPARING -> NO_CHARGE close
  316 |     await waiterPage.setViewportSize({ width: 1440, height: 900 });
  317 |     await waiterPage.getByRole('button', { name: /T2/i }).first().click();
  318 |     await waiterPage.getByRole('button', { name: 'Activate table' }).click();
  319 |     await expect(waiterPage.getByText(/Table T2 activated/i)).toBeVisible({ timeout: 10_000 });
  320 | 
  321 |     await waiterPage.getByRole('button', { name: 'New POS order' }).click();
  322 |     await waiterPage.getByPlaceholder('Search Ramanam menu...').fill('Plain Dosa');
  323 |     await waiterPage.getByRole('button', { name: 'Add Plain Dosa to POS order' }).click();
  324 |     await waiterPage.getByRole('button', { name: /Confirm & send to kitchen/i }).click();
  325 |     await expect(waiterPage.getByText(/POS order .* sent to kitchen/i)).toBeVisible({ timeout: 10_000 });
  326 | 
  327 |     await kitchenPage.getByRole('tab', { name: /^Dosa\b/ }).click();
  328 |     await kitchenPage.getByRole('button', { name: 'Start preparing' }).first().click();
  329 |     await expect(kitchenPage.getByRole('button', { name: 'Mark ready' }).first()).toBeVisible({ timeout: 10_000 });
  330 | 
  331 |     // Waiter does NOT see Cancel item on PREPARING item
  332 |     await waiterPage.getByRole('button', { name: 'Live floor' }).click();
  333 |     await waiterPage.getByRole('button', { name: /T2/i }).first().click();
  334 |     await expect(waiterPage.getByRole('button', { name: 'Cancel item' })).toHaveCount(0);
  335 | 
  336 |     // Manager cancels PREPARING Plain Dosa in Billing & Checkout
  337 |     await managerPage.setViewportSize({ width: 1440, height: 900 });
  338 |     await managerPage.getByRole('button', { name: 'Select Table T2 bill' }).click();
  339 |     await managerPage.getByRole('button', { name: 'Cancel item' }).first().click();
  340 |     await managerPage.getByPlaceholder('Reason for post-start or queued cancellation').fill('Kitchen equipment issue');
  341 |     await managerPage.getByRole('button', { name: 'Confirm cancel line' }).click();
> 342 |     await expect(managerPage.getByText(/Order line cancelled.*POST_PREP_WAIVER/i)).toBeVisible({ timeout: 10_000 });
      |                                                                                    ^ Error: expect(locator).toBeVisible() failed
  343 |     await managerPage.screenshot({ path: `${SHOT_DIR}/m2f-manager-post-prep-cancel-desktop.png` });
  344 | 
  345 |     // Waiter closes T2 as NO_CHARGE
  346 |     await waiterPage.getByLabel('Confirm guests have departed the table').check();
  347 |     await waiterPage.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
  348 |     await expect(waiterPage.getByText(/Table T2 session closed \(NO_CHARGE\)/i)).toBeVisible({ timeout: 10_000 });
  349 | 
  350 |     // 9. F02 (A03 Historical UI): Manager closes served T3 as UNPAID_EXCEPTION -> immutable revision created -> Manager settles historical bill in UI
  351 |     await waiterPage.getByRole('button', { name: /T3/i }).first().click();
  352 |     await waiterPage.getByRole('button', { name: 'Activate table' }).click();
  353 |     await expect(waiterPage.getByText(/Table T3 activated/i)).toBeVisible({ timeout: 10_000 });
  354 | 
  355 |     await waiterPage.getByRole('button', { name: 'New POS order' }).click();
  356 |     await waiterPage.getByPlaceholder('Search Ramanam menu...').fill('Plain Dosa');
  357 |     await waiterPage.getByRole('button', { name: 'Add Plain Dosa to POS order' }).click();
  358 |     await waiterPage.getByRole('button', { name: /Confirm & send to kitchen/i }).click();
  359 |     await expect(waiterPage.getByText(/POS order .* sent to kitchen/i)).toBeVisible({ timeout: 10_000 });
  360 | 
  361 |     await kitchenPage.getByRole('tab', { name: /^Dosa\b/ }).click();
  362 |     await kitchenPage.getByRole('button', { name: 'Start preparing' }).first().click();
  363 |     await kitchenPage.getByRole('button', { name: 'Mark ready' }).first().click();
  364 | 
  365 |     await waiterPage.getByRole('button', { name: /Serving/i }).first().click();
  366 |     await waiterPage.getByRole('button', { name: 'Mark served' }).first().click();
  367 | 
  368 |     // Manager closes T3 as UNPAID_EXCEPTION in Waiter/Floor view
  369 |     await managerPage.goto(`${BASE}/ops/waiter`);
  370 |     await managerPage.getByRole('button', { name: /T3/i }).first().click();
  371 |     await managerPage.getByLabel('Confirm guests have departed the table').check();
  372 |     await managerPage.getByLabel('Close as UNPAID_EXCEPTION (manager/owner)').check();
  373 |     await managerPage.getByPlaceholder('Required reason for unpaid departure').fill('Guest left without paying');
  374 |     await managerPage.getByRole('button', { name: /^Close as UNPAID_EXCEPTION$/i }).click();
  375 |     await expect(managerPage.getByText(/Table T3 session closed \(UNPAID_EXCEPTION\)/i)).toBeVisible({ timeout: 10_000 });
  376 | 
  377 |     // Manager settles historical UNPAID_EXCEPTION bill in Cashier view
  378 |     await managerPage.goto(`${BASE}/ops/cashier`);
  379 |     await managerPage.getByRole('button', { name: 'Select Table T3 bill' }).click();
  380 |     await expect(managerPage.getByText(/Historical closed visit · Outcome: UNPAID_EXCEPTION/i)).toBeVisible({ timeout: 10_000 });
  381 |     await expect(managerPage.getByRole('heading', { name: 'Record historical full settlement' })).toBeVisible();
  382 |     await managerPage.getByRole('button', { name: /Exact \(₹136\.50\)/i }).click();
  383 |     await managerPage.getByRole('button', { name: 'Review cash settlement' }).click();
  384 |     await managerPage.getByRole('button', { name: 'Confirm & issue receipt' }).click();
  385 |     await expect(managerPage.getByText(/Receipt .* issued/i)).toBeVisible({ timeout: 10_000 });
  386 | 
  387 |     await Promise.all([waiterCtx.close(), kitchenCtx.close(), managerCtx.close(), guestCtx.close()]);
  388 |   });
  389 | 
  390 |   test('F04 (V03): stale close response does not overwrite newer Family B visit or AVAILABLE table across two Waiter workspaces', async ({
  391 |     browser,
  392 |   }) => {
  393 |     const waiterCtxA = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  394 |     const waiterCtxB = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  395 |     const pageA = await waiterCtxA.newPage();
  396 |     const pageB = await waiterCtxB.newPage();
  397 | 
  398 |     let releaseHeldClose!: () => void;
  399 |     const heldClosePromise = new Promise<void>((resolve) => {
  400 |       releaseHeldClose = resolve;
  401 |     });
  402 |     let heldCloseSeen!: () => void;
  403 |     const heldCloseSeenPromise = new Promise<void>((resolve) => {
  404 |       heldCloseSeen = resolve;
  405 |     });
  406 | 
  407 |     let releaseHeldFloorGets!: () => void;
  408 |     const heldFloorGetsPromise = new Promise<void>((resolve) => {
  409 |       releaseHeldFloorGets = resolve;
  410 |     });
  411 | 
  412 |     try {
  413 |       for (const page of [pageA, pageB]) {
  414 |         await page.goto(`${BASE}/ops/login`);
  415 |         await page.getByLabel('Email').fill('waiter@ramanam.demo');
  416 |         await page.getByRole('textbox', { name: 'Password' }).fill(DEMO_PASS);
  417 |         await page.getByRole('button', { name: 'Sign in' }).click();
  418 |         await expect(page).toHaveURL(/\/ops\/waiter/, { timeout: 15_000 });
  419 |       }
  420 | 
  421 |       // Waiter A activates T4 for Family A
  422 |       await pageA.getByRole('button', { name: /T4/i }).first().click();
  423 |       await pageA.getByRole('button', { name: 'Activate table' }).click();
  424 |       await expect(pageA.getByText(/Table T4 activated/i)).toBeVisible({ timeout: 10_000 });
  425 | 
  426 |       // Hold Waiter A's close response AFTER server commits
  427 |       await pageA.route('**/api/v1/staff/sessions/*/close', async (route) => {
  428 |         const response = await route.fetch();
  429 |         heldCloseSeen();
  430 |         await heldClosePromise;
  431 |         await route.fulfill({ response });
  432 |       }, { times: 1 });
  433 | 
  434 |       await pageA.getByLabel('Confirm guests have departed the table').check();
  435 |       await pageA.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
  436 |       await heldCloseSeenPromise;
  437 | 
  438 |       // Waiter B refreshes, marks T4 clean (AVAILABLE), and seats Family B (OCCUPIED, new session)
  439 |       await pageB.getByRole('button', { name: 'Refresh' }).first().click();
  440 |       await pageB.getByRole('button', { name: /T4 CLEANING/i }).click();
  441 |       await pageB.getByRole('button', { name: /Mark table clean/i }).click();
  442 |       await expect(pageB.getByText(/Table T4 marked clean and is now AVAILABLE/i)).toBeVisible({ timeout: 10_000 });
```