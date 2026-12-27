import { expect, test } from '@playwright/test';

const ORIGIN = process.env.E2E_ORIGIN ?? 'http://127.0.0.1:8080';
const DEMO_PASS = process.env.DEMO_STAFF_PASSWORD ?? 'DineFlowDemo!2026';
const SHOT_DIR = process.env.DINEFLOW_SCREENSHOT_DIR ?? 'docs/milestones/M2A/screenshots';

test.describe('M2A Owner Restaurant Domain Configuration', () => {
  test('owner configures area, table, menu dish, station assignment, and persists across reload', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Unauthorized waiter cannot access /ops/owner
    await page.goto(`${ORIGIN}/ops/login`);
    await page.getByLabel('Email').fill('waiter@ramanam.demo');
    await page.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/ops\/waiter/);
    await page.goto(`${ORIGIN}/ops/owner`);
    await expect(page).toHaveURL(/\/ops\/forbidden/);
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/ops\/login/);

    // 2. Owner signs in and opens Tables & QR
    await page.getByLabel('Email').fill('owner@ramanam.demo');
    await page.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/ops\/owner/);
    await expect(page.getByText('Dining areas & physical tables')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: `${SHOT_DIR}/m2a-owner-tables-1440.png`, fullPage: true });

    // Create test dining area and table
    const suffix = Date.now().toString().slice(-4);
    const areaName = `Patio-${suffix}`;
    const tableNum = `P${suffix}`;
    await page.getByLabel('New dining area').fill(areaName);
    await page.getByRole('button', { name: 'Add dining area' }).click();
    await expect(page.getByText(`Dining area "${areaName}" created.`)).toBeVisible();

    await page.getByLabel('New table', { exact: true }).fill(tableNum);
    await page.getByRole('button', { name: 'Add table' }).click();
    await expect(page.getByText(`Table ${tableNum} created.`)).toBeVisible();

    // 3. Switch to Menu catalog & add dish
    await page.getByRole('button', { name: 'Menu catalog' }).click();
    await expect(page.getByText('Item editor')).toBeVisible();
    await page.screenshot({ path: `${SHOT_DIR}/m2a-owner-menu-1440.png`, fullPage: true });

    const dishName = `Payasam-${suffix}`;
    await page.getByLabel('New dish', { exact: true }).fill(dishName);
    await page.getByRole('button', { name: 'Add dish' }).click();
    await expect(page.getByText(`Dish "${dishName}" added to catalog.`)).toBeVisible();

    // 4. Switch to Stations & Staff
    await page.getByRole('button', { name: 'Stations & Staff' }).click();
    await expect(page.getByText('Kitchen staff station assignments')).toBeVisible();
    await page.getByRole('button', { name: 'Save stations' }).first().click();
    await expect(page.getByText(/Updated station assignments/)).toBeVisible();
    await page.screenshot({ path: `${SHOT_DIR}/m2a-owner-stations-1440.png`, fullPage: true });

    // 5. Persistence after reload
    await page.reload();
    await expect(page.getByRole('heading', { name: areaName })).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(tableNum).first()).toBeVisible();

    // 6. Responsive mobile check (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${SHOT_DIR}/m2a-owner-tables-390.png`, fullPage: true });
  });

  test('owner menu category, dish, variant and modifier persist to guest and POS catalogs with scoped authorization', async ({ page, browser }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${ORIGIN}/ops/login`);
    await page.getByLabel('Email').fill('owner@ramanam.demo');
    await page.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/ops\/owner/);

    const suffix = Date.now().toString().slice(-6);
    const categoryName = `R03 Category ${suffix}`;
    const dishName = `R03 Dish ${suffix}`;
    const variantName = `Half ${suffix}`;
    const groupName = `Extras ${suffix}`;
    const optionName = `Cheese ${suffix}`;

    // Keep this guest propagation check isolated from later M2B/M2C browser fixtures.
    const areaName = `R03 Area ${suffix}`;
    const tableNumber = `R${suffix}`;
    await page.getByRole('button', { name: 'Tables & QR' }).click();
    await page.getByLabel('New dining area').fill(areaName);
    await page.getByRole('button', { name: 'Add dining area' }).click();
    await expect(page.getByText(`Dining area "${areaName}" created.`)).toBeVisible();
    await page.getByLabel('New table', { exact: true }).fill(tableNumber);
    await page.getByRole('button', { name: 'Add table' }).click();
    await expect(page.getByText(`Table ${tableNumber} created.`)).toBeVisible();
    const cfg = await page.evaluate(async () => {
      const response = await fetch('/api/v1/admin/config', { credentials: 'include' });
      return response.json() as Promise<{ tables: Array<{ tableNumber: string; qrIdentifier: string }> }>;
    });
    const guestQr = cfg.tables.find((table) => table.tableNumber === tableNumber)!.qrIdentifier;

    await page.getByRole('button', { name: 'Menu catalog' }).click();
    await expect(page.getByRole('button', { name: 'Add category' })).toBeDisabled();
    await page.getByLabel('New category', { exact: true }).fill(categoryName);
    await page.getByRole('button', { name: 'Add category' }).click();
    await expect(page.getByText(`Category "${categoryName}" created.`)).toBeVisible();

    await page.getByLabel('New dish', { exact: true }).fill(dishName);
    await page.getByLabel('New dish price in rupees').fill('250');
    await page.getByLabel('New dish category').selectOption({ label: categoryName });
    await page.getByRole('button', { name: 'Add dish' }).click();
    await expect(page.getByText(`Dish "${dishName}" added to catalog.`)).toBeVisible();
    await expect(page.getByRole('row', { name: new RegExp(dishName) })).toBeVisible();

    const variantRow = page.getByPlaceholder('Variant (e.g., Half)').locator('xpath=..');
    await expect(variantRow.getByRole('button', { name: 'Add' })).toBeDisabled();
    await page.getByPlaceholder('Variant (e.g., Half)').fill(variantName);
    await page.locator('input[placeholder="₹"]').fill('180');
    await variantRow.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByText(new RegExp(`${variantName}.*₹180`))).toBeVisible();

    const modifierRow = page.getByPlaceholder('Group (e.g., Add-ons)').locator('xpath=..');
    await expect(modifierRow.getByRole('button', { name: 'Add' })).toBeDisabled();
    await page.getByPlaceholder('Group (e.g., Add-ons)').fill(groupName);
    await page.getByPlaceholder('Option (e.g., Extra Cheese)').fill(optionName);
    await page.getByPlaceholder('+₹').fill('25');
    await modifierRow.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByText(new RegExp(`${groupName}: ${optionName}.*₹25`))).toBeVisible();

    await page.reload();
    await expect(page.getByText('Dining areas & physical tables')).toBeVisible();
    await page.getByRole('button', { name: 'Menu catalog' }).click();
    const configuredDishRow = page.getByRole('row', { name: new RegExp(`${dishName}.*${categoryName}`) });
    await expect(configuredDishRow).toBeVisible();
    await configuredDishRow.click();
    await expect(page.getByText(new RegExp(`${variantName}.*₹180`))).toBeVisible();
    await expect(page.getByText(new RegExp(`${groupName}: ${optionName}.*₹25`))).toBeVisible();

    const waiterPage = await browser.newPage();
    await waiterPage.goto(`${ORIGIN}/ops/login`);
    await waiterPage.getByLabel('Email').fill('waiter@ramanam.demo');
    await waiterPage.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await waiterPage.getByRole('button', { name: 'Sign in' }).click();
    await expect(waiterPage).toHaveURL(/\/ops\/waiter/);
    await waiterPage.getByRole('button', { name: new RegExp(`^${tableNumber}\\b`) }).click();
    await waiterPage.getByLabel('Number of guests').fill('1');
    await waiterPage.getByRole('button', { name: 'Activate table' }).click();
    await expect(waiterPage.getByText(new RegExp(`Table ${tableNumber} activated`))).toBeVisible();

    const guestPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await guestPage.goto(`${ORIGIN}/guest/table/${guestQr}`);
    const customize = guestPage.getByRole('button', { name: `Customize and add ${dishName}` });
    await expect(customize).toBeVisible({ timeout: 10000 });
    await customize.click();
    await expect(guestPage.getByText(variantName, { exact: true })).toBeVisible();
    await expect(guestPage.getByText(new RegExp(`${groupName}.*Optional`))).toBeVisible();
    await expect(guestPage.getByText(optionName, { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.getByLabel('Email').fill('waiter@ramanam.demo');
    await page.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/ops\/waiter/);
    const posCatalog = await page.evaluate(async () => {
      const response = await fetch('/api/v1/staff/menu', { credentials: 'include' });
      const body = await response.json() as {
        categories: { name: string }[];
        items: { name: string; variants: { name: string }[]; modifierGroups: { name: string }[] }[];
      };
      const status = response.status;
      return { status, body };
    });
    expect(posCatalog.status).toBe(200);
    expect(posCatalog.body.categories.some((category) => category.name === categoryName)).toBe(true);
    const posDish = posCatalog.body.items.find((item) => item.name === dishName);
    expect(posDish?.variants.some((variant) => variant.name === variantName)).toBe(true);
    expect(posDish?.modifierGroups.some((group) => group.name === groupName)).toBe(true);

    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.getByLabel('Email').fill('manager@ramanam.demo');
    await page.getByLabel('Password', { exact: true }).fill(DEMO_PASS);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/ops\/owner/);
    const adminResponse = await page.evaluate(async () => (await fetch('/api/v1/admin/menu', { credentials: 'include' })).status);
    expect(adminResponse).toBe(403);
    await expect(page.getByRole('tab', { name: /^Checkout queue/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Tables & QR/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Menu catalog/ })).toHaveCount(0);
    await guestPage.context().close();
    await waiterPage.context().close();
  });
});
