import { execFileSync } from 'node:child_process';
import { realpathSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';

/** G06: the first order of a phone comes after pressing Start Ordering; later ones do not ask again. */
async function startOrderingIfAsked(guest: Page) {
  const start = guest.getByRole('dialog').getByRole('button', { name: 'Start Ordering' });
  await expect(start.or(guest.getByRole('button', { name: /Submit order/ })).first()).toBeVisible({ timeout: 10_000 });
  if (await start.count()) await start.click();
}


export interface M2gConfig {
  baseUrl: string;
  verifyDb: string;
  demoPass: string;
  shotDir: string;
  reportDir: string;
  sourceSha: string;
}

export function writeM2gReport(reportDir: string, name: string, value: unknown): void {
  if (!/^[a-z-]+\.json$/.test(name)) throw new Error('Unsafe M2G report filename');
  const target = path.join(reportDir, name);
  const temporary = `${target}.${process.pid}.tmp`;
  writeFileSync(temporary, JSON.stringify(value, null, 2), { encoding: 'utf8', flag: 'wx' });
  renameSync(temporary, target);
}

export function getM2gConfig(): M2gConfig {
  const verifyDb = process.env.VERIFY_DB_NAME || '';
  if (!verifyDb) {
    throw new Error('VERIFY_DB_NAME env var is required for M2G E2E suites');
  }
  const reportRaw = process.env.M2G_REPORT_DIR;
  const shotRaw = process.env.M2G_SHOT_DIR;
  if (!reportRaw || !shotRaw) throw new Error('M2G_REPORT_DIR and M2G_SHOT_DIR are required');
  const reportDir = path.resolve(reportRaw);
  const shotDir = path.resolve(shotRaw);
  const allowedRoot = path.resolve('docs/evidence/verification-runs/M2G_RAMANAM');
  if (!/^\d{8}T\d{6}Z-[a-f0-9]{8}$/.test(path.basename(reportDir)) ||
      !reportDir.startsWith(`${allowedRoot}${path.sep}`) ||
      path.dirname(shotDir) !== reportDir || path.basename(shotDir) !== 'screenshots' ||
      realpathSync(reportDir) !== reportDir || realpathSync(shotDir) !== shotDir) {
    throw new Error('M2G report path must be the real run-owned evidence directory with its screenshots child');
  }
  return {
    baseUrl: process.env.BASE_URL || 'http://127.0.0.1:8080',
    verifyDb,
    demoPass: process.env.DEMO_STAFF_PASSWORD || 'DineFlowDemo!2026',
    shotDir,
    reportDir,
    sourceSha: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  };
}

export function queryTestDbRaw(verifyDb: string, sql: string): string {
  return execFileSync(
    'docker',
    [
      'exec',
      'dineflow-postgres-test',
      'psql',
      '-X',
      '-q',
      '-U',
      'dineflow_test',
      '-d',
      verifyDb,
      '-t',
      '-A',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      `BEGIN TRANSACTION READ ONLY; ${sql}; COMMIT;`,
    ],
    { encoding: 'utf8' },
  ).trim();
}

export function lookupTableQr(verifyDb: string, tableNumber: string): string {
  const qr = queryTestDbRaw(
    verifyDb,
    `SELECT qr_identifier FROM restaurant_tables WHERE table_number = '${tableNumber.replaceAll("'", "''")}' LIMIT 1`,
  );
  if (!qr) {
    throw new Error(`QR identifier not found for table ${tableNumber}`);
  }
  return qr;
}

export function attachDiagnosticsListeners(
  page: Page,
  label: string,
  sink: { pageErrors: string[]; consoleErrors: string[]; expectedConsoleErrors: string[]; http5xx: string[] },
): void {
  page.on('pageerror', (err) => {
    sink.pageErrors.push(`[${label}] pageerror: ${err.message}`);
  });
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const value = message.text();
    let pathname = '';
    try { pathname = new URL(message.location().url).pathname; } catch { /* no resource URL */ }
    const expected401 = /status of 401 \(Unauthorized\)/.test(value) &&
      /^\/api\/v1\/(auth\/me|guest\/(session|bill|orders|receipt|service-requests))$/.test(pathname);
    const expectedOfflineSocket = label === 'Master-G7' &&
      value.includes('/socket.io/') && value.includes('net::ERR_INTERNET_DISCONNECTED');
    const safeDetail = expected401 ? `expected 401 ${pathname}` : expectedOfflineSocket ? 'expected T7 offline WebSocket refusal' : `${pathname} ${value.slice(0, 300)}`;
    (expected401 || expectedOfflineSocket ? sink.expectedConsoleErrors : sink.consoleErrors).push(`[${label}] ${safeDetail}`);
  });
  page.on('response', (res) => {
    if (res.status() >= 500) {
      let pathname = '[invalid-url]';
      try { pathname = new URL(res.url()).pathname; } catch { /* keep safe fallback */ }
      const rawId = res.headers()['x-request-id'] ?? '';
      const requestId = /^[a-f0-9]{32}$/i.test(rawId) ? rawId : 'missing';
      sink.http5xx.push(`[${label}] HTTP ${res.status()} ${res.request().method()} ${pathname} requestId=${requestId}`);
    }
  });
}

