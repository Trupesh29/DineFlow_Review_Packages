# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m2f-exceptions-recovery-closure.spec.ts >> M2F Ramanam — Corrections, Staff Cancellation, Financial Recovery & Table Turnover >> A10 Extended: Settled receipt, Orders/Service/Bill/Cart clearing, in-flight stale GET guard, Back/Forward history, forced WS reconnect, Family B isolation, and 320px/390px keyboard check
- Location: tests\e2e\m2f-exceptions-recovery-closure.spec.ts:568:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText(/Table T6 session closed/i)
Expected: visible
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText(/Table T6 session closed/i) with timeout 10000ms
  - waiting for getByText(/Table T6 session closed/i)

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
  - alert: Dining session was modified. Refresh and retry.
  - paragraph: Available
  - paragraph: "4"
  - paragraph: Occupied
  - paragraph: "4"
  - paragraph: Cleaning
  - paragraph: "0"
  - paragraph: Disabled
  - paragraph: "0"
  - heading "Live floor" [level=2]
  - paragraph: Restaurant tables and active visits
  - button "Refresh"
  - heading "Main Hall" [level=3]
  - button "T1 AVAILABLE 4 seats":
    - text: T1 AVAILABLE
    - paragraph: 4 seats
  - button "T2 OCCUPIED 2 guests":
    - text: T2 OCCUPIED
    - paragraph: 2 guests
  - button "T3 AVAILABLE 4 seats":
    - text: T3 AVAILABLE
    - paragraph: 4 seats
  - button "T4 OCCUPIED 2 guests":
    - text: T4 OCCUPIED
    - paragraph: 2 guests
  - button "T5 OCCUPIED 2 guests":
    - text: T5 OCCUPIED
    - paragraph: 2 guests
  - heading "Courtyard" [level=3]
  - button "T6 OCCUPIED 2 guests":
    - text: T6 OCCUPIED
    - paragraph: 2 guests
  - button "T7 AVAILABLE 4 seats":
    - text: T7 AVAILABLE
    - paragraph: 4 seats
  - button "T8 AVAILABLE 2 seats":
    - text: T8 AVAILABLE
    - paragraph: 2 seats
  - heading "Table T6" [level=3]
  - paragraph: Courtyard · Active visit · 2 guests
  - text: Session status CLOSING Primary waiter Rahul Verma Guest access APPROVED Accepted orders 1 Pending QR orders 0 Accepted total before cancellations ₹80.00
  - paragraph: Accepted lines
  - paragraph: 1 × South Indian Filter Coffee
  - paragraph: ORD-165744-451 · SERVED · ₹80.00
  - paragraph: Session closure & turnover
  - checkbox "Confirm guests have departed the table" [checked]
  - text: Confirm guests have departed the table
  - button "Close session & move to CLEANING"
```

# Test source

```ts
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
  710 |       ]);
  711 | 
  712 |       // Waiter closes T6 (SETTLED) -> revokes Family A credentials & broadcasts guest.revoked
  713 |       await waiterPage.getByRole('button', { name: 'Live floor' }).click();
  714 |       await waiterPage.getByRole('button', { name: /T6/i }).first().click();
  715 |       await waiterPage.getByLabel('Confirm guests have departed the table').check();
  716 |       await waiterPage.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
