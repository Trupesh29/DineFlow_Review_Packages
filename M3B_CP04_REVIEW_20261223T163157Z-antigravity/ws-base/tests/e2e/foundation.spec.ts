import { expect, test } from '@playwright/test';

test('Guest and Operations production builds serve routes, refresh cleanly, and reach API readiness', async ({ page }) => {
  test.setTimeout(60_000);
  // 1. Public root (/) in Guest build
  await page.goto('http://127.0.0.1:5175/');
  await expect(page.getByText('Every table. Every order. One flow.')).toBeVisible();
  await expect(page.getByText('Connected to API (DB: up)')).toBeVisible({ timeout: 10000 });

  // 2. Direct navigation & refresh on /guest/table/:qrId
  await page.goto('http://127.0.0.1:5175/guest/table/demo-table-05');
  await expect(page.getByText('Guest Table Shell (demo-table-05)')).toBeVisible();
  await expect(page.getByText('Connected to API (DB: up)')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Guest Table Shell (demo-table-05)')).toBeVisible();

  // 3. Operations root (/ops/) redirects unauthenticated users to /ops/login & reload persists
  await page.goto('http://127.0.0.1:5174/ops/');
  await expect(page).toHaveURL(/\/ops\/login/);
  await expect(page.getByText('Sign in to DineFlow')).toBeVisible({ timeout: 10000 });

  await page.goto('http://127.0.0.1:5174/ops/login');
  await expect(page.getByText('Sign in to DineFlow')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Sign in to DineFlow')).toBeVisible();
});