export async function loginOpsActor(
  browser: Browser,
  cfg: M2gConfig,
  opts: {
    label: string;
    email: string;
    targetPath?: string;
    viewport?: { width: number; height: number };
    diagnostics: { pageErrors: string[]; consoleErrors: string[]; expectedConsoleErrors: string[]; http5xx: string[] };
  },
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    viewport: opts.viewport ?? { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  attachDiagnosticsListeners(page, opts.label, opts.diagnostics);

  await page.goto(`${cfg.baseUrl}/ops/login`);
  await expect(page.getByRole('heading', { name: 'Sign in to DineFlow' })).toBeVisible({ timeout: 15_000 });
  await page.getByLabel('Email').fill(opts.email);
  await page.getByRole('textbox', { name: 'Password' }).fill(cfg.demoPass);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).not.toHaveURL(/\/ops\/login$/, { timeout: 15_000 });

  if (opts.targetPath && !page.url().endsWith(opts.targetPath)) {
    await page.goto(`${cfg.baseUrl}${opts.targetPath}`);
  }
  await expect(page.getByText(/Authorized|Live connected|Sync fallback|Ramanam/i).first()).toBeVisible({
    timeout: 15_000,
  });
  return { context, page };
}

export async function openGuestContext(
  browser: Browser,
  cfg: M2gConfig,
  opts: {
    label: string;
    qrId: string;
    expectValidTable?: boolean;
    viewport?: { width: number; height: number };
    diagnostics: { pageErrors: string[]; consoleErrors: string[]; expectedConsoleErrors: string[]; http5xx: string[] };
  },
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    viewport: opts.viewport ?? { width: 390, height: 844 },
  });
  const page = await context.newPage();
  attachDiagnosticsListeners(page, opts.label, opts.diagnostics);
  await page.goto(`${cfg.baseUrl}/guest/table/${opts.qrId}`);
  if (opts.expectValidTable !== false) {
    await expect(page.getByRole('heading', { name: 'Ramanam' })).toBeVisible({ timeout: 15_000 });
  }
  return { context, page };
}

export async function extractAuthHeadersFromContext(context: BrowserContext, url: string, csrfCookieName: string) {
  const cookies = await context.cookies(url);
  const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join('; ');
  const csrfCookie = cookies.find((c) => c.name === csrfCookieName);
  return {
    cookieHeader,
    csrfToken: csrfCookie ? decodeURIComponent(csrfCookie.value) : '',
  };
}

