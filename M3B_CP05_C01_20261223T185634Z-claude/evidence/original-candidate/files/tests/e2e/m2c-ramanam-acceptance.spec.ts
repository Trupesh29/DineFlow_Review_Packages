import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

/** G06: the first order of a phone comes after pressing Start Ordering; later ones do not ask again. */
async function startOrderingIfAsked(guest: Page) {
  const start = guest.getByRole('dialog').getByRole('button', { name: 'Start Ordering' });
  await expect(start.or(guest.getByRole('button', { name: /Submit order/ })).first()).toBeVisible({ timeout: 10_000 });
  if (await start.count()) await start.click();
}


const ORIGIN = process.env.E2E_ORIGIN ?? 'http://127.0.0.1:8080';
const DEMO_PASS = process.env.DEMO_STAFF_PASSWORD ?? 'DineFlowDemo!2026';
const SHOT_DIR = process.env.DINEFLOW_SCREENSHOT_DIR ?? 'docs/milestones/M2C/screenshots';
const VERIFY_DB = new URL(process.env.DATABASE_URL ?? 'postgresql://localhost/postgres').pathname.slice(1);
function persistedTotals() {
  expect(VERIFY_DB).toMatch(/^dineflow_verify_m2cr_[a-z0-9_]+$/);
  return JSON.parse(execFileSync('docker', ['exec', 'dineflow-postgres-test', 'psql', '-U', 'dineflow_test', '-d', VERIFY_DB, '-t', '-A', '-c', "SELECT json_build_object('accepted',(SELECT count(*)::int FROM orders WHERE decision_status='ACCEPTED'),'pending',(SELECT count(*)::int FROM orders WHERE decision_status='PENDING'),'tasks',(SELECT count(*)::int FROM kitchen_tasks WHERE status='QUEUED'),'items',(SELECT count(*)::int FROM bill_items),'bills',(SELECT count(*)::int FROM bills),'subtotal',(SELECT subtotal_minor::text FROM bills LIMIT 1),'total',(SELECT total_minor::text FROM bills LIMIT 1));"], { encoding: 'utf8' }).trim()) as Record<string, string | number>;
}

