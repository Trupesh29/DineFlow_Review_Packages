import { expect, test } from '@playwright/test';

const ORIGIN = process.env.E2E_ORIGIN ?? 'http://127.0.0.1:8080';
const SHOT_DIR = process.env.DINEFLOW_SCREENSHOT_DIR ?? 'docs/milestones/M1D/screenshots';
const VIEWPORTS = [
  { name: '320', width: 320, height: 568 },
  { name: '390', width: 390, height: 844 },
  { name: '768', width: 768, height: 1024 },
  { name: '1024', width: 1024, height: 768 },
  { name: '1440', width: 1440, height: 900 },
  { name: '1920', width: 1920, height: 1080 },
] as const;

test.describe('M1D Responsive Foundation & Login Usability', () => {
  test('verifies login form priority on mobile, zero horizontal overflow across all viewports, expired banner, and network failure state', async ({
    page,
  }) => {
    // 1. Verify ?reason=expired banner renders cleanly
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${ORIGIN}/ops/login?reason=expired`);
    await expect(page.getByText(/session has expired/i)).toBeVisible();

    // 2. Verify mobile login form appears above the fold before preview card
    const emailInput = page.getByLabel('Email');
    const signInBtn = page.getByRole('button', { name: 'Sign in' });
    await expect(emailInput).toBeVisible();
    await expect(signInBtn).toBeVisible();
    const emailBox = await emailInput.boundingBox();
    const btnBox = await signInBtn.boundingBox();
    expect(emailBox).not.toBeNull();
    expect(btnBox).not.toBeNull();
    expect(emailBox!.y + emailBox!.height).toBeLessThan(844);
    expect(btnBox!.y + btnBox!.height).toBeLessThan(844);

    // 3. Verify password visibility toggle works accessibly
    const pwdInput = page.getByLabel('Password', { exact: true });
    await expect(pwdInput).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: /show password/i }).click();
    await expect(pwdInput).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: /hide password/i }).click();
    await expect(pwdInput).toHaveAttribute('type', 'password');

    // 4. Verify all 6 viewports have no horizontal overflow and capture screenshots
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`${ORIGIN}/ops/login`);
      await expect(page.getByText('Sign in to DineFlow')).toBeVisible();

      const overflow = await page.evaluate(() => {
        return {
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        };
      });
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

      if (vp.width === 320 || vp.width === 390 || vp.width === 1440) {
        await page.screenshot({
          path: `${SHOT_DIR}/m1d-login-${vp.name}.png`,
          fullPage: false,
        });
      }
    }

    // 5. Verify network failure state when /api/v1/auth/login fails at network layer
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${ORIGIN}/ops/login`);
    await page.route('**/api/v1/auth/login', (route) => route.abort('failed'));
    await page.getByLabel('Email').fill('waiter@ramanam.demo');
    await page.getByLabel('Password', { exact: true }).fill('AnyPassword1!');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
  });
});