export async function waiterActivateTable(
  waiterPage: Page,
  tableNumber: string,
  opts: { guestCount?: number } = {},
) {
  await waiterPage.getByRole('button', { name: 'Live floor' }).click();
  await waiterPage.getByRole('button', { name: new RegExp(`^${tableNumber}\\b`) }).first().click();
  if (opts.guestCount && opts.guestCount !== 2) {
    const partyInput = waiterPage.getByLabel(/Party size|Guest count/i);
    if ((await partyInput.count()) > 0) {
      await partyInput.fill(String(opts.guestCount));
    }
  }
  await waiterPage.getByRole('button', { name: 'Activate table' }).click();
  await expect(waiterPage.getByText(new RegExp(`Table ${tableNumber} activated`, 'i'))).toBeVisible({
    timeout: 12_000,
  });
}

export async function guestAddSimpleOrConfiguredDish(
  guestPage: Page,
  dishName: string,
  opts: { qty?: number; modifierOption?: string } = {},
) {
  const qty = opts.qty ?? 1;
  await guestPage.getByRole('button', { name: `Customize and add ${dishName}` }).click({ timeout: 15_000 });
  const dialog = guestPage.getByRole('dialog');
  await expect(dialog).toBeVisible({ timeout: 10_000 });
  if (opts.modifierOption) {
    const radio = dialog.getByRole('radio', { name: new RegExp(opts.modifierOption, 'i') });
    if ((await radio.count()) > 0) {
      await radio.first().check({ timeout: 10_000 });
    } else {
      await dialog.getByRole('checkbox', { name: new RegExp(opts.modifierOption, 'i') }).first().check({ timeout: 10_000 });
    }
  }
  for (let i = 1; i < qty; i++) {
    await dialog.getByRole('button', { name: 'Increase quantity' }).click({ timeout: 10_000 });
  }
  await dialog.getByRole('button', { name: /Add to order/i }).click({ timeout: 10_000 });
}

export async function guestSubmitCartOrder(guestPage: Page) {
  await guestPage.getByRole('button', { name: /View cart/i }).click();
  await startOrderingIfAsked(guestPage);
  await guestPage.getByRole('button', { name: /Submit order/i }).click();
  await expect(guestPage.getByRole('dialog', { name: 'Your order' })).toHaveCount(0, { timeout: 20_000 });
}

export async function guestRequestService(guestPage: Page, optionLabel: string) {
  await guestPage.getByRole('button', { name: /^Service$/ }).click();
  const row = guestPage
    .locator('div')
    .filter({ hasText: new RegExp(`^${optionLabel}`) })
    .filter({ has: guestPage.getByRole('button', { name: /^(Request|Request bill)$/ }) })
    .last();
  await expect(row).toBeVisible({ timeout: 10_000 });
  await row.getByRole('button', { name: /^(Request|Request bill)$/ }).click();
}

export async function waiterPlacePosOrder(
  waiterPage: Page,
  tableNumber: string,
  items: Array<{ name: string; qty?: number }>,
) {
  await waiterPage.getByRole('button', { name: /^POS\b/ }).first().click();
  const tableSelect = waiterPage.locator('select').first();
  await expect(tableSelect).toBeVisible({ timeout: 10_000 });
  const optionVal = await tableSelect.locator('option', { hasText: `Table ${tableNumber}` }).getAttribute('value');
  if (!optionVal) {
    throw new Error(`POS table selector missing active option for Table ${tableNumber}`);
  }
  await tableSelect.selectOption(optionVal);
  for (const item of items) {
    await waiterPage.getByPlaceholder('Search Ramanam menu...').fill(item.name);
    const addBtn = waiterPage.getByRole('button', { name: `Add ${item.name} to POS order` });
    await expect(addBtn).toBeVisible({ timeout: 10_000 });
    const count = item.qty ?? 1;
    for (let i = 0; i < count; i++) {
      await addBtn.click();
    }
  }
  await waiterPage.getByRole('button', { name: /Confirm & send to kitchen/i }).click();
  await expect(waiterPage.getByText(new RegExp(`POS order .* for Table ${tableNumber} confirmed`, 'i'))).toBeVisible({
    timeout: 12_000,
  });
}

