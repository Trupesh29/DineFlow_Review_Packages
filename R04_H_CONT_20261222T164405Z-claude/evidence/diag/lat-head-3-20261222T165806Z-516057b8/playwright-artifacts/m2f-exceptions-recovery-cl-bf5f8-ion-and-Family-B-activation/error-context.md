# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m2f-exceptions-recovery-closure.spec.ts >> M2F Ramanam — Corrections, Staff Cancellation, Financial Recovery & Table Turnover >> A10: guest browser revocation clears private UI, query cache, and localStorage cart across reload, back navigation, and Family B activation
- Location: tests\e2e\m2f-exceptions-recovery-closure.spec.ts:475:3

# Error details

```
TimeoutError: locator.click: Timeout 20000ms exceeded.
Call log:
  - waiting for getByRole('button', { name: /View cart/i })
    - locator resolved to <button class="inline-flex min-h-[40px] items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ">View cart & submit</button>
  - attempting click action
    - waiting for element to be visible, enabled and stable
  - element was detached from the DOM, retrying

```

# Test source

```ts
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
  443 |       await pageB.getByRole('button', { name: 'Activate table' }).click();
  444 |       await expect(pageB.getByText(/Table T4 activated/i)).toBeVisible({ timeout: 10_000 });
  445 | 
  446 |       // Waiter A refreshes floor to see Family B OCCUPIED, then holds subsequent floor GETs
  447 |       await pageA.getByRole('button', { name: 'Refresh' }).first().click();
  448 |       await expect(pageA.getByRole('button', { name: /T4 OCCUPIED/i })).toBeVisible({ timeout: 10_000 });
  449 | 
  450 |       await pageA.route('**/api/v1/staff/floor', async (route) => {
  451 |         if (route.request().method() === 'GET') {
  452 |           await heldFloorGetsPromise;
  453 |         }
  454 |         await route.continue();
  455 |       });
  456 | 
  457 |       // Release Family A's held close response while subsequent floor GETs are still held
  458 |       const closeResponseWaiter = pageA.waitForResponse(
  459 |         (r) => r.url().includes('/api/v1/staff/sessions/') && r.url().endsWith('/close'),
  460 |       );
  461 |       releaseHeldClose();
  462 |       await closeResponseWaiter;
  463 | 
  464 |       // Assert intermediate render preserves Family B OCCUPIED, does NOT expose Mark table clean, and does NOT announce CLEANING
  465 |       await expect(pageA.getByRole('button', { name: /T4 OCCUPIED/i })).toBeVisible();
  466 |       await expect(pageA.getByRole('button', { name: /Mark table clean/i })).toHaveCount(0);
  467 |       await expect(pageA.getByText(/Table T4 session closed/i)).toHaveCount(0);
  468 |     } finally {
  469 |       releaseHeldClose?.();
  470 |       releaseHeldFloorGets?.();
  471 |       await Promise.all([waiterCtxA.close(), waiterCtxB.close()]);
  472 |     }
  473 |   });
  474 | 
  475 |   test('A10: guest browser revocation clears private UI, query cache, and localStorage cart across reload, back navigation, and Family B activation', async ({
  476 |     browser,
  477 |   }) => {
  478 |     const t5Qr = lookupTableQr('T5');
  479 |     const waiterCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  480 |     const guestCtxA = await browser.newContext({ viewport: { width: 390, height: 844 } });
  481 |     const guestCtxB = await browser.newContext({ viewport: { width: 390, height: 844 } });
  482 |     const waiterPage = await waiterCtx.newPage();
  483 |     const guestPageA = await guestCtxA.newPage();
  484 |     const guestPageB = await guestCtxB.newPage();
  485 | 
  486 |     try {
  487 |       await waiterPage.goto(`${BASE}/ops/login`);
  488 |       await waiterPage.getByLabel('Email').fill('waiter@ramanam.demo');
  489 |       await waiterPage.getByRole('textbox', { name: 'Password' }).fill(DEMO_PASS);
  490 |       await waiterPage.getByRole('button', { name: 'Sign in' }).click();
  491 |       await expect(waiterPage).toHaveURL(/\/ops\/waiter/, { timeout: 15_000 });
  492 | 
  493 |       // Waiter activates T5 for Family A
  494 |       await waiterPage.getByRole('button', { name: /T5/i }).first().click();
  495 |       await waiterPage.getByRole('button', { name: 'Activate table' }).click();
  496 |       await expect(waiterPage.getByText(/Table T5 activated/i)).toBeVisible({ timeout: 10_000 });
  497 | 
  498 |       // Guest A opens QR, adds Masala Dosa, submits initial order
  499 |       await guestPageA.goto(`${BASE}/guest/table/${t5Qr}`);
  500 |       await expect(guestPageA.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 15_000 });
  501 |       await guestPageA.getByRole('button', { name: 'Customize and add Masala Dosa' }).click();
  502 |       await guestPageA.getByRole('button', { name: /Add to order/i }).click();
> 503 |       await guestPageA.getByRole('button', { name: /View cart/i }).click();
      |                                                                    ^ TimeoutError: locator.click: Timeout 20000ms exceeded.
  504 |       await guestPageA.getByRole('button', { name: /Submit order/i }).click();
  505 |       await expect(guestPageA.getByText(/Awaiting waiter verification/i)).toBeVisible({ timeout: 10_000 });
  506 | 
  507 |       // Waiter accepts & verifies -> Guest A promotes
  508 |       await waiterPage.getByRole('button', { name: /^Orders/i }).first().click();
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
```