import { expect, test } from '@playwright/test';

const ORIGIN = process.env.E2E_HTTPS_ORIGIN ?? 'https://127.0.0.1:8443';
const DEMO_PASS = process.env.DEMO_STAFF_PASSWORD ?? 'DineFlowDemo!2026';

test.describe('M1-FC Production HTTPS Same-Origin Cookie & Auth Lifecycle', () => {
  test('verifies Secure + HttpOnly cookies, refresh persistence, CSRF logout, cookie clearing, and unauthorized rejection over HTTPS', async ({
    page,
    context,
  }) => {
    // 1. Unauthenticated /api/v1/auth/me returns 401
    const unauthRes = await page.request.get(`${ORIGIN}/api/v1/auth/me`);
    expect(unauthRes.status()).toBe(401);

    // 2. Navigate to /ops/login over HTTPS and sign in
    await page.goto(`${ORIGIN}/ops/login`);
    await expect(page.getByText('Sign in to DineFlow')).toBeVisible();
    await page.getByLabel('Email').fill('waiter@ramanam.demo');
    await page.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/ops\/waiter/);
    await expect(page.getByText('Authorized')).toBeVisible({ timeout: 10000 });

    // 3. Verify Secure + HttpOnly attributes on df_staff_session and Secure on df_csrf
    const cookies = await context.cookies(ORIGIN);
    const sessionCookie = cookies.find((c) => c.name === 'df_staff_session');
    const csrfCookie = cookies.find((c) => c.name === 'df_csrf');
    expect(sessionCookie).toBeDefined();
    expect(sessionCookie?.secure).toBe(true);
    expect(sessionCookie?.httpOnly).toBe(true);
    expect(csrfCookie).toBeDefined();
    expect(csrfCookie?.secure).toBe(true);

    // Confirm df_staff_session is inaccessible to document.cookie
    const docCookie = await page.evaluate(() => document.cookie);
    expect(docCookie).not.toContain('df_staff_session');

    // 4. Authenticated page refresh preserves session
    await page.reload();
    await expect(page).toHaveURL(/\/ops\/waiter/);
    await expect(page.getByText('Service workspace')).toBeVisible();

    // 5. Logout with session-bound CSRF clears cookies and blocks protected revisit
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/ops\/login/);

    const postLogoutCookies = await context.cookies(ORIGIN);
    expect(postLogoutCookies.find((c) => c.name === 'df_staff_session')).toBeUndefined();

    await page.goto(`${ORIGIN}/ops/waiter`);
    await expect(page).toHaveURL(/\/ops\/login/);
  });
});
