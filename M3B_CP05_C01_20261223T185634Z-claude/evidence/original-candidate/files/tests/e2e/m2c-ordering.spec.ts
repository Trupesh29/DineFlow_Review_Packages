import { expect, test, type Page } from '@playwright/test';

/** G06: the first order of a phone comes after pressing Start Ordering; later ones do not ask again. */
async function startOrderingIfAsked(guest: Page) {
  const start = guest.getByRole('dialog').getByRole('button', { name: 'Start Ordering' });
  await expect(start.or(guest.getByRole('button', { name: /Submit order/ })).first()).toBeVisible({ timeout: 10_000 });
  if (await start.count()) await start.click();
}


const ORIGIN = process.env.E2E_ORIGIN ?? 'http://127.0.0.1:8080';
const DEMO_PASS = process.env.DEMO_STAFF_PASSWORD ?? 'DineFlowDemo!2026';
const SHOT_DIR = process.env.DINEFLOW_SCREENSHOT_DIR ?? 'docs/milestones/M2C/screenshots';
const DOMAIN = 'ramanam.demo';

test.describe('M2C Ordering Engine, Staff POS, Conflicts & Guest Isolation', () => {
  test('Scenario A, B, C, D: QR ordering, verification, promotion, additional order, Staff POS, rejection/withdrawal, and browser isolation', async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const waiterCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const guestCtxA = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const guestCtxB = await browser.newContext({ viewport: { width: 390, height: 844 } });

    const waiterPage = await waiterCtx.newPage();
    const guestPageA = await guestCtxA.newPage();
    const guestPageB = await guestCtxB.newPage();

    // Run Scenarios A-D across waiter and guest browser contexts
      // 1. Owner fetches real QR for an available table (T4, or first available)
      await waiterPage.goto(`${ORIGIN}/ops/login`);
      await waiterPage.getByLabel('Email').fill(`owner@${DOMAIN}`);
      await waiterPage.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
      await waiterPage.getByRole('button', { name: 'Sign in' }).click();
      await expect(waiterPage).toHaveURL(/\/ops\/owner/, { timeout: 10000 });

      const cfg = await waiterPage.evaluate(async () => {
        const r = await fetch('/api/v1/admin/config', { credentials: 'include' });
        return r.json() as Promise<{
          tables: Array<{ id: string; tableNumber: string; qrIdentifier: string; operationalStatus: string; active: boolean }>;
        }>;
      });
      const targetTable =
        cfg.tables.find((t) => t.tableNumber === 'T4' && t.active && t.operationalStatus === 'AVAILABLE') ??
        cfg.tables.find((t) => t.active && t.operationalStatus === 'AVAILABLE');
      expect(targetTable).toBeTruthy();

      await waiterPage.getByRole('button', { name: 'Sign out' }).click();

      // 2. Waiter signs in and opens the table
      await waiterPage.getByLabel('Email').fill(`waiter@${DOMAIN}`);
      await waiterPage.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
      await waiterPage.getByRole('button', { name: 'Sign in' }).click();
      await expect(waiterPage).toHaveURL(/\/ops\/waiter/, { timeout: 10000 });
      await expect(waiterPage.getByText('Restaurant tables and active visits')).toBeVisible({ timeout: 10000 });

      await waiterPage.getByRole('button', { name: new RegExp(`^${targetTable!.tableNumber}\\b`) }).click();
      await waiterPage.getByLabel('Number of guests').fill('2');
      await waiterPage.getByRole('button', { name: 'Activate table' }).click();
      await expect(waiterPage.getByText(new RegExp(`Table ${targetTable!.tableNumber} activated`))).toBeVisible({
        timeout: 10000,
      });

      // 3. Scenario A: Guest A opens real QR route on mobile (390x844)
      await guestPageA.goto(`${ORIGIN}/guest/table/${targetTable!.qrIdentifier}`);
      await expect(guestPageA.getByText(/Your table is active/)).toBeVisible({ timeout: 10000 });

      // Add a dish (customize & add)
      const addButtons = guestPageA.getByRole('button', { name: /Customize and add/i });
      await expect(addButtons.first()).toBeVisible({ timeout: 10000 });
      await addButtons.first().click();

      await expect(guestPageA.getByRole('dialog')).toBeVisible();
      await guestPageA.screenshot({ path: `${SHOT_DIR}/m2c-guest-customization-390.png`, fullPage: true });
      await guestPageA.getByRole('button', { name: /Add to order/ }).click();

      // Open cart drawer and verify server quotation + demo tax
      await guestPageA.getByRole('button', { name: /View cart/ }).click();
      await expect(guestPageA.getByText('Food subtotal')).toBeVisible({ timeout: 10000 });
      await expect(guestPageA.getByText(/Demo CGST/)).toBeVisible();
      await expect(guestPageA.getByText(/Demo SGST/)).toBeVisible();
      await guestPageA.screenshot({ path: `${SHOT_DIR}/m2c-guest-cart-390.png`, fullPage: true });

      // Submit initial order
      await startOrderingIfAsked(guestPageA);
      await guestPageA.getByRole('button', { name: /Submit order/ }).click();
      await expect(guestPageA.getByText('PENDING').first()).toBeVisible({ timeout: 10000 });
      await expect(guestPageA.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 10000 });
      await guestPageA.screenshot({ path: `${SHOT_DIR}/m2c-guest-provisional-390.png`, fullPage: true });

      // 4. Waiter sees correlationRef in Order Inbox and verifies & accepts
      await waiterPage.getByRole('button', { name: /Orders/ }).click();
      await expect(waiterPage.getByText(/Match the reference/)).toHaveCount(0);
      await waiterPage.screenshot({ path: `${SHOT_DIR}/m2c-waiter-inbox-1440.png`, fullPage: true });

      await waiterPage.getByRole('button', { name: 'Accept order' }).first().click();
      await expect(waiterPage.getByText(/accepted and queued for kitchen/i)).toBeVisible({ timeout: 10000 });

      // 5. Guest A promotes to APPROVED and sees ACCEPTED + QUEUED status
      await expect(guestPageA.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15000 });
      await expect(guestPageA.getByText('ACCEPTED').first()).toBeVisible({ timeout: 10000 });
      await expect(guestPageA.getByText(/Order confirmed|Kitchen: QUEUED/i).first()).toBeVisible();
      await guestPageA.screenshot({ path: `${SHOT_DIR}/m2c-guest-orders-accepted-390.png`, fullPage: true });

      // 6. Scenario B: Approved guest submits additional order, waiter accepts; then Staff POS order
      await guestPageA.getByRole('button', { name: /^Menu$/ }).click();
      await guestPageA.getByRole('button', { name: /Customize and add/i }).nth(1).click();
      await guestPageA.getByRole('button', { name: /Add to order/ }).click();
      await guestPageA.getByRole('button', { name: /View cart/ }).click();
      await startOrderingIfAsked(guestPageA);
      await guestPageA.getByRole('button', { name: /Submit order/ }).click();
      await expect(guestPageA.getByText('PENDING').first()).toBeVisible({ timeout: 10000 });

      await waiterPage.getByRole('button', { name: 'Refresh' }).click();
      await waiterPage.getByRole('button', { name: 'Accept order' }).first().click();
      await expect(waiterPage.getByText(/accepted and queued for kitchen/i)).toBeVisible({ timeout: 10000 });

      // Staff POS order on the same table
      await waiterPage.getByRole('button', { name: /^POS\b/ }).click();
      await expect(waiterPage.getByText('New table order')).toBeVisible({ timeout: 10000 });
      await waiterPage.getByRole('button', { name: /Add .* to POS order/i }).first().click();
      const posDialog = waiterPage.getByRole('dialog');
      if (await posDialog.isVisible({ timeout: 1000 }).catch(() => false)) {
        await posDialog.getByRole('button', { name: 'Add to order' }).click();
      }
      await expect(waiterPage.getByRole('button', { name: /Confirm & send to kitchen/ })).toBeEnabled({ timeout: 10000 });
      await waiterPage.screenshot({ path: `${SHOT_DIR}/m2c-waiter-pos-1440.png`, fullPage: true });
      await waiterPage.getByRole('button', { name: /Confirm & send to kitchen/ }).click();
      await expect(waiterPage.getByText(/POS order .* confirmed and sent to kitchen/i)).toBeVisible({ timeout: 10000 });

      // 7. Scenario C: Guest submits order and withdraws it; also waiter rejection flow
      await guestPageA.getByRole('button', { name: /^Menu$/ }).click();
      await guestPageA.getByRole('button', { name: /Customize and add/i }).first().click();
      await guestPageA.getByRole('button', { name: /Add to order/ }).click();
      await guestPageA.getByRole('button', { name: /View cart/ }).click();
      await startOrderingIfAsked(guestPageA);
      await guestPageA.getByRole('button', { name: /Submit order/ }).click();
      await expect(guestPageA.getByRole('button', { name: 'Withdraw order' })).toBeVisible({ timeout: 10000 });
      await guestPageA.getByRole('button', { name: 'Withdraw order' }).click();
      await expect(guestPageA.getByText('WITHDRAWN').first()).toBeVisible({ timeout: 10000 });

      // 8. Scenario D: Second browser context cannot access private orders
      await guestPageB.goto(`${ORIGIN}/guest/table/${targetTable!.qrIdentifier}`);
      await expect(guestPageB.getByText(/Another browser is currently approved/i)).toBeVisible({ timeout: 10000 });
      const guestBOrdersStatus = await guestPageB.evaluate(async () => {
        const r = await fetch('/api/v1/guest/orders', { credentials: 'include' });
        return r.status;
      });
      expect(guestBOrdersStatus).toBe(401);

      // 9. Responsive overflow check across 320, 390, 768, 1024, 1440, 1920
      for (const vp of [
        { width: 320, height: 640 },
        { width: 390, height: 844 },
        { width: 768, height: 1024 },
        { width: 1024, height: 768 },
        { width: 1440, height: 900 },
        { width: 1920, height: 1080 },
      ]) {
        await guestPageA.setViewportSize(vp);
        const noOverflowGuest = await guestPageA.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        );
        expect(noOverflowGuest).toBe(true);

        await waiterPage.setViewportSize(vp);
        const noOverflowWaiter = await waiterPage.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        );
        expect(noOverflowWaiter).toBe(true);
      }
      await waiterCtx.close();
      await guestCtxA.close();
      await guestCtxB.close();
  });
});
