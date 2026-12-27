# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m2f-exceptions-recovery-closure.spec.ts >> M2F Ramanam — Corrections, Staff Cancellation, Financial Recovery & Table Turnover >> A10 Extended: Settled receipt, Orders/Service/Bill/Cart clearing, in-flight stale GET guard, Back/Forward history, forced WS reconnect, Family B isolation, and 320px/390px keyboard check
- Location: .verification-cache\r04hc-repro\cascade\m2f-exceptions-recovery-closure.spec.ts:569:3

# Error details

```
TimeoutError: locator.click: Timeout 20000ms exceeded.
Call log:
  - waiting for getByRole('button', { name: 'Finalize bill' })

```

# Test source

```ts
  558 |       await expect(waiterPage.getByText(/Table T5 activated/i)).toBeVisible({ timeout: 10_000 });
  559 | 
  560 |       await guestPageB.goto(`${BASE}/guest/table/${t5Qr}`);
  561 |       await expect(guestPageB.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 15_000 });
  562 |       await expect(guestPageB.getByText(/Awaiting staff verification/i)).toHaveCount(0);
  563 |       await expect(guestPageB.getByText(/Verified table access active/i)).toHaveCount(0);
  564 |     } finally {
  565 |       await Promise.all([waiterCtx.close(), guestCtxA.close(), guestCtxB.close()]);
  566 |     }
  567 |   });
  568 | 
  569 |   test('A10 Extended: Settled receipt, Orders/Service/Bill/Cart clearing, in-flight stale GET guard, Back/Forward history, forced WS reconnect, Family B isolation, and 320px/390px keyboard check', async ({
  570 |     browser,
  571 |   }) => {
  572 |     const t6Qr = lookupTableQr('T6');
  573 |     const waiterCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  574 |     const kitchenCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  575 |     const managerCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  576 |     const guestCtxA = await browser.newContext({ viewport: { width: 390, height: 844 } });
  577 |     const guestCtxB = await browser.newContext({ viewport: { width: 320, height: 640 } });
  578 | 
  579 |     const waiterPage = await waiterCtx.newPage();
  580 |     const kitchenPage = await kitchenCtx.newPage();
  581 |     const managerPage = await managerCtx.newPage();
  582 |     const guestPageA = await guestCtxA.newPage();
  583 |     const guestPageB = await guestCtxB.newPage();
  584 | 
  585 |     let releaseHeldStaleOrdersGet: (() => void) | undefined;
  586 | 
  587 |     try {
  588 |       for (const [page, email, expectedUrl] of [
  589 |         [waiterPage, 'waiter@ramanam.demo', /\/ops\/waiter/],
  590 |         [kitchenPage, 'kitchen@ramanam.demo', /\/ops\/kitchen/],
  591 |         [managerPage, 'manager@ramanam.demo', /\/ops\/owner/],
  592 |       ] as const) {
  593 |         await page.goto(`${BASE}/ops/login`);
  594 |         await page.getByLabel('Email').fill(email);
  595 |         await page.getByRole('textbox', { name: 'Password' }).fill(DEMO_PASS);
  596 |         await page.getByRole('button', { name: 'Sign in' }).click();
  597 |         await expect(page).toHaveURL(expectedUrl, { timeout: 15_000 });
  598 |       }
  599 | 
  600 |       // 1. Waiter activates T6 for Family A
  601 |       await waiterPage.getByRole('button', { name: /T6/i }).first().click();
  602 |       await waiterPage.getByRole('button', { name: 'Activate table' }).click();
  603 |       await expect(waiterPage.getByText(/Table T6 activated/i)).toBeVisible({ timeout: 10_000 });
  604 | 
  605 |       // 2. Guest A opens T6, places South Indian Filter Coffee (₹80 + 5% = ₹84.00) -> Waiter accepts -> auto-promotes
  606 |       await guestPageA.goto(`${BASE}/guest/table/${t6Qr}`);
  607 |       await expect(guestPageA.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 15_000 });
  608 |       await guestPageA.getByRole('button', { name: 'Customize and add South Indian Filter Coffee' }).click();
  609 |       await guestPageA.getByRole('button', { name: /Add to order/i }).click();
  610 |       await guestPageA.getByRole('button', { name: /View cart/i }).click();
  611 |       await guestPageA.getByRole('button', { name: /Submit order/i }).click();
  612 |       await expect(guestPageA.getByText(/Awaiting waiter verification/i)).toBeVisible({ timeout: 10_000 });
  613 | 
  614 |       await waiterPage.getByRole('button', { name: /^Orders/i }).first().click();
  615 |       await waiterPage.getByRole('button', { name: 'Verify & accept' }).first().click();
  616 |       await expect(guestPageA.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15_000 });
  617 | 
  618 |       // 3. Kitchen cooks & marks Filter Coffee ready; Waiter serves it
  619 |       await kitchenPage.bringToFront();
  620 |       await kitchenPage.getByRole('tab', { name: /^Beverages\b/ }).click();
  621 |       await expect(kitchenPage.getByRole('button', { name: 'Start preparing' }).first()).toBeEnabled({ timeout: 10_000 });
  622 |       const startTaskResp = kitchenPage.waitForResponse((r) => r.url().includes('/kitchen/tasks/') && r.url().endsWith('/start'));
  623 |       await kitchenPage.getByRole('button', { name: 'Start preparing' }).first().click();
  624 |       expect((await startTaskResp).status()).toBe(201);
  625 |       await expect(kitchenPage.getByRole('button', { name: 'Mark ready' }).first()).toBeEnabled({ timeout: 10_000 });
  626 |       const readyTaskResp = kitchenPage.waitForResponse((r) => r.url().includes('/kitchen/tasks/') && r.url().endsWith('/ready'));
  627 |       await kitchenPage.getByRole('button', { name: 'Mark ready' }).first().click();
  628 |       expect((await readyTaskResp).status()).toBe(201);
  629 | 
  630 |       await waiterPage.bringToFront();
  631 |       await waiterPage.getByRole('button', { name: /Serving/i }).first().click();
  632 |       await expect(waiterPage.getByRole('button', { name: 'Mark served' }).first()).toBeEnabled({ timeout: 10_000 });
  633 |       await waiterPage.getByRole('button', { name: 'Mark served' }).first().click();
  634 | 
  635 |       // 4. Guest A requests WATER (Service tab), Waiter completes WATER, Guest A populates localStorage cart (Plain Dosa)
  636 |       await guestPageA.getByRole('button', { name: /^Service$/ }).click();
  637 |       await guestPageA.getByRole('button', { name: 'Request', exact: true }).first().click();
  638 |       await expect(guestPageA.getByText('Requested').first()).toBeVisible({ timeout: 10_000 });
  639 |       await waiterPage.getByRole('button', { name: /^Requests/i }).first().click();
  640 |       await waiterPage.getByRole('button', { name: 'Complete' }).first().click();
  641 |       await expect(guestPageA.getByText('Completed').first()).toBeVisible({ timeout: 10_000 });
  642 | 
  643 |       await guestPageA.getByRole('button', { name: /^Menu$/ }).click();
  644 |       await guestPageA.getByRole('button', { name: 'Customize and add Plain Dosa' }).click();
  645 |       await guestPageA.getByRole('button', { name: /Add to order/i }).click();
  646 |       const cartPreClosure = await guestPageA.evaluate(() => localStorage.getItem('dineflow-guest-cart-v1') ?? '');
  647 |       expect(cartPreClosure).toContain('Plain Dosa');
  648 | 
  649 |       // 5. Manager checks out & settles T6 via Cash -> Guest A views Bill & settled Receipt!
  650 |       await guestPageA.getByRole('button', { name: /^Bill$/ }).click();
  651 |       await expect(guestPageA.getByText('South Indian Filter Coffee').first()).toBeVisible({ timeout: 10_000 });
  652 |       await guestPageA.getByRole('button', { name: 'Request bill' }).click();
  653 | 
  654 |       await managerPage.goto(`${BASE}/ops/cashier`);
  655 |       await managerPage.getByRole('button', { name: 'Select Table T6 bill' }).click();
  656 |       await managerPage.getByRole('button', { name: 'Begin checkout' }).click();
  657 |       await expect(managerPage.getByText(/Checkout started/i)).toBeVisible({ timeout: 10_000 });
> 658 |       await managerPage.getByRole('button', { name: 'Finalize bill' }).click();
      |                                                                        ^ TimeoutError: locator.click: Timeout 20000ms exceeded.
  659 |       await expect(managerPage.getByText(/Bill finalized/i)).toBeVisible({ timeout: 10_000 });
  660 |       await managerPage.getByRole('button', { name: 'Cash', exact: true }).click();
  661 |       await managerPage.getByPlaceholder(/84\.00/).fill('84');
  662 |       await managerPage.getByRole('button', { name: 'Review cash settlement' }).click();
  663 |       await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
  664 |       await expect(managerPage.getByText(/Receipt .* issued/i)).toBeVisible({ timeout: 10_000 });
  665 | 
  666 |       // Guest A now sees settled receipt in DOM and has Orders + Service Requests + Bill + Receipt + Cart populated
  667 |       await expect(guestPageA.getByText('Payment recorded', { exact: true })).toBeVisible({ timeout: 15_000 });
  668 |       const receiptNumberMatch = (await guestPageA.getByText(/Receipt RCP-/i).textContent({ timeout: 10_000 })) ?? '';
  669 |       expect(receiptNumberMatch).toMatch(/RCP-/);
  670 | 
  671 |       // Inspect live React Query cache via #root React Fiber BEFORE revocation
  672 |       await guestPageA.getByRole('button', { name: /^Orders/ }).click();
  673 |       await expect(guestPageA.getByText('South Indian Filter Coffee').first()).toBeVisible({ timeout: 10_000 });
  674 |       await guestPageA.getByRole('button', { name: /^Bill$/ }).click();
  675 |       const preCache = await inspectGuestQueryCache(guestPageA);
  676 |       expect(preCache.foundClient).toBe(true);
  677 |       const privateKeysBefore = preCache.queries.filter((q) => ['orders', 'service-requests', 'bill', 'receipt'].includes(String(q.key[1])));
  678 |       expect(privateKeysBefore.filter((q) => q.hasData).length).toBeGreaterThanOrEqual(4);
  679 |       expect(privateKeysBefore.some((q) => q.key[1] === 'orders' && q.text.includes('South Indian Filter Coffee'))).toBe(true);
  680 |       expect(privateKeysBefore.some((q) => q.key[1] === 'receipt' && q.text.includes('RCP-'))).toBe(true);
  681 | 
  682 |       // Positive WebSocket handshake check BEFORE revocation confirms raw probe actually receives df:ready when active
  683 |       const activeWsProbe = await probeForcedGuestSocketConnect(guestPageA);
  684 |       expect(activeWsProbe.ready).toBe(true);
  685 | 
  686 |       // 6. Capture a genuine pre-closure GET /guest/orders (200 OK) response and hold it across session closure
  687 |       let releaseStaleOrders!: () => void;
  688 |       const staleOrdersPromise = new Promise<void>((r) => {
  689 |         releaseStaleOrders = r;
  690 |       });
  691 |       releaseHeldStaleOrdersGet = releaseStaleOrders;
  692 |       let staleOrdersCaptured!: () => void;
  693 |       const staleOrdersCapturedPromise = new Promise<void>((r) => {
  694 |         staleOrdersCaptured = r;
  695 |       });
  696 |       await guestPageA.route('**/api/v1/guest/orders*', async (route) => {
  697 |         const res = await route.fetch();
  698 |         staleOrdersCaptured();
  699 |         await staleOrdersPromise;
  700 |         await route.fulfill({ response: res });
  701 |       }, { times: 1 });
  702 |       // Trigger an orders query refetch by bringing Guest A to front and dispatching pageshow without awaiting closure yet
  703 |       await guestPageA.bringToFront();
  704 |       await guestPageA.getByRole('button', { name: /^Orders/ }).click();
  705 |       await guestPageA.evaluate(() => {
  706 |         window.dispatchEvent(new Event('pageshow'));
  707 |       });
  708 |       await Promise.race([
  709 |         staleOrdersCapturedPromise,
  710 |         new Promise((_, rej) => setTimeout(() => rej(new Error('Timed out waiting for held GET /guest/orders capture')), 10_000)),
  711 |       ]);
  712 | 
  713 |       // Waiter closes T6 (SETTLED) -> revokes Family A credentials & broadcasts guest.revoked
  714 |       await waiterPage.getByRole('button', { name: 'Live floor' }).click();
  715 |       await waiterPage.getByRole('button', { name: /T6/i }).first().click();
  716 |       await waiterPage.getByLabel('Confirm guests have departed the table').check();
  717 |       await waiterPage.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
  718 |       await expect(waiterPage.getByText(/Table T6 session closed/i)).toBeVisible({ timeout: 10_000 });
  719 | 
  720 |       // Assert live DOM + cache + cart cleared immediately upon revocation BEFORE releasing stale response
  721 |       await expect
  722 |         .poll(async () => (await guestPageA.evaluate(() => localStorage.getItem('dineflow-guest-cart-v1') ?? '')).includes('Plain Dosa'))
  723 |         .toBe(false);
  724 |       await expect(guestPageA.getByText(/Payment recorded/i)).toHaveCount(0);
  725 |       await expect(guestPageA.getByText(/Receipt RCP-/i)).toHaveCount(0);
  726 |       await expect(guestPageA.getByText(/Verified table access active/i)).toHaveCount(0);
  727 |       await expect(guestPageA.getByText('South Indian Filter Coffee')).toHaveCount(0);
  728 | 
  729 |       // Now release held stale pre-closure 200 OK GET /guest/orders response -> MUST NOT repopulate UI or React Query cache!
  730 |       releaseStaleOrders();
  731 |       await guestPageA.waitForTimeout(200);
  732 |       const postRevokeCache = await inspectGuestQueryCache(guestPageA);
  733 |       expect(postRevokeCache.foundClient).toBe(true);
  734 |       const retainedPrivate = postRevokeCache.queries.filter(
  735 |         (q) => ['orders', 'service-requests', 'bill', 'receipt'].includes(String(q.key[1])) && (q.hasData || q.text.includes('Filter Coffee') || q.text.includes('RCP-')),
  736 |       );
  737 |       expect(retainedPrivate).toHaveLength(0);
  738 |       await expect(guestPageA.getByText('South Indian Filter Coffee')).toHaveCount(0);
  739 |       await expect(guestPageA.getByText(/Receipt RCP-/i)).toHaveCount(0);
  740 | 
  741 |       // 7. Forced WebSocket reconnect with old revoked guest cookies MUST fail (no df:ready)
  742 |       const revokedWsProbe = await probeForcedGuestSocketConnect(guestPageA);
  743 |       expect(revokedWsProbe.ready).toBe(false);
  744 |       expect(revokedWsProbe.closed).toBe(true);
  745 | 
  746 |       // 8. Browser Back / Forward navigation (goBack + goForward) + pageshow keeps ALL private state erased
  747 |       await guestPageA.goto(`${BASE}/guest/table/demo-table-05`);
  748 |       await expect(guestPageA.getByRole('heading', { name: /Guest Table Shell/i })).toBeVisible({ timeout: 10_000 });
  749 |       await guestPageA.goBack();
  750 |       await expect(guestPageA).toHaveURL(new RegExp(`/guest/table/${t6Qr}`));
  751 |       await expect(guestPageA.getByText(/This table is not open for ordering yet/i)).toBeVisible({ timeout: 10_000 });
  752 |       await guestPageA.goForward();
  753 |       await expect(guestPageA.getByRole('heading', { name: /Guest Table Shell/i })).toBeVisible({ timeout: 10_000 });
  754 |       await guestPageA.goBack();
  755 |       await expect(guestPageA.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 10_000 });
  756 | 
  757 |       const afterHistoryCache = await inspectGuestQueryCache(guestPageA);
  758 |       expect(
```