export async function waiterConfirmNextQrOrderForTable(waiterPage: Page, tableNumber: string, expectedRef?: string) {
  await waiterPage.getByRole('button', { name: /^Orders\b/ }).first().click();
  const card = waiterPage
    .locator('section')
    .filter({ hasText: new RegExp(`Table ${tableNumber}(?!\\d)`) })
    .filter({ has: waiterPage.getByRole('button', { name: 'Accept order', exact: true }) })
    .last();
  await expect(card).toBeVisible({ timeout: 20_000 });
  if (expectedRef) {
    await expect(card.getByText(expectedRef)).toBeVisible({ timeout: 10_000 });
  }
  await card.getByRole('button', { name: 'Accept order', exact: true }).click();
  await expect(waiterPage.getByText(new RegExp(`Table ${tableNumber} accepted`, 'i'))).toBeVisible({
    timeout: 20_000,
  });
}

export async function kitchenCompleteStationTaskForTable(
  kitchenPage: Page,
  stationName: string,
  tableNumber: string,
  dishName: string,
) {
  await kitchenPage.getByRole('tab', { name: new RegExp(`^${stationName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`) }).click();
  const startCard = kitchenPage
    .locator('section')
    .filter({ hasText: new RegExp(`Table ${tableNumber}(?!\\d)`) })
    .filter({ hasText: dishName })
    .filter({ has: kitchenPage.getByRole('button', { name: 'Start preparing' }) })
    .last();
  await expect(startCard).toBeVisible({ timeout: 12_000 });
  await startCard.getByRole('button', { name: 'Start preparing' }).click();

  const readyCard = kitchenPage
    .locator('section')
    .filter({ hasText: new RegExp(`Table ${tableNumber}(?!\\d)`) })
    .filter({ hasText: dishName })
    .filter({ has: kitchenPage.getByRole('button', { name: 'Mark ready' }) })
    .last();
  await expect(readyCard).toBeVisible({ timeout: 12_000 });
  await readyCard.getByRole('button', { name: 'Mark ready' }).click();
}

export async function waiterServeReadyItemForTable(waiterPage: Page, tableNumber: string, dishName: string) {
  await waiterPage.getByRole('button', { name: /^Serving\b/ }).first().click();
  const card = waiterPage
    .locator('section')
    .filter({ hasText: new RegExp(`Table ${tableNumber}(?!\\d)`) })
    .filter({ hasText: dishName })
    .filter({ has: waiterPage.getByRole('button', { name: 'Mark served' }) })
    .last();
  await expect(card).toBeVisible({ timeout: 12_000 });
  await card.getByRole('button', { name: 'Mark served' }).click();
  await expect(waiterPage.getByText(/Dish marked as served/i)).toBeVisible({ timeout: 12_000 });
}

