# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m2f-exceptions-recovery-closure.spec.ts >> M2F Ramanam — Corrections, Staff Cancellation, Financial Recovery & Table Turnover >> A10 Extended: Settled receipt, Orders/Service/Bill/Cart clearing, in-flight stale GET guard, Back/Forward history, forced WS reconnect, Family B isolation, and 320px/390px keyboard check
- Location: tests\e2e\m2f-exceptions-recovery-closure.spec.ts:568:3

# Error details

```
TimeoutError: locator.click: Timeout 20000ms exceeded.
Call log:
  - waiting for getByRole('button', { name: /View cart/i })

```

# Test source

```ts
  509 |       await waiterPage.getByRole('button', { name: 'Verify & accept' }).first().click();
  510 |       await expect(guestPageA.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15_000 });
  511 | 
  512 |       // Guest A requests WATER and also populates local cart with Plain Dosa
  513 |       await guestPageA.getByRole('button', { name: /^Service$/ }).click();
  514 |       await guestPageA.getByRole('button', { name: 'Request', exact: true }).first().click();
  515 |       await expect(guestPageA.getByText('Requested').first()).toBeVisible({ timeout: 10_000 });
  516 |       await guestPageA.getByRole('button', { name: /^Menu$/ }).click();
  517 |       await guestPageA.getByRole('button', { name: 'Customize and add Plain Dosa' }).click();
  518 |       await guestPageA.getByRole('button', { name: /Add to order/i }).click();
  519 |       const cartBefore = await guestPageA.evaluate(() => localStorage.getItem('dineflow-guest-cart-v1') ?? '');
  520 |       expect(cartBefore).toContain('Plain Dosa');
  521 | 
  522 |       // Waiter completes WATER, cancels queued Masala Dosa, and closes T5 as NO_CHARGE
  523 |       await waiterPage.getByRole('button', { name: /^Requests/i }).first().click();
  524 |       await waiterPage.getByRole('button', { name: 'Complete' }).first().click();
  525 |       await waiterPage.getByRole('button', { name: 'Live floor' }).click();
  526 |       await waiterPage.getByRole('button', { name: /T5/i }).first().click();
  527 |       await waiterPage.getByRole('button', { name: 'Cancel item' }).first().click();
  528 |       await waiterPage.getByPlaceholder('Reason for queued cancellation').fill('A10 closure prep');
  529 |       await waiterPage.getByRole('button', { name: 'Confirm cancel line' }).click();
  530 |       await expect(waiterPage.getByText(/Cancelled entire line/i)).toBeVisible({ timeout: 10_000 });
  531 | 
  532 |       await waiterPage.getByLabel('Confirm guests have departed the table').check();
  533 |       await waiterPage.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
  534 |       await expect(waiterPage.getByText(/Table T5 session closed \(NO_CHARGE\)/i)).toBeVisible({ timeout: 10_000 });
  535 | 
  536 |       // Guest A browser clears localStorage cart, removes private UI, and rejects reload/back/private APIs
  537 |       await expect
  538 |         .poll(async () => {
  539 |           const raw = await guestPageA.evaluate(() => localStorage.getItem('dineflow-guest-cart-v1') ?? '');
  540 |           return raw.includes('Plain Dosa');
  541 |         })
  542 |         .toBe(false);
  543 |       await expect(guestPageA.getByText(/Verified table access active/i)).toHaveCount(0);
  544 | 
  545 |       await guestPageA.reload();
  546 |       await expect(guestPageA.getByText(/Verified table access active/i)).toHaveCount(0);
  547 |       const apiStatuses = await guestPageA.evaluate(async () => {
  548 |         const urls = ['/api/v1/guest/orders', '/api/v1/guest/bill', '/api/v1/guest/service-requests'];
  549 |         return Promise.all(urls.map(async (u) => (await fetch(u, { credentials: 'include' })).status));
  550 |       });
  551 |       expect(apiStatuses).toEqual([401, 401, 401]);
  552 | 
  553 |       // Waiter marks T5 clean and seats Family B; Guest B sees clean new session with zero Family A state
  554 |       await waiterPage.getByRole('button', { name: /Mark table clean/i }).click();
  555 |       await expect(waiterPage.getByText(/Table T5 marked clean and is now AVAILABLE/i)).toBeVisible({ timeout: 10_000 });
  556 |       await waiterPage.getByRole('button', { name: 'Activate table' }).click();
  557 |       await expect(waiterPage.getByText(/Table T5 activated/i)).toBeVisible({ timeout: 10_000 });
  558 | 
  559 |       await guestPageB.goto(`${BASE}/guest/table/${t5Qr}`);
  560 |       await expect(guestPageB.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 15_000 });
  561 |       await expect(guestPageB.getByText(/Awaiting staff verification/i)).toHaveCount(0);
  562 |       await expect(guestPageB.getByText(/Verified table access active/i)).toHaveCount(0);
  563 |     } finally {
  564 |       await Promise.all([waiterCtx.close(), guestCtxA.close(), guestCtxB.close()]);
  565 |     }
  566 |   });
  567 | 
  568 |   test('A10 Extended: Settled receipt, Orders/Service/Bill/Cart clearing, in-flight stale GET guard, Back/Forward history, forced WS reconnect, Family B isolation, and 320px/390px keyboard check', async ({
  569 |     browser,
  570 |   }) => {
  571 |     const t6Qr = lookupTableQr('T6');
  572 |     const waiterCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  573 |     const kitchenCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  574 |     const managerCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  575 |     const guestCtxA = await browser.newContext({ viewport: { width: 390, height: 844 } });
  576 |     const guestCtxB = await browser.newContext({ viewport: { width: 320, height: 640 } });
  577 | 
  578 |     const waiterPage = await waiterCtx.newPage();
  579 |     const kitchenPage = await kitchenCtx.newPage();
  580 |     const managerPage = await managerCtx.newPage();
  581 |     const guestPageA = await guestCtxA.newPage();
  582 |     const guestPageB = await guestCtxB.newPage();
  583 | 
  584 |     let releaseHeldStaleOrdersGet: (() => void) | undefined;
  585 | 
  586 |     try {
  587 |       for (const [page, email, expectedUrl] of [
  588 |         [waiterPage, 'waiter@ramanam.demo', /\/ops\/waiter/],
  589 |         [kitchenPage, 'kitchen@ramanam.demo', /\/ops\/kitchen/],
  590 |         [managerPage, 'manager@ramanam.demo', /\/ops\/owner/],
  591 |       ] as const) {
  592 |         await page.goto(`${BASE}/ops/login`);
  593 |         await page.getByLabel('Email').fill(email);
  594 |         await page.getByRole('textbox', { name: 'Password' }).fill(DEMO_PASS);
  595 |         await page.getByRole('button', { name: 'Sign in' }).click();
  596 |         await expect(page).toHaveURL(expectedUrl, { timeout: 15_000 });
  597 |       }
  598 | 
  599 |       // 1. Waiter activates T6 for Family A
  600 |       await waiterPage.getByRole('button', { name: /T6/i }).first().click();
  601 |       await waiterPage.getByRole('button', { name: 'Activate table' }).click();
  602 |       await expect(waiterPage.getByText(/Table T6 activated/i)).toBeVisible({ timeout: 10_000 });
  603 | 
  604 |       // 2. Guest A opens T6, places South Indian Filter Coffee (₹80 + 5% = ₹84.00) -> Waiter accepts -> auto-promotes
  605 |       await guestPageA.goto(`${BASE}/guest/table/${t6Qr}`);
  606 |       await expect(guestPageA.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 15_000 });
  607 |       await guestPageA.getByRole('button', { name: 'Customize and add South Indian Filter Coffee' }).click();
  608 |       await guestPageA.getByRole('button', { name: /Add to order/i }).click();
> 609 |       await guestPageA.getByRole('button', { name: /View cart/i }).click();
      |                                                                    ^ TimeoutError: locator.click: Timeout 20000ms exceeded.
  610 |       await guestPageA.getByRole('button', { name: /Submit order/i }).click();
  611 |       await expect(guestPageA.getByText(/Awaiting waiter verification/i)).toBeVisible({ timeout: 10_000 });
  612 | 
  613 |       await waiterPage.getByRole('button', { name: /^Orders/i }).first().click();
  614 |       await waiterPage.getByRole('button', { name: 'Verify & accept' }).first().click();
  615 |       await expect(guestPageA.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15_000 });
  616 | 
  617 |       // 3. Kitchen cooks & marks Filter Coffee ready; Waiter serves it
  618 |       await kitchenPage.bringToFront();
  619 |       await kitchenPage.getByRole('tab', { name: /^Beverages\b/ }).click();
  620 |       await expect(kitchenPage.getByRole('button', { name: 'Start preparing' }).first()).toBeEnabled({ timeout: 10_000 });
  621 |       const startTaskResp = kitchenPage.waitForResponse((r) => r.url().includes('/kitchen/tasks/') && r.url().endsWith('/start'));
  622 |       await kitchenPage.getByRole('button', { name: 'Start preparing' }).first().click();
  623 |       expect((await startTaskResp).status()).toBe(201);
  624 |       await expect(kitchenPage.getByRole('button', { name: 'Mark ready' }).first()).toBeEnabled({ timeout: 10_000 });
  625 |       const readyTaskResp = kitchenPage.waitForResponse((r) => r.url().includes('/kitchen/tasks/') && r.url().endsWith('/ready'));
  626 |       await kitchenPage.getByRole('button', { name: 'Mark ready' }).first().click();
  627 |       expect((await readyTaskResp).status()).toBe(201);
  628 | 
  629 |       await waiterPage.bringToFront();
  630 |       await waiterPage.getByRole('button', { name: /Serving/i }).first().click();
  631 |       await expect(waiterPage.getByRole('button', { name: 'Mark served' }).first()).toBeEnabled({ timeout: 10_000 });
  632 |       await waiterPage.getByRole('button', { name: 'Mark served' }).first().click();
  633 | 
  634 |       // 4. Guest A requests WATER (Service tab), Waiter completes WATER, Guest A populates localStorage cart (Plain Dosa)
  635 |       await guestPageA.getByRole('button', { name: /^Service$/ }).click();
  636 |       await guestPageA.getByRole('button', { name: 'Request', exact: true }).first().click();
  637 |       await expect(guestPageA.getByText('Requested').first()).toBeVisible({ timeout: 10_000 });
  638 |       await waiterPage.getByRole('button', { name: /^Requests/i }).first().click();
  639 |       await waiterPage.getByRole('button', { name: 'Complete' }).first().click();
  640 |       await expect(guestPageA.getByText('Completed').first()).toBeVisible({ timeout: 10_000 });
  641 | 
  642 |       await guestPageA.getByRole('button', { name: /^Menu$/ }).click();
  643 |       await guestPageA.getByRole('button', { name: 'Customize and add Plain Dosa' }).click();
  644 |       await guestPageA.getByRole('button', { name: /Add to order/i }).click();
  645 |       const cartPreClosure = await guestPageA.evaluate(() => localStorage.getItem('dineflow-guest-cart-v1') ?? '');
  646 |       expect(cartPreClosure).toContain('Plain Dosa');
  647 | 
  648 |       // 5. Manager checks out & settles T6 via Cash -> Guest A views Bill & settled Receipt!
  649 |       await guestPageA.getByRole('button', { name: /^Bill$/ }).click();
  650 |       await expect(guestPageA.getByText('South Indian Filter Coffee').first()).toBeVisible({ timeout: 10_000 });
  651 |       await guestPageA.getByRole('button', { name: 'Request bill' }).click();
  652 | 
  653 |       await managerPage.goto(`${BASE}/ops/cashier`);
  654 |       await managerPage.getByRole('button', { name: 'Select Table T6 bill' }).click();
  655 |       await managerPage.getByRole('button', { name: 'Begin checkout' }).click();
  656 |       await expect(managerPage.getByText(/Checkout started/i)).toBeVisible({ timeout: 10_000 });
  657 |       await managerPage.getByRole('button', { name: 'Finalize bill' }).click();
  658 |       await expect(managerPage.getByText(/Bill finalized/i)).toBeVisible({ timeout: 10_000 });
  659 |       await managerPage.getByRole('button', { name: 'Cash', exact: true }).click();
  660 |       await managerPage.getByPlaceholder(/84\.00/).fill('84');
  661 |       await managerPage.getByRole('button', { name: 'Review cash settlement' }).click();
  662 |       await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
  663 |       await expect(managerPage.getByText(/Receipt .* issued/i)).toBeVisible({ timeout: 10_000 });
  664 | 
  665 |       // Guest A now sees settled receipt in DOM and has Orders + Service Requests + Bill + Receipt + Cart populated
  666 |       await expect(guestPageA.getByText('Payment recorded', { exact: true })).toBeVisible({ timeout: 15_000 });
  667 |       const receiptNumberMatch = (await guestPageA.getByText(/Receipt RCP-/i).textContent({ timeout: 10_000 })) ?? '';
  668 |       expect(receiptNumberMatch).toMatch(/RCP-/);
  669 | 
  670 |       // Inspect live React Query cache via #root React Fiber BEFORE revocation
  671 |       await guestPageA.getByRole('button', { name: /^Orders/ }).click();
  672 |       await expect(guestPageA.getByText('South Indian Filter Coffee').first()).toBeVisible({ timeout: 10_000 });
  673 |       await guestPageA.getByRole('button', { name: /^Bill$/ }).click();
  674 |       const preCache = await inspectGuestQueryCache(guestPageA);
  675 |       expect(preCache.foundClient).toBe(true);
  676 |       const privateKeysBefore = preCache.queries.filter((q) => ['orders', 'service-requests', 'bill', 'receipt'].includes(String(q.key[1])));
  677 |       expect(privateKeysBefore.filter((q) => q.hasData).length).toBeGreaterThanOrEqual(4);
  678 |       expect(privateKeysBefore.some((q) => q.key[1] === 'orders' && q.text.includes('South Indian Filter Coffee'))).toBe(true);
  679 |       expect(privateKeysBefore.some((q) => q.key[1] === 'receipt' && q.text.includes('RCP-'))).toBe(true);
  680 | 
  681 |       // Positive WebSocket handshake check BEFORE revocation confirms raw probe actually receives df:ready when active
  682 |       const activeWsProbe = await probeForcedGuestSocketConnect(guestPageA);
  683 |       expect(activeWsProbe.ready).toBe(true);
  684 | 
  685 |       // 6. Capture a genuine pre-closure GET /guest/orders (200 OK) response and hold it across session closure
  686 |       let releaseStaleOrders!: () => void;
  687 |       const staleOrdersPromise = new Promise<void>((r) => {
  688 |         releaseStaleOrders = r;
  689 |       });
  690 |       releaseHeldStaleOrdersGet = releaseStaleOrders;
  691 |       let staleOrdersCaptured!: () => void;
  692 |       const staleOrdersCapturedPromise = new Promise<void>((r) => {
  693 |         staleOrdersCaptured = r;
  694 |       });
  695 |       await guestPageA.route('**/api/v1/guest/orders*', async (route) => {
  696 |         const res = await route.fetch();
  697 |         staleOrdersCaptured();
  698 |         await staleOrdersPromise;
  699 |         await route.fulfill({ response: res });
  700 |       }, { times: 1 });
  701 |       // Trigger an orders query refetch by bringing Guest A to front and dispatching pageshow without awaiting closure yet
  702 |       await guestPageA.bringToFront();
  703 |       await guestPageA.getByRole('button', { name: /^Orders/ }).click();
  704 |       await guestPageA.evaluate(() => {
  705 |         window.dispatchEvent(new Event('pageshow'));
  706 |       });
  707 |       await Promise.race([
  708 |         staleOrdersCapturedPromise,
  709 |         new Promise((_, rej) => setTimeout(() => rej(new Error('Timed out waiting for held GET /guest/orders capture')), 10_000)),
```