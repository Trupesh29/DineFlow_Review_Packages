import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8080';
const SHOT_DIR = process.env.M2F_SHOT_DIR || 'docs/evidence/verification-runs/M2F_RAMANAM/latest/screenshots';
const DEMO_PASS = (process.env.DEMO_STAFF_PASSWORD ?? (() => { throw new Error('DEMO_STAFF_PASSWORD is required'); })());
const VERIFY_DB = process.env.VERIFY_DB_NAME || '';

function lookupTableQr(tableNumber: string): string {
  if (!VERIFY_DB) throw new Error('VERIFY_DB_NAME is required');
  return execFileSync(
    'docker',
    [
      'exec',
      'dineflow-postgres-test',
      'psql',
      '-U',
      'dineflow_test',
      '-d',
      VERIFY_DB,
      '-t',
      '-A',
      '-c',
      `SELECT qr_identifier FROM restaurant_tables WHERE table_number='${tableNumber}' LIMIT 1;`,
    ],
    { encoding: 'utf8' },
  ).trim();
}

test.describe('M2F Ramanam — Corrections, Staff Cancellation, Financial Recovery & Table Turnover', () => {
  test.setTimeout(480_000);

  test('Waiter queued cancel (₹340), Kitchen block disabled DOM + unblock, Manager post-start cancel, Reversal+Re-settle, and Closure+Mark clean (desktop + 390px)', async ({
    browser,
  }) => {
    const t1Qr = lookupTableQr('T1');

    const waiterCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const kitchenCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const managerCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const guestCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });

    const waiterPage = await waiterCtx.newPage();
    const kitchenPage = await kitchenCtx.newPage();
    const managerPage = await managerCtx.newPage();
    const guestPage = await guestCtx.newPage();

    // 1. Login Waiter, Kitchen, Manager
    for (const [page, email, expectedUrl] of [
      [waiterPage, 'waiter@ramanam.demo', /\/ops\/waiter/],
      [kitchenPage, 'kitchen@ramanam.demo', /\/ops\/kitchen/],
      [managerPage, 'manager@ramanam.demo', /\/ops\/owner/],
    ] as const) {
      await page.goto(`${BASE}/ops/login`);
      await page.getByLabel('Email').fill(email);
      await page.getByRole('textbox', { name: 'Password' }).fill(DEMO_PASS);
      await page.getByRole('button', { name: 'Sign in' }).click();
      await expect(page).toHaveURL(expectedUrl, { timeout: 15_000 });
    }

    // 2. Waiter activates Table T1 and Guest views QR
    await waiterPage.getByRole('button', { name: /T1/i }).first().click();
    await waiterPage.getByRole('button', { name: 'Activate table' }).click();
    await expect(waiterPage.getByText(/Table T1 activated/i)).toBeVisible({ timeout: 10_000 });

    await guestPage.goto(`${BASE}/guest/table/${t1Qr}`);
    await expect(guestPage.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 15_000 });

    // 3. Waiter places POS order on T1: 2 x Masala Dosa (₹340) + 1 x South Indian Filter Coffee (₹80)
    await waiterPage.getByRole('button', { name: 'New POS order' }).click();
    await waiterPage.getByPlaceholder('Search Ramanam menu...').fill('Masala Dosa');
    await waiterPage.getByRole('button', { name: 'Add Masala Dosa to POS order' }).click();
    await waiterPage.getByRole('button', { name: 'Add Masala Dosa to POS order' }).click();
    await waiterPage.getByPlaceholder('Search Ramanam menu...').fill('South Indian Filter Coffee');
    await waiterPage.getByRole('button', { name: 'Add South Indian Filter Coffee to POS order' }).click();
    await waiterPage.getByRole('button', { name: /Confirm & send to kitchen/i }).click();
    await expect(waiterPage.getByText(/POS order .* sent to kitchen/i)).toBeVisible({ timeout: 10_000 });

    // 4. M2F-UI-CANCEL: Waiter cancels queued 2 x Masala Dosa (₹340 adjustment) leaving ₹84.00 Filter Coffee
    await waiterPage.getByRole('button', { name: 'Live floor' }).click();
    await waiterPage.getByRole('button', { name: /T1/i }).first().click();
    await waiterPage.getByRole('button', { name: 'Cancel item' }).first().click();
    await waiterPage.getByPlaceholder('Reason for queued cancellation').fill('Guest changed mind on dosa');
    await waiterPage.getByRole('button', { name: 'Confirm cancel line' }).click();
    await expect(waiterPage.getByText(/Cancelled entire line.*340\.00/i)).toBeVisible({ timeout: 10_000 });
    await waiterPage.screenshot({ path: `${SHOT_DIR}/m2f-waiter-queued-cancel-desktop.png` });

    await kitchenPage.setViewportSize({ width: 320, height: 800 });
    // 5. V01: Kitchen blocks Filter Coffee, verifies Start preparing is disabled in DOM, then unblocks & starts
    await kitchenPage.getByRole('tab', { name: /^Beverages\b/ }).click();
    await kitchenPage.getByRole('button', { name: 'Report issue' }).first().click();
    await kitchenPage.getByPlaceholder(/Ingredient out of stock/i).fill('Filter decoction brewing');
    await kitchenPage.getByRole('button', { name: 'Confirm block' }).click();
    await expect(kitchenPage.getByText('QUEUED · BLOCKED')).toBeVisible({ timeout: 10_000 });
    await expect(kitchenPage.getByRole('button', { name: 'Start preparing' }).first()).toBeDisabled();
    const blockedStart = kitchenPage.getByRole('button', { name: 'Start preparing' }).first();
    expect(await blockedStart.evaluate((element) => (element as HTMLButtonElement).disabled)).toBe(true);
    const blockedBox = await blockedStart.boundingBox();
    expect(blockedBox).not.toBeNull();
    if (blockedBox) await kitchenPage.mouse.click(blockedBox.x + blockedBox.width / 2, blockedBox.y + blockedBox.height / 2);
    await blockedStart.evaluate((element) => (element as HTMLElement).focus());
    expect(await blockedStart.evaluate((element) => document.activeElement === element)).toBe(false);
    await expect(kitchenPage.getByText('QUEUED · BLOCKED')).toBeVisible();
    await kitchenPage.screenshot({ path: `${SHOT_DIR}/m2f-kitchen-blocked-desktop.png` });

    await kitchenPage.getByRole('button', { name: 'Unblock task' }).click();
    await expect(kitchenPage.getByRole('button', { name: 'Start preparing' }).first()).toBeEnabled({ timeout: 10_000 });
    await kitchenPage.getByRole('button', { name: 'Start preparing' }).first().click();
    await kitchenPage.getByRole('button', { name: 'Mark ready' }).first().click();
    await kitchenPage.setViewportSize({ width: 1440, height: 900 });

    // Waiter serves Filter Coffee
    await waiterPage.getByRole('button', { name: /Serving/i }).first().click();
    await waiterPage.getByRole('button', { name: 'Mark served' }).first().click();

    // 6. Manager opens Cashier view (/ops/cashier), sees ₹84.00 payable, tests UNCERTAIN -> FAILED -> CONFIRMED -> Reverse -> Re-settle Cash
    await managerPage.goto(`${BASE}/ops/cashier`);
    await expect(managerPage.getByRole('button', { name: 'Select Table T1 bill' })).toBeVisible({ timeout: 15_000 });
    await managerPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
    await expect(managerPage.getByText('₹84.00').first()).toBeVisible({ timeout: 10_000 });

    await managerPage.setViewportSize({ width: 390, height: 844 });
    await managerPage.getByRole('button', { name: 'Begin checkout' }).click();
    await expect(managerPage.getByText(/Checkout started/i)).toBeVisible({ timeout: 10_000 });

    await managerPage.getByRole('button', { name: 'Finalize bill' }).click();
    await expect(managerPage.getByText(/Bill finalized/i)).toBeVisible({ timeout: 10_000 });
    await managerPage.screenshot({ path: `${SHOT_DIR}/finalized-unpaid-390.png`, fullPage: true });
    await managerPage.getByRole('button', { name: 'Reopen finalized bill' }).click();
    await managerPage.getByPlaceholder('e.g. Guest requested additional dishes or line adjustment').fill('Guest requested a review');
    await managerPage.getByRole('button', { name: 'Confirm reopen' }).click();
    await expect(managerPage.getByRole('button', { name: 'Begin checkout' })).toBeVisible();
    await managerPage.screenshot({ path: `${SHOT_DIR}/reopened-superseded-390.png`, fullPage: true });
    await managerPage.getByRole('button', { name: 'Begin checkout' }).click();
    await managerPage.getByRole('button', { name: 'Finalize bill' }).click();
    await expect(managerPage.getByText(/Bill finalized/i)).toBeVisible();
    const revisionCounts = execFileSync('docker', ['exec','dineflow-postgres-test','psql','-U','dineflow_test','-d',VERIFY_DB,'-t','-A','-c',
      "SELECT count(*) FILTER (WHERE r.status='SUPERSEDED') || '|' || count(*) FILTER (WHERE r.status='CURRENT') FROM bill_revisions r JOIN bills b ON b.id=r.bill_id JOIN dining_sessions s ON s.id=b.session_id JOIN restaurant_tables t ON t.id=s.table_id WHERE t.table_number='T1'"], { encoding:'utf8' }).trim();
    expect(revisionCounts).toBe('1|1');
    await managerPage.setViewportSize({ width: 1440, height: 900 });

    await managerPage.getByRole('button', { name: 'External UPI', exact: true }).click();
    await managerPage.getByRole('button', { name: 'Uncertain', exact: true }).click();
    await managerPage.getByRole('button', { name: /Record verified external payment/i }).click();
    await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
    await expect(managerPage.getByText(/Payment outcome uncertain/i)).toBeVisible({ timeout: 10_000 });
    await managerPage.screenshot({ path: `${SHOT_DIR}/payment-uncertain.png`, fullPage: true });

    await managerPage.getByRole('button', { name: 'Mark payment failed' }).click();
    await expect(managerPage.getByText(/marked failed/i)).toBeVisible({ timeout: 10_000 });
    await managerPage.screenshot({ path: `${SHOT_DIR}/uncertainty-failed.png`, fullPage: true });

    await managerPage.getByRole('button', { name: 'External UPI', exact: true }).click();
    await managerPage.getByRole('button', { name: 'Uncertain', exact: true }).click();
    await managerPage.getByRole('button', { name: /Record verified external payment/i }).click();
    await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
    await expect(managerPage.getByText(/Payment outcome uncertain/i)).toBeVisible();
    await managerPage.getByRole('button', { name: 'Confirm payment succeeded' }).click();
    await expect(managerPage.getByText(/Uncertain payment confirmed/i)).toBeVisible();
    await managerPage.screenshot({ path: `${SHOT_DIR}/uncertainty-confirmed.png`, fullPage: true });
    await managerPage.getByRole('tab', { name: /Transactions/i }).click();
    await managerPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
    await managerPage.getByRole('button', { name: 'Correct payment method' }).click();
    await managerPage.getByRole('button', { name: 'External Card', exact: true }).click();
    await managerPage.getByPlaceholder('Reason for payment method correction').fill('Recorded on card terminal');
    await managerPage.getByRole('button', { name: 'Save method correction' }).click();
    await expect(managerPage.getByText(/method.*corrected/i)).toBeVisible();
    await managerPage.screenshot({ path: `${SHOT_DIR}/method-corrected.png`, fullPage: true });

    await managerPage.getByRole('tab', { name: /Transactions/i }).click();
    await managerPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
    await managerPage.getByRole('button', { name: 'Reverse settlement' }).click();
    await managerPage.getByPlaceholder('Reason for reversing settlement').fill('Switch to cash payment');
    await managerPage.getByRole('button', { name: 'Confirm settlement reversal' }).click();
    await expect(managerPage.getByText(/Settlement reversed/i)).toBeVisible({ timeout: 10_000 });
    await managerPage.screenshot({ path: `${SHOT_DIR}/reversed-receipt.png`, fullPage: true });

    // M2F-A01: Verify Reopen finalized bill is NOT available on PAYMENT_REVERSED, then re-settle Cash
    await managerPage.getByRole('tab', { name: /Checkout queue/i }).click();
    await managerPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
    await expect(managerPage.getByRole('button', { name: 'Reopen finalized bill' })).toHaveCount(0);

    await managerPage.getByRole('button', { name: 'Cash', exact: true }).click();
    await managerPage.getByPlaceholder(/84\.00/).fill('100');
    await managerPage.getByRole('button', { name: 'Review cash settlement' }).click();
    await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
    await expect(managerPage.getByText(/Receipt .* issued/i)).toBeVisible({ timeout: 10_000 });
    await managerPage.screenshot({ path: `${SHOT_DIR}/m2f-cashier-recovery-desktop.png` });

    await managerPage.setViewportSize({ width: 390, height: 844 });
    await managerPage.screenshot({ path: `${SHOT_DIR}/m2f-cashier-recovery-390.png` });

    // 7. V02/V03: Waiter closes T1 -> verifies immediate CLEANING state & counts -> Marks clean -> verifies immediate AVAILABLE
    await waiterPage.getByRole('button', { name: 'Live floor' }).click();
    await waiterPage.getByRole('button', { name: /T1/i }).first().click();
    await waiterPage.getByRole('button', { name: 'Refresh' }).click();
    await expect(waiterPage.getByText('CLOSING', { exact: true }).first()).toBeVisible();
    await waiterPage.getByLabel('Confirm guests have departed the table').check();
    await waiterPage.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
    await expect(waiterPage.getByText(/Table T1 session closed/i)).toBeVisible({ timeout: 10_000 });
    await expect(waiterPage.getByRole('button', { name: /T1 CLEANING/i })).toBeVisible({ timeout: 5_000 });
    await waiterPage.screenshot({ path: `${SHOT_DIR}/m2f-waiter-cleaning-desktop.png` });

    await waiterPage.getByRole('button', { name: /Mark table clean/i }).click();
    await expect(waiterPage.getByText(/Table T1 marked clean and is now AVAILABLE/i)).toBeVisible({ timeout: 10_000 });
    await expect(waiterPage.getByRole('button', { name: /T1 AVAILABLE/i })).toBeVisible({ timeout: 5_000 });

    await waiterPage.setViewportSize({ width: 390, height: 844 });
    await waiterPage.screenshot({ path: `${SHOT_DIR}/m2f-waiter-turnover-390.png` });

    // 8. M2F-UI-CANCEL (Manager post-start cancellation on T2): Waiter opens T2 + orders Plain Dosa -> Kitchen starts -> Manager cancels PREPARING -> NO_CHARGE close
    await waiterPage.setViewportSize({ width: 1440, height: 900 });
    await waiterPage.getByRole('button', { name: /T2/i }).first().click();
    await waiterPage.getByRole('button', { name: 'Activate table' }).click();
    await expect(waiterPage.getByText(/Table T2 activated/i)).toBeVisible({ timeout: 10_000 });

    await waiterPage.getByRole('button', { name: 'New POS order' }).click();
    await waiterPage.getByPlaceholder('Search Ramanam menu...').fill('Plain Dosa');
    await waiterPage.getByRole('button', { name: 'Add Plain Dosa to POS order' }).click();
    await waiterPage.getByRole('button', { name: /Confirm & send to kitchen/i }).click();
    await expect(waiterPage.getByText(/POS order .* sent to kitchen/i)).toBeVisible({ timeout: 10_000 });

    await kitchenPage.getByRole('tab', { name: /^Dosa\b/ }).click();
    await kitchenPage.getByRole('button', { name: 'Start preparing' }).first().click();
    await expect(kitchenPage.getByRole('button', { name: 'Mark ready' }).first()).toBeVisible({ timeout: 10_000 });

    // Waiter does NOT see Cancel item on PREPARING item
    await waiterPage.getByRole('button', { name: 'Live floor' }).click();
    await waiterPage.getByRole('button', { name: /T2/i }).first().click();
    await expect(waiterPage.getByRole('button', { name: 'Cancel item' })).toHaveCount(0);

    // Manager cancels PREPARING Plain Dosa in Billing & Checkout
    await managerPage.setViewportSize({ width: 1440, height: 900 });
    await managerPage.getByRole('button', { name: 'Select Table T2 bill' }).click();
    await managerPage.getByRole('button', { name: 'Cancel item' }).first().click();
    await managerPage.getByPlaceholder('Reason for post-start or queued cancellation').fill('Kitchen equipment issue');
    await managerPage.getByRole('button', { name: 'Confirm cancel line' }).click();
    await expect(managerPage.getByText(/Order line cancelled.*POST_PREP_WAIVER/i)).toBeVisible({ timeout: 10_000 });
    await managerPage.screenshot({ path: `${SHOT_DIR}/m2f-manager-post-prep-cancel-desktop.png` });

    // Waiter closes T2 as NO_CHARGE
    await waiterPage.getByLabel('Confirm guests have departed the table').check();
    await waiterPage.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
    await expect(waiterPage.getByText(/Table T2 session closed \(NO_CHARGE\)/i)).toBeVisible({ timeout: 10_000 });
    await waiterPage.screenshot({ path: `${SHOT_DIR}/no-charge-departure.png`, fullPage: true });

    await Promise.all([waiterCtx.close(), kitchenCtx.close(), managerCtx.close(), guestCtx.close()]);
  });
});