export async function cashierCheckoutFinalizeAndSettle(
  cashierPage: Page,
  tableNumber: string,
  opts: {
    method: 'CASH' | 'UPI_EXTERNAL' | 'CARD_EXTERNAL';
    cashTenderRupees?: string;
    externalRef?: string;
    expectClosing?: boolean;
    billFilterText?: RegExp | string;
  },
) {
  const billBtn = opts.billFilterText
    ? cashierPage.getByRole('button', { name: `Select Table ${tableNumber} bill` }).filter({ hasText: opts.billFilterText }).first()
    : cashierPage.getByRole('button', { name: `Select Table ${tableNumber} bill` }).first();
  await Promise.all([
    cashierPage
      .waitForResponse(
        (res) =>
          res.url().includes('/api/v1/billing/bills/') &&
          res.request().method() === 'GET' &&
          res.status() === 200,
        { timeout: 12_000 },
      )
      .catch(() => null),
    billBtn.click(),
  ]);
  await expect(cashierPage.getByRole('heading', { name: new RegExp(`Table ${tableNumber} — Bill review`) })).toBeVisible({
    timeout: 12_000,
  });
  if (opts.expectClosing) {
    await expect(cashierPage.getByText(/Visit CLOSING/i)).toBeVisible({ timeout: 12_000 });
  }

  const beginBtn = cashierPage.getByRole('button', { name: 'Begin checkout' });
  if (await beginBtn.isVisible().catch(() => false)) {
    await expect(beginBtn).toBeEnabled({ timeout: 12_000 });
    await beginBtn.click();
    await expect(cashierPage.getByText(/Checkout started/i)).toBeVisible({ timeout: 12_000 });
  }

  const finalizeBtn = cashierPage.getByRole('button', { name: 'Finalize bill' });
  await expect(finalizeBtn).toBeEnabled({ timeout: 12_000 });
  await finalizeBtn.click();
  await expect(finalizeBtn).toHaveCount(0, { timeout: 12_000 });
  await expect(cashierPage.getByRole('button', { name: 'Cash', exact: true })).toBeVisible({ timeout: 12_000 });

  if (opts.method === 'CASH') {
    await cashierPage.getByRole('button', { name: 'Cash', exact: true }).click();
    if (opts.cashTenderRupees) {
      await cashierPage.getByLabel(/Cash tendered/i).fill(opts.cashTenderRupees);
    } else {
      await cashierPage.getByRole('button', { name: /^Exact \(/i }).click();
    }
    await cashierPage.getByRole('button', { name: 'Review cash settlement' }).click();
  } else if (opts.method === 'UPI_EXTERNAL') {
    await cashierPage.getByRole('button', { name: 'External UPI', exact: true }).click();
    await cashierPage.getByRole('button', { name: 'Verified', exact: true }).click();
    if (opts.externalRef) {
      await cashierPage.getByPlaceholder('UPI transaction reference').fill(opts.externalRef);
    }
    await cashierPage.getByLabel(/I have verified full payment receipt/i).check();
    await cashierPage.getByRole('button', { name: /Record verified external payment/i }).click();
  } else {
    await cashierPage.getByRole('button', { name: 'External Card', exact: true }).click();
    await cashierPage.getByRole('button', { name: 'Verified', exact: true }).click();
    if (opts.externalRef) {
      await cashierPage.getByPlaceholder('Card terminal batch / RRN').fill(opts.externalRef);
    }
    await cashierPage.getByLabel(/I have verified full payment receipt/i).check();
    await cashierPage.getByRole('button', { name: /Record verified external payment/i }).click();
  }

  await cashierPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
  await expect(cashierPage.getByText(/Receipt .* issued/i)).toBeVisible({ timeout: 12_000 });
}

export async function waiterCloseSettledAndCleanTable(waiterPage: Page, tableNumber: string) {
  await Promise.all([
    waiterPage
      .waitForResponse(
        (res) => res.url().includes('/api/v1/staff/floor') && res.request().method() === 'GET' && res.status() === 200,
        { timeout: 10_000 },
      )
      .catch(() => null),
    waiterPage.getByRole('button', { name: 'Live floor' }).click(),
  ]);
  await waiterPage.getByRole('button', { name: new RegExp(`^${tableNumber}\\b`) }).first().click();
  await expect(waiterPage.getByRole('button', { name: 'New POS order' })).toHaveCount(0, { timeout: 10_000 });
  await waiterPage.getByLabel('Confirm guests have departed the table').check();
  await waiterPage.getByRole('button', { name: /Close session & move to CLEANING/i }).click();
  await expect(waiterPage.getByText(new RegExp(`Table ${tableNumber} session closed`, 'i'))).toBeVisible({
    timeout: 12_000,
  });
  await waiterPage.getByRole('button', { name: /Mark table clean/i }).click();
  await expect(waiterPage.getByText(new RegExp(`Table ${tableNumber} marked clean and is now AVAILABLE`, 'i'))).toBeVisible({
    timeout: 12_000,
  });
}
