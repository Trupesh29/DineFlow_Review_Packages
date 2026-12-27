import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';

/** G06: the first order of a phone comes after pressing Start Ordering; later ones do not ask again. */
async function startOrderingIfAsked(guest: Page) {
  const start = guest.getByRole('dialog').getByRole('button', { name: 'Start Ordering' });
  await expect(start.or(guest.getByRole('button', { name: /Submit order/ })).first()).toBeVisible({ timeout: 10_000 });
  if (await start.count()) await start.click();
}


const BASE = process.env.BASE_URL || 'http://127.0.0.1:8080';
const SHOT_DIR = process.env.M2E_SHOT_DIR || 'docs/evidence/verification-runs/M2E_RAMANAM/latest/screenshots';
const DEMO_PASS = process.env.DEMO_STAFF_PASSWORD || 'DineFlowDemo!2026';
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

test.describe('M2E Ramanam — Billing, Finalization, Manual Settlement & Immutable Receipts', () => {
  test.setTimeout(180_000);
  test('Scenarios A & B & Card: T1 ₹745.50 (CASH ₹800 -> ₹54.50 change), T2 ₹178.50 (UPI_EXTERNAL) isolation, T3 (CARD_EXTERNAL), and 7-viewport responsiveness', async ({
    browser,
  }) => {
    const t1Qr = lookupTableQr('T1');
    const t2Qr = lookupTableQr('T2');
    const t3Qr = lookupTableQr('T3');

    const waiterCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const kitchenCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const cashierCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const guest1Ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const guest2Ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const guest3Ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });

    const waiterPage = await waiterCtx.newPage();
    const kitchenPage = await kitchenCtx.newPage();
    const cashierPage = await cashierCtx.newPage();
    const guest1Page = await guest1Ctx.newPage();
    const guest2Page = await guest2Ctx.newPage();
    const guest3Page = await guest3Ctx.newPage();

    // 1. Login Waiter, Kitchen, Cashier
    for (const [page, email, expectedUrl] of [
      [waiterPage, 'waiter@ramanam.demo', /\/ops\/waiter/],
      [kitchenPage, 'kitchen@ramanam.demo', /\/ops\/kitchen/],
      [cashierPage, 'cashier@ramanam.demo', /\/ops\/cashier/],
    ] as const) {
      await page.goto(`${BASE}/ops/login`);
      await page.getByLabel('Email').fill(email);
      await page.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
      await page.getByRole('button', { name: 'Sign in' }).click();
      await expect(page).toHaveURL(expectedUrl, { timeout: 15000 });
    }

    // 2. Open T1, T2, and T3
    for (const tableNum of ['T1', 'T2', 'T3']) {
      await waiterPage.getByRole('button', { name: new RegExp(`^${tableNum}\\b`) }).click();
      await waiterPage.getByLabel('Number of guests').fill('2');
      await waiterPage.getByRole('button', { name: 'Activate table' }).click();
      await expect(waiterPage.getByText(`Table ${tableNum} activated`)).toBeVisible({ timeout: 10000 });
    }

    // 2b. M2E-F01 Empty-bill UI verification on newly opened T1
    await expect(cashierPage.getByRole('button', { name: 'Select Table T1 bill' })).toBeVisible({ timeout: 10000 });
    await cashierPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
    await expect(cashierPage.getByText(/Empty bill — at least one accepted dish is required/i)).toBeVisible({ timeout: 10000 });
    await expect(cashierPage.getByRole('button', { name: 'Begin checkout' })).toHaveCount(0);
    await expect(cashierPage.getByRole('button', { name: 'Finalize bill' })).toHaveCount(0);
    await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-empty-bill-state-1440.png`, fullPage: false });

    // 3. T1 Guest Order 1: 2 x Masala Dosa + 1 x Fresh Lime Soda (Sweet) = ₹420
    await guest1Page.goto(`${BASE}/guest/table/${t1Qr}`);
    await expect(guest1Page.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 10000 });
    await guest1Page.getByRole('button', { name: 'Customize and add Masala Dosa' }).click();
    await guest1Page.getByRole('button', { name: 'Increase quantity' }).click();
    await guest1Page.getByRole('button', { name: /Add to order · ₹340/ }).click();

    await guest1Page.getByRole('button', { name: 'Customize and add Fresh Lime Soda (Ginger/Sweet/Salty)' }).click();
    await guest1Page.getByRole('dialog').getByRole('radio', { name: /Sweet/ }).check();
    await guest1Page.getByRole('button', { name: /Add to order · ₹80/ }).click();

    await guest1Page.getByRole('button', { name: /View cart/ }).click();
    await startOrderingIfAsked(guest1Page);
    await guest1Page.getByRole('button', { name: /Submit order · ₹441\.00/ }).click();
    await expect(guest1Page.getByText('PENDING').first()).toBeVisible({ timeout: 10000 });
    await expect(guest1Page.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 10000 });

    // 4. T2 Guest Order 1: 1 x Masala Dosa = ₹170 (₹178.50 w/ tax)
    await guest2Page.goto(`${BASE}/guest/table/${t2Qr}`);
    await expect(guest2Page.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 10000 });
    await guest2Page.getByRole('button', { name: 'Customize and add Masala Dosa' }).click();
    await guest2Page.getByRole('button', { name: /Add to order · ₹170/ }).click();
    await guest2Page.getByRole('button', { name: /View cart/ }).click();
    await startOrderingIfAsked(guest2Page);
    await guest2Page.getByRole('button', { name: /Submit order · ₹178\.50/ }).click();
    await expect(guest2Page.getByText('PENDING').first()).toBeVisible({ timeout: 10000 });
    await expect(guest2Page.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 10000 });

    // 5. T3 Guest Order 1: 1 x Masala Dosa = ₹170 (for CARD_EXTERNAL verification)
    await guest3Page.goto(`${BASE}/guest/table/${t3Qr}`);
    await expect(guest3Page.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 10000 });
    await guest3Page.getByRole('button', { name: 'Customize and add Masala Dosa' }).click();
    await guest3Page.getByRole('button', { name: /Add to order · ₹170/ }).click();
    await guest3Page.getByRole('button', { name: /View cart/ }).click();
    await startOrderingIfAsked(guest3Page);
    await guest3Page.getByRole('button', { name: /Submit order · ₹178\.50/ }).click();
    await expect(guest3Page.getByText('PENDING').first()).toBeVisible({ timeout: 10000 });
    await expect(guest3Page.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 10000 });

    // 6. Waiter accepts all 3 initial QR orders -> all 3 guests promote
    await waiterPage.getByRole('button', { name: /^Orders/ }).first().click();
    await expect(waiterPage.getByRole('button', { name: 'Accept order' })).toHaveCount(3, { timeout: 10000 });
    for (let i = 0; i < 3; i++) {
      await waiterPage.getByRole('button', { name: 'Accept order' }).first().click();
      await expect(waiterPage.getByRole('button', { name: 'Accept order' })).toHaveCount(2 - i, { timeout: 10000 });
    }
    await expect(guest1Page.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15000 });
    await expect(guest2Page.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15000 });
    await expect(guest3Page.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15000 });

    // 7. Waiter places T1 POS Order 2 (South Indian Filter Coffee ₹80)
    await waiterPage.getByRole('button', { name: /^POS\b/ }).first().click();
    const tableSelect = waiterPage.locator('select').first();
    await expect(tableSelect).toBeVisible({ timeout: 10000 });
    const t1OptionValue = await tableSelect.locator('option', { hasText: 'Table T1' }).getAttribute('value');
    await tableSelect.selectOption(t1OptionValue!);
    await waiterPage.getByLabel('Search POS menu').fill('South Indian Filter Coffee');
    await waiterPage.getByRole('button', { name: 'Add South Indian Filter Coffee to POS order' }).click();
    await expect(waiterPage.getByRole('button', { name: /Confirm & send to kitchen/ })).toBeEnabled({ timeout: 10000 });
    await waiterPage.getByRole('button', { name: /Confirm & send to kitchen/ }).click();
    await expect(waiterPage.getByText(/POS order .* confirmed and sent to kitchen/i)).toBeVisible({ timeout: 10000 });

    // 8. T1 Approved guest places Order 3 (1 x Thatte Idli ₹210) -> Waiter accepts
    await guest1Page.getByRole('button', { name: /^Menu$/ }).click();
    await guest1Page.getByRole('button', { name: 'Customize and add Thatte Idli' }).click();
    await guest1Page.getByRole('button', { name: /Add to order · ₹210/ }).click();
    await guest1Page.getByRole('button', { name: /View cart/ }).click();
    await startOrderingIfAsked(guest1Page);
    await guest1Page.getByRole('button', { name: /Submit order/ }).click();
    await expect(guest1Page.getByText('PENDING').first()).toBeVisible({ timeout: 10000 });

    await waiterPage.getByRole('button', { name: /^Orders/ }).first().click();
    await waiterPage.getByRole('button', { name: 'Accept order' }).first().click();
    await expect(waiterPage.getByText(/accepted and queued for kitchen/i)).toBeVisible({ timeout: 10000 });

    // 9. Cashier sees queue with T1 (₹745.50) & T2 (₹178.50) before kitchen completion -> captures queue & blockers
    await expect(cashierPage.getByRole('button', { name: 'Select Table T1 bill' })).toBeVisible({ timeout: 10000 });
    await cashierPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
    await expect(cashierPage.getByText('₹745.50').first()).toBeVisible({ timeout: 10000 });
    await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-cashier-queue-1440.png`, fullPage: false });

    // 10. Guest T1 views running bill & requests bill -> Waiter cannot complete BILL generically
    await guest1Page.getByRole('button', { name: /^Bill$/ }).click();
    await expect(guest1Page.getByText('₹745.50')).toBeVisible({ timeout: 10000 });
    await guest1Page.screenshot({ path: `${SHOT_DIR}/m2e-guest-running-bill-390.png`, fullPage: false });

    await guest1Page.getByRole('button', { name: 'Request bill' }).click();
    await expect(guest1Page.getByText(/Bill preparation is underway/i).first()).toBeVisible({ timeout: 10000 });

    // Cashier begins checkout on T1 while tasks are still unserved -> sees blockers
    await expect(cashierPage.getByText('Bill requested').first()).toBeVisible({ timeout: 10000 });
    await cashierPage.getByRole('button', { name: 'Begin checkout' }).click();
    await expect(cashierPage.getByText('Cannot finalize yet')).toBeVisible({ timeout: 10000 });
    await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-cashier-blockers-1440.png`, fullPage: false });

    // 11. Kitchen prepares & marks ready all tasks across stations; Waiter serves all 6 tasks
    for (const stationPrefix of ['Beverages', 'Dosa', 'Idli & Steaming']) {
      await kitchenPage.getByRole('tab', { name: new RegExp(`^${stationPrefix}\\b`) }).click();
      await expect(kitchenPage.getByRole('button', { name: 'Start preparing' }).first()).toBeVisible({ timeout: 10000 });
      // Drain all QUEUED and PREPARING tasks in this station
      while ((await kitchenPage.getByRole('button', { name: 'Start preparing' }).count()) > 0) {
        const startBtns = kitchenPage.getByRole('button', { name: 'Start preparing' });
        const before = await startBtns.count();
        await startBtns.first().click();
        await expect(startBtns).toHaveCount(before - 1, { timeout: 10000 });
      }
      while ((await kitchenPage.getByRole('button', { name: 'Mark ready' }).count()) > 0) {
        const readyBtns = kitchenPage.getByRole('button', { name: 'Mark ready' });
        const before = await readyBtns.count();
        await readyBtns.first().click();
        await expect(readyBtns).toHaveCount(before - 1, { timeout: 10000 });
      }
    }

    await waiterPage.getByRole('button', { name: /^Serving/ }).first().click();
    const serveBtns = waiterPage.getByRole('button', { name: 'Mark served' });
    await expect(serveBtns).toHaveCount(6, { timeout: 10000 });
    for (let remaining = 5; remaining >= 0; remaining--) {
      await expect(serveBtns.first()).toBeEnabled({ timeout: 10000 });
      await serveBtns.first().click();
      await expect(serveBtns).toHaveCount(remaining, { timeout: 10000 });
    }

    // 12. Cashier reviews T1 bill -> Finalizes -> Guest receives FINALIZED update -> Cash ₹800 -> ₹54.50 change
    await cashierPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
    await expect(cashierPage.getByRole('button', { name: 'Finalize bill' })).toBeEnabled({ timeout: 10000 });
    await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-cashier-bill-review-1440.png`, fullPage: false });

    await cashierPage.getByRole('button', { name: 'Finalize bill' }).click();
    await expect(cashierPage.getByText('FINALIZED').first()).toBeVisible({ timeout: 10000 });
    await expect(cashierPage.getByRole('button', { name: 'Finalize bill' })).toHaveCount(0);
    await expect(cashierPage.getByRole('button', { name: 'Select Table T1 bill' })).not.toContainText(/blocker/i);
    await expect(cashierPage.getByText('Cannot finalize yet')).toHaveCount(0);
    await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-cashier-finalized-1440.png`, fullPage: false });

    // Multi-cashier Socket.IO convergence check
    const cashier2Ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const cashier2Page = await cashier2Ctx.newPage();
    await cashier2Page.goto(`${BASE}/ops/login`);
    await cashier2Page.getByLabel('Email').fill('cashier@ramanam.demo');
    await cashier2Page.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await cashier2Page.getByRole('button', { name: 'Sign in' }).click();
    await expect(cashier2Page).toHaveURL(/\/ops\/cashier/, { timeout: 15000 });
    await expect(cashier2Page.getByRole('button', { name: 'Select Table T1 bill' })).toContainText('FINALIZED', {
      timeout: 10000,
    });

    await expect(guest1Page.getByText(/Bill finalized and ready for payment/i)).toBeVisible({ timeout: 10000 });
    await guest1Page.screenshot({ path: `${SHOT_DIR}/m2e-guest-finalized-bill-390.png`, fullPage: false });

    // M2E-G01: Mobile 390px cash tender validation & interactive controls
    await cashierPage.setViewportSize({ width: 390, height: 844 });
    await cashierPage.getByLabel(/Cash tendered/i).fill('500');
    await expect(cashierPage.getByRole('button', { name: 'Review cash settlement' })).toBeDisabled();
    await cashierPage.getByLabel(/Cash tendered/i).fill('800');
    await expect(cashierPage.getByText('₹54.50')).toBeVisible({ timeout: 5000 });
    await expect(cashierPage.getByRole('button', { name: 'Review cash settlement' })).toBeEnabled();
    await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-cashier-cash-payment-390.png`, fullPage: false });
    await cashierPage.setViewportSize({ width: 1440, height: 900 });
    await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-cashier-cash-payment-1440.png`, fullPage: false });

    await cashierPage.getByRole('button', { name: 'Review cash settlement' }).click();
    await cashierPage.getByRole('button', { name: 'Confirm & issue receipt' }).click();
    await expect(cashierPage.getByText(/Payment recorded/i)).toBeVisible({ timeout: 10000 });
    await expect(cashierPage.getByRole('button', { name: 'Review cash settlement' })).toHaveCount(0);
    await expect(cashier2Page.getByText('Collected (1)')).toBeVisible({ timeout: 10000 });
    await cashier2Ctx.close();
    await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-cashier-settlement-success-1440.png`, fullPage: false });

    // Guest T1 sees SETTLED + Receipt with V05 consistent banner (no "Bill preparation is underway")
    await expect(guest1Page.getByText(/Payment recorded and receipt available/i)).toBeVisible({ timeout: 10000 });
    await expect(guest1Page.getByText(/Bill preparation is underway/i)).toHaveCount(0);
    await expect(guest1Page.getByText('Payment recorded', { exact: true })).toBeVisible({ timeout: 10000 });
    await guest1Page.screenshot({ path: `${SHOT_DIR}/m2e-guest-settled-bill-390.png`, fullPage: false });
    await expect(guest1Page.getByRole('button', { name: /Print \/ save receipt/i })).toBeVisible({ timeout: 10000 });
    await guest1Page.screenshot({ path: `${SHOT_DIR}/m2e-guest-receipt-390.png`, fullPage: false });

    // M2E-G02: Guest receipt print-media emulation + PDF output
    await guest1Page.emulateMedia({ media: 'print' });
    await guest1Page.screenshot({ path: `${SHOT_DIR}/m2e-guest-receipt-print-390.png`, fullPage: false });
    await guest1Page.pdf({ path: `${SHOT_DIR}/m2e-guest-receipt-sample.pdf`, format: 'A4', printBackground: true });
    await guest1Page.emulateMedia({ media: 'screen' });

    // T2 isolation check: T2 is still DRAFT in Cashier queue while T1 is SETTLED!
    await expect(cashierPage.getByRole('button', { name: 'Select Table T2 bill' })).toBeVisible({ timeout: 10000 });
    await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-two-table-isolation-1440.png`, fullPage: false });

    // Cashier switches to Transactions tab -> views T1 receipt + M2E-G02 print-media & PDF
    await cashierPage.getByRole('tab', { name: /^Transactions/ }).click();
    await cashierPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
    await expect(cashierPage.getByText('Immutable digital receipt')).toBeVisible({ timeout: 10000 });
    await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-cashier-receipt-1440.png`, fullPage: false });
    await cashierPage.emulateMedia({ media: 'print' });
    await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-staff-receipt-print-1440.png`, fullPage: false });
    await cashierPage.pdf({ path: `${SHOT_DIR}/m2e-staff-receipt-sample.pdf`, format: 'A4', printBackground: true });
    await cashierPage.emulateMedia({ media: 'screen' });

    // 13. Scenario B (M2E-G01): Settle T2 (₹178.50) via UPI_EXTERNAL completely at 390px mobile viewport
    await cashierPage.setViewportSize({ width: 390, height: 844 });
    await cashierPage.getByRole('button', { name: 'Back to queue' }).click();
    await cashierPage.getByRole('tab', { name: /^Checkout queue/ }).click();
    await cashierPage.getByRole('button', { name: 'Select Table T2 bill' }).click();
    await cashierPage.getByRole('button', { name: 'Begin checkout' }).click();
    await expect(cashierPage.getByRole('button', { name: 'Finalize bill' })).toBeEnabled({ timeout: 10000 });
    await cashierPage.getByRole('button', { name: 'Finalize bill' }).click();
    await expect(cashierPage.getByRole('button', { name: 'External UPI' })).toBeVisible({ timeout: 10000 });
    await cashierPage.getByRole('button', { name: 'External UPI' }).click();
    await cashierPage.getByLabel(/External reference/i).fill('UPI-RAMANAM-2026');
    await cashierPage.getByLabel(/I have verified full payment receipt/i).check();
    await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-cashier-upi-payment-390.png`, fullPage: false });
    await cashierPage.getByRole('button', { name: 'Record verified external payment' }).click();
    await cashierPage.getByRole('button', { name: 'Confirm & issue receipt' }).click();
    await expect(cashierPage.getByText('₹924.00')).toBeVisible({ timeout: 10000 });
    await cashierPage.setViewportSize({ width: 1440, height: 900 });

    // 14. T3 settled via CARD_EXTERNAL
    await cashierPage.getByRole('button', { name: 'Select Table T3 bill' }).click();
    await cashierPage.getByRole('button', { name: 'Begin checkout' }).click();
    await expect(cashierPage.getByRole('button', { name: 'Finalize bill' })).toBeEnabled({ timeout: 10000 });
    await cashierPage.getByRole('button', { name: 'Finalize bill' }).click();
    await cashierPage.getByRole('button', { name: 'External Card' }).click();
    await cashierPage.getByLabel(/External reference/i).fill('CARD-RRN-8821');
    await cashierPage.getByLabel(/I have verified full payment receipt/i).check();
    await cashierPage.screenshot({ path: `${SHOT_DIR}/m2e-cashier-card-payment-1440.png`, fullPage: false });
    await cashierPage.getByRole('button', { name: 'Record verified external payment' }).click();
    await cashierPage.getByRole('button', { name: 'Confirm & issue receipt' }).click();
    await expect(cashierPage.getByText(/Payment recorded/i)).toBeVisible({ timeout: 10000 });

    // Browser reload persistence check on Guest 1 & Cashier
    await guest1Page.reload();
    await guest1Page.getByRole('button', { name: /^Bill$/ }).click();
    await expect(guest1Page.getByText('Payment recorded', { exact: true })).toBeVisible({ timeout: 10000 });

    await cashierPage.reload();
    await expect(cashierPage.getByText('Collected (3)')).toBeVisible({ timeout: 10000 });

    // 15. Responsive 7-viewport overflow check (320, 390, 768, 779, 1024, 1440, 1920)
    for (const vp of [
      { width: 320, height: 640 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 779, height: 900 },
      { width: 1024, height: 768 },
      { width: 1440, height: 900 },
      { width: 1920, height: 1080 },
    ]) {
      for (const p of [guest1Page, cashierPage]) {
        await p.setViewportSize(vp);
        const noOverflow = await p.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        );
        expect(noOverflow).toBe(true);
      }
    }

    // 16. M2E-F02 Manager permitted landing verification
    const managerCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const managerPage = await managerCtx.newPage();
    await managerPage.goto(`${BASE}/ops/login`);
    await managerPage.getByLabel('Email').fill('manager@ramanam.demo');
    await managerPage.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await managerPage.getByRole('button', { name: 'Sign in' }).click();
    await expect(managerPage).toHaveURL(/\/ops\/owner/, { timeout: 15000 });
    await expect(managerPage.getByRole('tab', { name: /^Checkout queue/ })).toBeVisible({ timeout: 10000 });
    await expect(managerPage.getByRole('button', { name: /Tables & QR/ })).toHaveCount(0);
    await managerPage.screenshot({ path: `${SHOT_DIR}/m2e-manager-landing-1440.png`, fullPage: false });
    await managerCtx.close();

    await waiterCtx.close();
    await kitchenCtx.close();
    await cashierCtx.close();
    await guest1Ctx.close();
    await guest2Ctx.close();
    await guest3Ctx.close();
  });
});