> 717 |       await expect(waiterPage.getByText(/Table T6 session closed/i)).toBeVisible({ timeout: 10_000 });
      |                                                                      ^ Error: expect(locator).toBeVisible() failed
  718 | 
  719 |       // Assert live DOM + cache + cart cleared immediately upon revocation BEFORE releasing stale response
  720 |       await expect
  721 |         .poll(async () => (await guestPageA.evaluate(() => localStorage.getItem('dineflow-guest-cart-v1') ?? '')).includes('Plain Dosa'))
  722 |         .toBe(false);
  723 |       await expect(guestPageA.getByText(/Payment recorded/i)).toHaveCount(0);
  724 |       await expect(guestPageA.getByText(/Receipt RCP-/i)).toHaveCount(0);
  725 |       await expect(guestPageA.getByText(/Verified table access active/i)).toHaveCount(0);
  726 |       await expect(guestPageA.getByText('South Indian Filter Coffee')).toHaveCount(0);
  727 | 
  728 |       // Now release held stale pre-closure 200 OK GET /guest/orders response -> MUST NOT repopulate UI or React Query cache!
  729 |       releaseStaleOrders();
  730 |       await guestPageA.waitForTimeout(200);
  731 |       const postRevokeCache = await inspectGuestQueryCache(guestPageA);
  732 |       expect(postRevokeCache.foundClient).toBe(true);
  733 |       const retainedPrivate = postRevokeCache.queries.filter(
  734 |         (q) => ['orders', 'service-requests', 'bill', 'receipt'].includes(String(q.key[1])) && (q.hasData || q.text.includes('Filter Coffee') || q.text.includes('RCP-')),
  735 |       );
  736 |       expect(retainedPrivate).toHaveLength(0);
  737 |       await expect(guestPageA.getByText('South Indian Filter Coffee')).toHaveCount(0);
  738 |       await expect(guestPageA.getByText(/Receipt RCP-/i)).toHaveCount(0);
  739 | 
  740 |       // 7. Forced WebSocket reconnect with old revoked guest cookies MUST fail (no df:ready)
  741 |       const revokedWsProbe = await probeForcedGuestSocketConnect(guestPageA);
  742 |       expect(revokedWsProbe.ready).toBe(false);
  743 |       expect(revokedWsProbe.closed).toBe(true);
  744 | 
  745 |       // 8. Browser Back / Forward navigation (goBack + goForward) + pageshow keeps ALL private state erased
  746 |       await guestPageA.goto(`${BASE}/guest/table/demo-table-05`);
  747 |       await expect(guestPageA.getByRole('heading', { name: /Guest Table Shell/i })).toBeVisible({ timeout: 10_000 });
  748 |       await guestPageA.goBack();
  749 |       await expect(guestPageA).toHaveURL(new RegExp(`/guest/table/${t6Qr}`));
  750 |       await expect(guestPageA.getByText(/This table is not open for ordering yet/i)).toBeVisible({ timeout: 10_000 });
  751 |       await guestPageA.goForward();
  752 |       await expect(guestPageA.getByRole('heading', { name: /Guest Table Shell/i })).toBeVisible({ timeout: 10_000 });
  753 |       await guestPageA.goBack();
  754 |       await expect(guestPageA.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 10_000 });
  755 | 
  756 |       const afterHistoryCache = await inspectGuestQueryCache(guestPageA);
  757 |       expect(
  758 |         afterHistoryCache.queries.filter((q) => ['orders', 'service-requests', 'bill', 'receipt'].includes(String(q.key[1])) && q.hasData),
  759 |       ).toHaveLength(0);
  760 |       expect(await guestPageA.evaluate(() => localStorage.getItem('dineflow-guest-cart-v1') ?? '')).not.toContain('Plain Dosa');
  761 |       expect(await guestPageA.evaluate(() => sessionStorage.length)).toBe(0);
  762 | 
  763 |       // Direct REST calls with old cookies return 401 across all private endpoints
  764 |       const restDenials = await guestPageA.evaluate(async () => {
  765 |         const urls = ['/api/v1/guest/orders', '/api/v1/guest/bill', '/api/v1/guest/receipt', '/api/v1/guest/service-requests'];
  766 |         return Promise.all(urls.map(async (u) => (await fetch(u, { credentials: 'include' })).status));
  767 |       });
  768 |       expect(restDenials).toEqual([401, 401, 401, 401]);
  769 | 
  770 |       // 390px and 320px responsive + keyboard traversal check on revoked Guest A
  771 |       await guestPageA.setViewportSize({ width: 390, height: 844 });
  772 |       expect(await guestPageA.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  773 |       await guestPageA.screenshot({ path: `${SHOT_DIR}/m2f-a10-revoked-390.png` });
  774 | 
  775 |       await guestPageA.setViewportSize({ width: 320, height: 640 });
  776 |       expect(await guestPageA.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  777 |       for (let i = 0; i < 6; i++) {
  778 |         await guestPageA.keyboard.press('Tab');
  779 |       }
  780 |       await guestPageA.screenshot({ path: `${SHOT_DIR}/m2f-a10-revoked-320.png` });
  781 | 
  782 |       // 9. Family B clean isolation on T6 (320px viewport)
  783 |       await waiterPage.getByRole('button', { name: /Mark table clean/i }).click();
  784 |       await expect(waiterPage.getByText(/Table T6 marked clean and is now AVAILABLE/i)).toBeVisible({ timeout: 10_000 });
  785 |       await waiterPage.getByRole('button', { name: 'Activate table' }).click();
  786 |       await expect(waiterPage.getByText(/Table T6 activated/i)).toBeVisible({ timeout: 10_000 });
  787 | 
  788 |       await guestPageB.goto(`${BASE}/guest/table/${t6Qr}`);
  789 |       await expect(guestPageB.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 15_000 });
  790 |       expect(await guestPageB.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  791 |       await expect(guestPageB.getByText(/Your table is active/i)).toBeVisible({ timeout: 10_000 });
  792 |       await expect(guestPageB.getByText(/Payment recorded/i)).toHaveCount(0);
  793 |       await expect(guestPageB.getByText(/Receipt RCP-/i)).toHaveCount(0);
  794 |       await expect(guestPageB.getByText(/Verified table access active/i)).toHaveCount(0);
  795 |       await guestPageB.screenshot({ path: `${SHOT_DIR}/m2f-a10-family-b-clean-320.png` });
  796 |     } finally {
  797 |       releaseHeldStaleOrdersGet?.();
  798 |       await Promise.all([waiterCtx.close(), kitchenCtx.close(), managerCtx.close(), guestCtxA.close(), guestCtxB.close()]);
  799 |     }
  800 |   });
  801 | });
  802 | 
```