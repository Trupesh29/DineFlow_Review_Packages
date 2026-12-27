import { expect, test } from '@playwright/test';

const ORIGIN = process.env.E2E_ORIGIN ?? 'http://127.0.0.1:8080';
const DEMO_PASS = process.env.DEMO_STAFF_PASSWORD ?? 'DineFlowDemo!2026';
const SHOT_DIR = process.env.DINEFLOW_SCREENSHOT_DIR ?? 'docs/milestones/M2B/screenshots';

test.describe('M2B Dining Sessions, Waiter Floor & Guest QR Menu', () => {
  test('waiter opens table, session persists across reload, guest browses active menu via QR, and invalid QR is rejected', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Kitchen user cannot access /ops/waiter
    await page.goto(`${ORIGIN}/ops/login`);
    await page.getByLabel('Email').fill('kitchen@ramanam.demo');
    await page.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/ops\/kitchen/);
    await page.goto(`${ORIGIN}/ops/waiter`);
    await expect(page).toHaveURL(/\/ops\/forbidden/);
    await page.getByRole('button', { name: 'Sign out' }).click();

    // 2. Waiter signs in and sees live floor
    await page.getByLabel('Email').fill('waiter@ramanam.demo');
    await page.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/ops\/waiter/);
    await expect(page.getByText('Restaurant tables and active visits')).toBeVisible({ timeout: 10000 });

    // 3. Activate Table T1 with 4 guests
    await page.getByRole('button', { name: /T1/ }).click();
    await page.getByLabel('Number of guests').fill('4');
    await page.getByRole('button', { name: 'Activate table' }).click();
    await expect(page.getByText(/Table T1 activated/)).toBeVisible();
    await page.screenshot({ path: `${SHOT_DIR}/m2b-waiter-floor-1440.png`, fullPage: true });

    // 4. Reload persists OCCUPIED state
    await page.reload();
    await expect(page.getByText('4 guests').first()).toBeVisible({ timeout: 10000 });

    // Mobile waiter floor check (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${SHOT_DIR}/m2b-waiter-floor-390.png`, fullPage: true });

    // 5. Fetch real QR identifier for T1 from owner config API? No, owner logs in or we read from API as owner in context
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.getByLabel('Email').fill('owner@ramanam.demo');
    await page.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/ops\/owner/);
    const cfg = await page.evaluate(async () => {
      const r = await fetch('/api/v1/admin/config', { credentials: 'include' });
      return r.json() as Promise<{ tables: Array<{ tableNumber: string; qrIdentifier: string }> }>;
    });
    const t1Qr = cfg.tables.find((t) => t.tableNumber === 'T1')!.qrIdentifier;
    const t2Qr = cfg.tables.find((t) => t.tableNumber === 'T2')!.qrIdentifier;

    // 6. Guest opens active T1 QR on mobile viewport -> sees active table + real Ramanam menu + zero overflow
    await page.goto(`${ORIGIN}/guest/table/${t1Qr}`);
    await expect(page.getByText('Ramanam')).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/Your table is active/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Masala Dosa', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await page.screenshot({ path: `${SHOT_DIR}/m2b-guest-menu-active-390.png`, fullPage: true });

    // 7. Guest opens inactive T2 QR -> sees browse-only notice + loaded dishes
    await page.goto(`${ORIGIN}/guest/table/${t2Qr}`);
    await expect(page.getByText(/This table is not open for ordering yet/)).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('heading', { name: 'Masala Dosa', exact: true })).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: `${SHOT_DIR}/m2b-guest-menu-inactive-390.png`, fullPage: true });

    // 8. Owner rotates T2 QR -> old QR rejected, new QR loads; disabled T3 QR rejected; invalid QR rejected
    await page.goto(`${ORIGIN}/ops/owner`);
    const qrResults = await page.evaluate(async () => {
      const cfgRes = await fetch('/api/v1/admin/config', { credentials: 'include' });
      const cfgData = (await cfgRes.json()) as {
        tables: Array<{ id: string; tableNumber: string; version: number }>;
      };
      const t2 = cfgData.tables.find((t) => t.tableNumber === 'T2')!;
      const t3 = cfgData.tables.find((t) => t.tableNumber === 'T3')!;
      const meRes = await fetch('/api/v1/auth/me', { credentials: 'include' });
      const meData = (await meRes.json()) as { csrfToken: string };

      const rotRes = await fetch(`/api/v1/admin/tables/${t2.id}/rotate-qr`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json', 'x-csrf-token': meData.csrfToken },
        body: JSON.stringify({ expectedVersion: t2.version }),
      });
      const rotData = (await rotRes.json()) as { qrIdentifier: string };

      const disRes = await fetch(`/api/v1/admin/tables/${t3.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json', 'x-csrf-token': meData.csrfToken },
        body: JSON.stringify({ active: false, expectedVersion: t3.version }),
      });
      return { newT2Qr: rotData.qrIdentifier, t3Qr: (await disRes.json()).qrIdentifier as string };
    });

    await page.goto(`${ORIGIN}/guest/table/${t2Qr}`);
    await expect(page.getByText('Invalid or unavailable table QR')).toBeVisible({ timeout: 10000 });

    await page.goto(`${ORIGIN}/guest/table/${qrResults.newT2Qr}`);
    await expect(page.getByRole('heading', { name: 'Masala Dosa', exact: true })).toBeVisible({ timeout: 10000 });

    await page.goto(`${ORIGIN}/guest/table/${qrResults.t3Qr}`);
    await expect(page.getByText('Invalid or unavailable table QR')).toBeVisible({ timeout: 10000 });

    // 9. Invalid QR displays error state
    await page.goto(`${ORIGIN}/guest/table/invalid-qr-000`);
    await expect(page.getByText('Invalid or unavailable table QR')).toBeVisible({ timeout: 10000 });
  });
});
