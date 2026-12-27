# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: m2f-exceptions-recovery-closure.spec.ts >> M2F Ramanam — Corrections, Staff Cancellation, Financial Recovery & Table Turnover >> A10: guest browser revocation clears private UI, query cache, and localStorage cart across reload, back navigation, and Family B activation
- Location: tests\e2e\m2f-exceptions-recovery-closure.spec.ts:493:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText('Requested').first()
Expected: visible
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText('Requested').first() with timeout 10000ms
  - waiting for getByText('Requested').first()

```

```yaml
- main:
  - paragraph: WELCOME TO
  - heading "Ramanam" [level=1]
  - paragraph: Authentic South Indian
  - paragraph: Table T5 · Main Hall
  - status: Verified table access active. Browse, order, and track your dishes below.
  - button "Menu"
  - button "Orders (1)"
  - button "Service"
  - button "Bill"
  - heading "Table assistance" [level=2]
  - paragraph: Send a direct request to your waiter.
  - paragraph: Request water
  - paragraph: Fresh drinking water for your table
  - button "Request"
  - paragraph: Request napkins
  - paragraph: Additional napkins and cutlery
  - button "Request"
  - paragraph: Call waiter
  - paragraph: Ask a team member to visit your table
  - button "Request"
  - paragraph: Request bill
  - paragraph: Prepare your consolidated table bill
  - button "Request bill"
  - heading "Your requests" [level=3]
  - paragraph: No service requests yet.
  - text: Menu prices exclude 5% demo tax.