test.describe('M2C Ramanam — Authentic South Indian Acceptance Scenario', () => {
  test('Scenarios A–E: Ramanam QR ordering (₹420/₹441), verification, promotion, Staff POS (₹500/₹525), additional order, withdrawal, MRP check & browser isolation', async ({
    browser,
  }) => {
    test.setTimeout(240_000);
    const waiterCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const guestCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const guestCtxB = await browser.newContext({ viewport: { width: 390, height: 844 } });

    const waiterPage = await waiterCtx.newPage();
    const guestPage = await guestCtx.newPage();
    const guestPageB = await guestCtxB.newPage();

    // 1. Fetch T1 QR identifier as Ramanam owner & verify Ramanam identity
    await waiterPage.goto(`${ORIGIN}/ops/login`);
    await waiterPage.getByLabel('Email').fill('owner@ramanam.demo');
    await waiterPage.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await waiterPage.getByRole('button', { name: 'Sign in' }).click();
    await expect(waiterPage).toHaveURL(/\/ops\/owner/, { timeout: 10000 });
    await expect(waiterPage.getByText('Ramanam').first()).toBeVisible();

    const cfg = await waiterPage.evaluate(async () => {
      const r = await fetch('/api/v1/admin/config', { credentials: 'include' });
      return r.json() as Promise<{
        restaurant: { name: string; slug: string };
        tables: Array<{ id: string; tableNumber: string; qrIdentifier: string }>;
      }>;
    });
    expect(cfg.restaurant.name).toBe('Ramanam');
    expect(cfg.restaurant.slug).toBe('ramanam');
    const t1 = cfg.tables.find((t) => t.tableNumber === 'T1')!;
    await waiterPage.getByRole('button', { name: 'Sign out' }).click();

    // 2. Waiter logs in and opens Ramanam Table T1
    await waiterPage.getByLabel('Email').fill('waiter@ramanam.demo');
    await waiterPage.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await waiterPage.getByRole('button', { name: 'Sign in' }).click();
    await expect(waiterPage).toHaveURL(/\/ops\/waiter/, { timeout: 10000 });
    await waiterPage.getByRole('button', { name: /^T1\b/ }).click();
    await waiterPage.getByLabel('Number of guests').fill('2');
    await waiterPage.getByRole('button', { name: 'Activate table' }).click();
    await expect(waiterPage.getByText(/Table T1 activated/)).toBeVisible({ timeout: 10000 });

    // 3. Scenario A: Guest opens real Ramanam QR route (mobile & desktop screenshots)
    await guestPage.goto(`${ORIGIN}/guest/table/${t1.qrIdentifier}`);
    await expect(guestPage.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 10000 });
    await expect(guestPage.getByText('Authentic South Indian')).toBeVisible();
    await expect(guestPage.getByText('Masala Dosa').first()).toBeVisible();
    await guestPage.screenshot({ path: `${SHOT_DIR}/ramanam-guest-menu-390.png`, fullPage: false });

    await guestPage.setViewportSize({ width: 1440, height: 900 });
    await guestPage.screenshot({ path: `${SHOT_DIR}/ramanam-guest-menu-1440.png`, fullPage: false });
    await guestPage.setViewportSize({ width: 390, height: 844 });

    // Verify Bottled Water (MRP / PRICE_REQUIRED) is not orderable and capture MRP presentation
    await guestPage.getByPlaceholder(/Search/i).fill('Bottled Water');
    await expect(guestPage.getByText('Bottled Water').first()).toBeVisible();
    await expect(guestPage.getByRole('button', { name: 'Customize and add Bottled Water' })).toHaveCount(0);
    await guestPage.screenshot({ path: `${SHOT_DIR}/ramanam-mrp-unavailable-390.png`, fullPage: false });
    await guestPage.getByPlaceholder(/Search/i).fill('');

    // 4. Add 2 x Masala Dosa (₹170 each = ₹340)
    await guestPage.getByRole('button', { name: 'Customize and add Masala Dosa' }).click();
    await expect(guestPage.getByRole('dialog')).toBeVisible();
    await guestPage.getByRole('button', { name: 'Increase quantity' }).click();
    await guestPage.screenshot({ path: `${SHOT_DIR}/ramanam-masala-dosa-390.png`, fullPage: false });
    await guestPage.getByRole('button', { name: /Add to order · ₹340/ }).click();

    // 5. Add 1 x Fresh Lime Soda with Sweet modifier (₹80)
    await guestPage.getByRole('button', { name: 'Customize and add Fresh Lime Soda (Ginger/Sweet/Salty)' }).click();
    await expect(guestPage.getByRole('dialog')).toBeVisible();
    await guestPage.getByRole('dialog').getByRole('radio', { name: /Sweet/ }).check();
    await guestPage.screenshot({ path: `${SHOT_DIR}/ramanam-fresh-lime-soda-390.png`, fullPage: false });
    await guestPage.getByRole('button', { name: /Add to order · ₹80/ }).click();

    // 6. Open Cart and verify authoritative quotation: ₹420.00 subtotal, ₹10.50 CGST, ₹10.50 SGST, ₹441.00 total
    await guestPage.getByRole('button', { name: /View cart/ }).click();
    await expect(guestPage.getByText('₹420.00')).toBeVisible({ timeout: 10000 });
    await expect(guestPage.getByText('₹10.50').first()).toBeVisible();
    await expect(guestPage.getByText('₹441.00').first()).toBeVisible();
    await guestPage.screenshot({ path: `${SHOT_DIR}/ramanam-guest-cart-390.png`, fullPage: false });

    // 7. Submit order & verify DF-XXXX correlation reference
    await startOrderingIfAsked(guestPage);
    await guestPage.getByRole('button', { name: /Submit order · ₹441\.00/ }).click();
    await expect(guestPage.getByText('PENDING').first()).toBeVisible({ timeout: 10000 });
    await expect(guestPage.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 10000 });
    await guestPage.screenshot({ path: `${SHOT_DIR}/ramanam-guest-pending-390.png`, fullPage: true });

    // 8. Waiter sees Ramanam pending order in inbox & verifies + accepts
    await waiterPage.getByRole('button', { name: /Orders/ }).click();
    await expect(waiterPage.getByText(/Match the reference/)).toHaveCount(0);
    await expect(waiterPage.getByText(/2 × Masala Dosa/)).toBeVisible();
    await expect(waiterPage.getByText(/1 × Fresh Lime Soda/)).toBeVisible();
    await waiterPage.screenshot({ path: `${SHOT_DIR}/ramanam-waiter-inbox-1440.png`, fullPage: true });

    await waiterPage.getByRole('button', { name: 'Accept order' }).first().click();
    await expect(waiterPage.getByText(/accepted and queued for kitchen/i)).toBeVisible({ timeout: 10000 });

    // 9. Guest completes browser-bound promotion and sees ACCEPTED + QUEUED
    await expect(guestPage.getByText(/Verified table access active/i).first()).toBeVisible({ timeout: 15000 });
    await expect(guestPage.getByText('ACCEPTED').first()).toBeVisible({ timeout: 10000 });
    await expect(guestPage.getByText(/Order confirmed|Kitchen: QUEUED/i).first()).toBeVisible();
    await guestPage.screenshot({ path: `${SHOT_DIR}/ramanam-guest-orders-accepted-390.png`, fullPage: true });

    // 10. Scenario B: Staff POS - Add South Indian Filter Coffee (₹80) on desktop & mobile
    await waiterPage.getByRole('button', { name: /^POS\b/ }).click();
    await expect(waiterPage.getByPlaceholder('Search Ramanam menu...')).toBeVisible({ timeout: 10000 });
    await waiterPage.getByLabel('Search POS menu').fill('South Indian Filter Coffee');
    await waiterPage.getByRole('button', { name: 'Add South Indian Filter Coffee to POS order' }).click();
    await expect(waiterPage.getByRole('button', { name: /Confirm & send to kitchen/ })).toBeEnabled({ timeout: 10000 });
    await waiterPage.screenshot({ path: `${SHOT_DIR}/ramanam-waiter-pos-1440.png`, fullPage: true });

    await waiterPage.setViewportSize({ width: 390, height: 844 });
    for (const width of [320, 390]) {
      await waiterPage.setViewportSize({ width, height: 844 });
      const confirm = waiterPage.getByRole('button', { name: /Confirm & send to kitchen/ });
      await confirm.scrollIntoViewIfNeeded();
      expect(await waiterPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      expect(await confirm.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return r.top >= 0 && r.bottom <= window.innerHeight && (hit === el || el.contains(hit));
      })).toBe(true);
      await waiterPage.screenshot({ path: `${SHOT_DIR}/ramanam-waiter-pos-viewport-${width}.png`, fullPage: false });
    }
    await waiterPage.setViewportSize({ width: 1440, height: 900 });

    await waiterPage.getByRole('button', { name: /Confirm & send to kitchen/ }).click();
    await expect(waiterPage.getByText(/POS order .* confirmed and sent to kitchen/i)).toBeVisible({ timeout: 10000 });

    // Independently close the missing approved additional-order scenario on the same visit.
    await guestPage.getByRole('button', { name: /^Menu$/ }).click();
    await guestPage.getByRole('button', { name: 'Customize and add Thatte Idli' }).click();
    await guestPage.getByRole('button', { name: /Add to order · ₹210/ }).click();
    await guestPage.getByRole('button', { name: /View cart/ }).click();
    await startOrderingIfAsked(guestPage);
    await guestPage.getByRole('button', { name: /Submit order/ }).click();
    await expect(guestPage.getByText('PENDING').first()).toBeVisible({ timeout: 10000 });
    expect(persistedTotals()).toMatchObject({ accepted: 2, pending: 1, tasks: 3, items: 3, bills: 1, subtotal: '50000', total: '52500' });
    await waiterPage.getByRole('button', { name: /Orders/ }).click();
    await expect(waiterPage.getByText(/Thatte Idli/)).toBeVisible({ timeout: 10000 });
    await waiterPage.getByRole('button', { name: 'Accept order' }).first().click();
    await expect(waiterPage.getByText(/accepted and queued for kitchen/i)).toBeVisible({ timeout: 10000 });
    expect(persistedTotals()).toMatchObject({ accepted: 3, pending: 0, tasks: 4, items: 4, bills: 1, subtotal: '71000', total: '74550' });
    await guestPage.getByRole('button', { name: /^Orders/ }).click();
    await expect(guestPage.getByText(/Thatte Idli/)).toBeVisible();

    // 11. Session order summary on Live floor (₹710.00 accepted subtotal)
    await waiterPage.getByRole('button', { name: /^Live floor\b/ }).click();
    await waiterPage.getByRole('button', { name: /^T1\b/ }).click();
    await expect(waiterPage.getByText('₹710.00')).toBeVisible({ timeout: 10000 });
    await waiterPage.screenshot({ path: `${SHOT_DIR}/ramanam-session-summary-1440.png`, fullPage: true });

    // 12. Scenario C & D: Approved guest submits additional Plain Dosa (PENDING), then withdraws it (WITHDRAWN)
    await guestPage.getByRole('button', { name: /^Menu$/ }).click();
    await guestPage.getByRole('button', { name: 'Customize and add Plain Dosa' }).click();
    await guestPage.getByRole('button', { name: /Add to order · ₹130/ }).click();
    await guestPage.getByRole('button', { name: /View cart/ }).click();
    await startOrderingIfAsked(guestPage);
    await guestPage.getByRole('button', { name: /Submit order/ }).click();
    await expect(guestPage.getByText('PENDING').first()).toBeVisible({ timeout: 10000 });
    await guestPage.getByRole('button', { name: 'Withdraw order' }).click();
    await expect(guestPage.getByText('WITHDRAWN').first()).toBeVisible({ timeout: 10000 });

    // 13. Scenario E: Second browser context cannot access private orders
    await guestPageB.goto(`${ORIGIN}/guest/table/${t1.qrIdentifier}`);
    await expect(guestPageB.getByText(/Another browser is currently approved/i)).toBeVisible({ timeout: 10000 });
    const guestBOrdersStatus = await guestPageB.evaluate(async () => {
      const r = await fetch('/api/v1/guest/orders', { credentials: 'include' });
      return r.status;
    });
    expect(guestBOrdersStatus).toBe(401);

    // 14. Scenario F: Price conflict recovery (Plain Dosa price updated while in guest cart -> structured conflict preserves cart)
    await guestPage.getByRole('button', { name: /^Menu$/ }).click();
    await guestPage.getByRole('button', { name: 'Customize and add Plain Dosa' }).click();
    await guestPage.getByRole('button', { name: /Add to order · ₹130/ }).click();
    await guestPage.getByRole('button', { name: /View cart/ }).click();
    await expect(guestPage.getByText('₹130.00').first()).toBeVisible({ timeout: 10000 });

    const ownerCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const ownerPage = await ownerCtx.newPage();
    await ownerPage.goto(`${ORIGIN}/ops/login`);
    await ownerPage.getByLabel('Email').fill('owner@ramanam.demo');
    await ownerPage.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await ownerPage.getByRole('button', { name: 'Sign in' }).click();
    await expect(ownerPage).toHaveURL(/\/ops\/owner/, { timeout: 10000 });
    await ownerPage.evaluate(async () => {
      const meRes = await fetch('/api/v1/auth/me', { credentials: 'include' });
      const me = (await meRes.json()) as { csrfToken: string };
      const menuRes = await fetch('/api/v1/admin/menu', { credentials: 'include' });
      const menu = (await menuRes.json()) as { items: Array<{ id: string; name: string; version: number }> };
      const plainDosa = menu.items.find((i) => i.name === 'Plain Dosa')!;
      const editRes = await fetch(`/api/v1/admin/menu/items/${plainDosa.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json', 'x-csrf-token': me.csrfToken },
        body: JSON.stringify({ basePriceMinor: '14000', expectedVersion: plainDosa.version }),
      });
      if (!editRes.ok) throw new Error(`Plain Dosa price update failed: ${editRes.status}`);
    });
    await ownerCtx.close();

    await startOrderingIfAsked(guestPage);
    await guestPage.getByRole('button', { name: /Submit order/ }).click();
    await expect(guestPage.getByRole('button', { name: 'Review & accept updated prices' })).toBeVisible({ timeout: 10000 });
    await guestPage.screenshot({ path: `${SHOT_DIR}/ramanam-price-conflict-390.png`, fullPage: false });

    await waiterCtx.close();
    await guestCtx.close();
    await guestCtxB.close();
  });
});
