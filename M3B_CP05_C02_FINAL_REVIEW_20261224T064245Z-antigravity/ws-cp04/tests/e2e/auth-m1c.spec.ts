import { expect, test } from '@playwright/test';

const ORIGIN = process.env.E2E_ORIGIN ?? 'http://127.0.0.1:8080';
const DEMO_PASS = process.env.DEMO_STAFF_PASSWORD ?? 'DineFlowDemo!2026';
const SHOT_DIR = process.env.DINEFLOW_SCREENSHOT_DIR ?? 'docs/milestones/M1C/screenshots';

test.describe('M1C Same-Origin Staff Auth, RBAC & Guest Isolation', () => {
  test('full staff login, refresh, RBAC forbidden, logout, identity switch, and guest isolation', async ({ page }) => {
    page.on('pageerror', (e) => console.log('[PAGEERROR]', e.message));
    page.on('request', (r) => {
      if (r.url().includes('/api/')) console.log('[REQ]', r.method(), r.url());
    });
    page.on('response', (r) => {
      if (r.url().includes('/api/')) console.log('[RES]', r.status(), r.url());
    });
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Direct protected route without auth -> redirects to /ops/login
    await page.goto(`${ORIGIN}/ops/waiter`);
    await expect(page).toHaveURL(/\/ops\/login/);
    await expect(page.getByText('Sign in to DineFlow')).toBeVisible();
    await page.screenshot({ path: `${SHOT_DIR}/m1c-login-desktop.png`, fullPage: true });

    // 2. Invalid credentials -> generic error
    await page.getByLabel('Email').fill('waiter@ramanam.demo');
    await page.getByLabel('Password', { exact: true }).fill('WrongPassword!9');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toHaveText('Invalid email or password.');

    // 3. Valid Waiter login -> /ops/waiter + reload persistence
    await page.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/ops\/waiter/);
    await expect(page.getByText('Service workspace')).toBeVisible();
    await expect(page.getByText('Authorized')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: `${SHOT_DIR}/m1c-waiter-desktop.png`, fullPage: true });

    await page.reload();
    await expect(page).toHaveURL(/\/ops\/waiter/);
    await expect(page.getByText('Service workspace')).toBeVisible();

    // 4. Unauthorized cross-role route -> /ops/forbidden
    await page.goto(`${ORIGIN}/ops/owner`);
    await expect(page).toHaveURL(/\/ops\/forbidden/);
    await expect(page.getByText('Access denied')).toBeVisible();

    // 5. Logout -> /ops/login, revisit /ops/waiter blocked
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/ops\/login/);
    await page.goto(`${ORIGIN}/ops/waiter`);
    await expect(page).toHaveURL(/\/ops\/login/);

    // 6. Identity switch -> Cashier login -> no stale Waiter data
    await page.getByLabel('Email').fill('cashier@ramanam.demo');
    await page.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/ops\/cashier/);
    await expect(page.getByText('Checkout command center')).toBeVisible();
    await expect(page.getByText('Authorized')).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('Meera Nair').first()).toBeVisible();
    await expect(page.getByText('Rahul Verma')).toHaveCount(0);
    await page.screenshot({ path: `${SHOT_DIR}/m1c-cashier-desktop.png`, fullPage: true });

    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/ops\/login/);

    // 7. Kitchen station login & mobile viewport check
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByLabel('Email').fill('kitchen@ramanam.demo');
    await page.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/ops\/kitchen/);
    await expect(page.getByText(/Beverages station|Dosa station/)).toBeVisible();
    await expect(page.getByText('Authorized')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: `${SHOT_DIR}/m1c-kitchen-desktop.png`, fullPage: true });
    await page.getByRole('button', { name: 'Sign out' }).click();

    // 8. Owner login
    await page.getByLabel('Email').fill('owner@ramanam.demo');
    await page.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/ops\/owner/);
    await expect(page.getByText('Restaurant overview')).toBeVisible();
    await expect(page.getByText('Authorized')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: `${SHOT_DIR}/m1c-owner-desktop.png`, fullPage: true });

    // Mobile login & waiter check (390x844)
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/ops\/login/);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${SHOT_DIR}/m1c-login-mobile.png`, fullPage: true });
    await page.getByLabel('Email').fill('waiter@ramanam.demo');
    await page.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/ops\/waiter/);
    await page.screenshot({ path: `${SHOT_DIR}/m1c-waiter-mobile.png`, fullPage: true });

    // 9. Guest route isolation
    await page.goto(`${ORIGIN}/guest/table/demo-table-05`);
    await expect(page.getByText('Guest Table Shell (demo-table-05)')).toBeVisible();
    await expect(page.getByText('Connected to API (DB: up)')).toBeVisible({ timeout: 10000 });
  });
});