```

# Test source

```ts
  433 |         await page.getByLabel('Email').fill('waiter@ramanam.demo');
  434 |         await page.getByRole('textbox', { name: 'Password' }).fill(DEMO_PASS);
  435 |         await page.getByRole('button', { name: 'Sign in' }).click();
  436 |         await expect(page).toHaveURL(/\/ops\/waiter/, { timeout: 15_000 });
  437 |       }
  438 | 
  439 |       // Waiter A activates T4 for Family A
  440 |       await pageA.getByRole('button', { name: /T4/i }).first().click();
  441 |       await pageA.getByRole('button', { name: 'Activate table' }).click();
  442 |       await expect(pageA.getByText(/Table T4 activated/i)).toBeVisible({ timeout: 10_000 });
  443 | 
  444 |       // Hold Waiter A's close response AFTER server commits
  445 |       await pageA.route('**/api/v1/staff/sessions/*/close', async (route) => {
  446 |         const response = await route.fetch();
  447 |         heldCloseSeen();
  448 |         await heldClosePromise;
  449 |         await route.fulfill({ response });
  450 |       }, { times: 1 });
  451 | 
  452 |       await pageA.getByLabel('Confirm guests have departed the table').check();
  453 |       await pageA.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
  454 |       await heldCloseSeenPromise;
  455 | 
  456 |       // Waiter B refreshes, marks T4 clean (AVAILABLE), and seats Family B (OCCUPIED, new session)
  457 |       await pageB.getByRole('button', { name: 'Refresh' }).first().click();
  458 |       await pageB.getByRole('button', { name: /T4 CLEANING/i }).click();
  459 |       await pageB.getByRole('button', { name: /Mark table clean/i }).click();
  460 |       await expect(pageB.getByText(/Table T4 marked clean and is now AVAILABLE/i)).toBeVisible({ timeout: 10_000 });
  461 |       await pageB.getByRole('button', { name: 'Activate table' }).click();
  462 |       await expect(pageB.getByText(/Table T4 activated/i)).toBeVisible({ timeout: 10_000 });
  463 | 
  464 |       // Waiter A refreshes floor to see Family B OCCUPIED, then holds subsequent floor GETs
  465 |       await pageA.getByRole('button', { name: 'Refresh' }).first().click();
  466 |       await expect(pageA.getByRole('button', { name: /T4 OCCUPIED/i })).toBeVisible({ timeout: 10_000 });
  467 | 
  468 |       await pageA.route('**/api/v1/staff/floor', async (route) => {
  469 |         if (route.request().method() === 'GET') {
  470 |           await heldFloorGetsPromise;
  471 |         }
  472 |         await route.continue();
  473 |       });
  474 | 
  475 |       // Release Family A's held close response while subsequent floor GETs are still held
  476 |       const closeResponseWaiter = pageA.waitForResponse(
  477 |         (r) => r.url().includes('/api/v1/staff/sessions/') && r.url().endsWith('/close'),
  478 |       );
  479 |       releaseHeldClose();
  480 |       await closeResponseWaiter;
  481 | 
  482 |       // Assert intermediate render preserves Family B OCCUPIED, does NOT expose Mark table clean, and does NOT announce CLEANING
  483 |       await expect(pageA.getByRole('button', { name: /T4 OCCUPIED/i })).toBeVisible();
  484 |       await expect(pageA.getByRole('button', { name: /Mark table clean/i })).toHaveCount(0);
  485 |       await expect(pageA.getByText(/Table T4 session closed/i)).toHaveCount(0);
  486 |     } finally {
  487 |       releaseHeldClose?.();
  488 |       releaseHeldFloorGets?.();
  489 |       await Promise.all([waiterCtxA.close(), waiterCtxB.close()]);
  490 |     }
  491 |   });
  492 | 
  493 |   test('A10: guest browser revocation clears private UI, query cache, and localStorage cart across reload, back navigation, and Family B activation', async ({
  494 |     browser,
  495 |   }) => {
  496 |     const t5Qr = lookupTableQr('T5');
  497 |     const waiterCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  498 |     const guestCtxA = await browser.newContext({ viewport: { width: 390, height: 844 } });
  499 |     const guestCtxB = await browser.newContext({ viewport: { width: 390, height: 844 } });
  500 |     const waiterPage = await waiterCtx.newPage();
  501 |     const guestPageA = await guestCtxA.newPage();
  502 |     const guestPageB = await guestCtxB.newPage();
  503 | 
  504 |     try {
  505 |       await waiterPage.goto(`${BASE}/ops/login`);
  506 |       await waiterPage.getByLabel('Email').fill('waiter@ramanam.demo');
  507 |       await waiterPage.getByRole('textbox', { name: 'Password' }).fill(DEMO_PASS);
  508 |       await waiterPage.getByRole('button', { name: 'Sign in' }).click();
  509 |       await expect(waiterPage).toHaveURL(/\/ops\/waiter/, { timeout: 15_000 });
  510 | 
  511 |       // Waiter activates T5 for Family A
  512 |       await waiterPage.getByRole('button', { name: /T5/i }).first().click();
  513 |       await waiterPage.getByRole('button', { name: 'Activate table' }).click();
  514 |       await expect(waiterPage.getByText(/Table T5 activated/i)).toBeVisible({ timeout: 10_000 });
  515 | 
  516 |       // Guest A opens QR, adds Masala Dosa, submits initial order
  517 |       await guestPageA.goto(`${BASE}/guest/table/${t5Qr}`);
  518 |       await expect(guestPageA.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 15_000 });
  519 |       await guestPageA.getByRole('button', { name: 'Customize and add Masala Dosa' }).click();
  520 |       await guestPageA.getByRole('button', { name: /Add to order/i }).click();
  521 |       await guestPageA.getByRole('button', { name: /View cart/i }).click();
  522 |       await guestPageA.getByRole('button', { name: /Submit order/i }).click();
  523 |       await expect(guestPageA.getByText(/Awaiting waiter verification/i)).toBeVisible({ timeout: 10_000 });
  524 | 
  525 |       // Waiter accepts & verifies -> Guest A promotes
  526 |       await waiterPage.getByRole('button', { name: /^Orders/i }).first().click();
  527 |       await waiterPage.getByRole('button', { name: 'Verify & accept' }).first().click();
  528 |       await expect(guestPageA.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15_000 });
  529 | 
  530 |       // Guest A requests WATER and also populates local cart with Plain Dosa
  531 |       await guestPageA.getByRole('button', { name: /^Service$/ }).click();
  532 |       await guestPageA.getByRole('button', { name: 'Request', exact: true }).first().click();
> 533 |       await expect(guestPageA.getByText('Requested').first()).toBeVisible({ timeout: 10_000 });
      |                                                               ^ Error: expect(locator).toBeVisible() failed
  534 |       await guestPageA.getByRole('button', { name: /^Menu$/ }).click();
  535 |       await guestPageA.getByRole('button', { name: 'Customize and add Plain Dosa' }).click();
  536 |       await guestPageA.getByRole('button', { name: /Add to order/i }).click();
  537 |       const cartBefore = await guestPageA.evaluate(() => localStorage.getItem('dineflow-guest-cart-v1') ?? '');
  538 |       expect(cartBefore).toContain('Plain Dosa');
  539 | 
  540 |       // Waiter completes WATER, cancels queued Masala Dosa, and closes T5 as NO_CHARGE
  541 |       await waiterPage.getByRole('button', { name: /^Requests/i }).first().click();
  542 |       await waiterPage.getByRole('button', { name: 'Complete' }).first().click();
  543 |       await waiterPage.getByRole('button', { name: 'Live floor' }).click();
  544 |       await waiterPage.getByRole('button', { name: /T5/i }).first().click();
  545 |       await waiterPage.getByRole('button', { name: 'Cancel item' }).first().click();
  546 |       await waiterPage.getByPlaceholder('Reason for queued cancellation').fill('A10 closure prep');
  547 |       await waiterPage.getByRole('button', { name: 'Confirm cancel line' }).click();
  548 |       await expect(waiterPage.getByText(/Cancelled entire line/i)).toBeVisible({ timeout: 10_000 });
  549 | 
  550 |       await waiterPage.getByLabel('Confirm guests have departed the table').check();
  551 |       await waiterPage.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
  552 |       await expect(waiterPage.getByText(/Table T5 session closed \(NO_CHARGE\)/i)).toBeVisible({ timeout: 10_000 });
  553 | 
  554 |       // Guest A browser clears localStorage cart, removes private UI, and rejects reload/back/private APIs
  555 |       await expect
  556 |         .poll(async () => {
  557 |           const raw = await guestPageA.evaluate(() => localStorage.getItem('dineflow-guest-cart-v1') ?? '');
  558 |           return raw.includes('Plain Dosa');
  559 |         })
  560 |         .toBe(false);
  561 |       await expect(guestPageA.getByText(/Verified table access active/i)).toHaveCount(0);
  562 | 
  563 |       await guestPageA.reload();
  564 |       await expect(guestPageA.getByText(/Verified table access active/i)).toHaveCount(0);
  565 |       const apiStatuses = await guestPageA.evaluate(async () => {
  566 |         const urls = ['/api/v1/guest/orders', '/api/v1/guest/bill', '/api/v1/guest/service-requests'];
  567 |         return Promise.all(urls.map(async (u) => (await fetch(u, { credentials: 'include' })).status));
  568 |       });
  569 |       expect(apiStatuses).toEqual([401, 401, 401]);
  570 | 
  571 |       // Waiter marks T5 clean and seats Family B; Guest B sees clean new session with zero Family A state
  572 |       await waiterPage.getByRole('button', { name: /Mark table clean/i }).click();
  573 |       await expect(waiterPage.getByText(/Table T5 marked clean and is now AVAILABLE/i)).toBeVisible({ timeout: 10_000 });
  574 |       await waiterPage.getByRole('button', { name: 'Activate table' }).click();
  575 |       await expect(waiterPage.getByText(/Table T5 activated/i)).toBeVisible({ timeout: 10_000 });
  576 | 
  577 |       await guestPageB.goto(`${BASE}/guest/table/${t5Qr}`);
  578 |       await expect(guestPageB.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 15_000 });
  579 |       await expect(guestPageB.getByText(/Awaiting staff verification/i)).toHaveCount(0);
  580 |       await expect(guestPageB.getByText(/Verified table access active/i)).toHaveCount(0);
  581 |     } finally {
  582 |       await Promise.all([waiterCtx.close(), guestCtxA.close(), guestCtxB.close()]);
  583 |     }
  584 |   });
  585 | 
  586 |   test('A10 Extended: Settled receipt, Orders/Service/Bill/Cart clearing, in-flight stale GET guard, Back/Forward history, forced WS reconnect, Family B isolation, and 320px/390px keyboard check', async ({
  587 |     browser,
  588 |   }) => {
  589 |     const t6Qr = lookupTableQr('T6');
  590 |     const waiterCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  591 |     const kitchenCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  592 |     const managerCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  593 |     const guestCtxA = await browser.newContext({ viewport: { width: 390, height: 844 } });
  594 |     const guestCtxB = await browser.newContext({ viewport: { width: 320, height: 640 } });
  595 | 
  596 |     const waiterPage = await waiterCtx.newPage();
  597 |     const kitchenPage = await kitchenCtx.newPage();
  598 |     const managerPage = await managerCtx.newPage();
  599 |     const guestPageA = await guestCtxA.newPage();
  600 |     const guestPageB = await guestCtxB.newPage();
  601 | 
  602 |     let releaseHeldStaleOrdersGet: (() => void) | undefined;
  603 | 
  604 |     try {
  605 |       for (const [page, email, expectedUrl] of [
  606 |         [waiterPage, 'waiter@ramanam.demo', /\/ops\/waiter/],
  607 |         [kitchenPage, 'kitchen@ramanam.demo', /\/ops\/kitchen/],
  608 |         [managerPage, 'manager@ramanam.demo', /\/ops\/owner/],
  609 |       ] as const) {
  610 |         await page.goto(`${BASE}/ops/login`);
  611 |         await page.getByLabel('Email').fill(email);
  612 |         await page.getByRole('textbox', { name: 'Password' }).fill(DEMO_PASS);
  613 |         await page.getByRole('button', { name: 'Sign in' }).click();
  614 |         await expect(page).toHaveURL(expectedUrl, { timeout: 15_000 });
  615 |       }
  616 | 
  617 |       // 1. Waiter activates T6 for Family A
  618 |       await waiterPage.getByRole('button', { name: /T6/i }).first().click();
  619 |       await waiterPage.getByRole('button', { name: 'Activate table' }).click();
  620 |       await expect(waiterPage.getByText(/Table T6 activated/i)).toBeVisible({ timeout: 10_000 });
  621 | 
  622 |       // 2. Guest A opens T6, places South Indian Filter Coffee (₹80 + 5% = ₹84.00) -> Waiter accepts -> auto-promotes
  623 |       await guestPageA.goto(`${BASE}/guest/table/${t6Qr}`);
  624 |       await expect(guestPageA.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 15_000 });
  625 |       await guestPageA.getByRole('button', { name: 'Customize and add South Indian Filter Coffee' }).click();
  626 |       await guestPageA.getByRole('button', { name: /Add to order/i }).click();
  627 |       await guestPageA.getByRole('button', { name: /View cart/i }).click();
  628 |       await guestPageA.getByRole('button', { name: /Submit order/i }).click();
  629 |       await expect(guestPageA.getByText(/Awaiting waiter verification/i)).toBeVisible({ timeout: 10_000 });
  630 | 
  631 |       await waiterPage.getByRole('button', { name: /^Orders/i }).first().click();
  632 |       await waiterPage.getByRole('button', { name: 'Verify & accept' }).first().click();
  633 |       await expect(guestPageA.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15_000 });
```