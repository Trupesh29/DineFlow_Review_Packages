/**
 * M3B CP05, CP03-F-01 on the real staff screens: an order from a phone nobody ever verified, left over from before Start
 * Ordering. Staff are led to reject it first and to POS only after the server has the outcome on record.
 * Every test needs its own fresh, disposable, seeded database.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { historicalOrder, type HistoricalOrder } from './historical-order';

const need = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for the M3B first-order suite`);
  return value;
};
const BASE = need('BASE_URL');
const CONTAINER = need('M3B_DB_CONTAINER');
const DB = need('VERIFY_DB_NAME');
const PASS = need('DEMO_STAFF_PASSWORD');
const REPORT = need('M3B_REPORT_DIR');
if (!/^dineflow-m3b-[a-z0-9-]+$/.test(CONTAINER) || !/^dineflow_verify_m3b_[a-z0-9_]+$/.test(DB)) {
  throw new Error('The M3B first-order suite only runs against its own disposable database');
}
const psql = (statement: string) =>
  execFileSync('docker', ['exec', CONTAINER, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', 'dineflow', '-d', DB, '-c', statement], { encoding: 'utf8' }).trim();
const sql = (query: string) => psql(`BEGIN TRANSACTION READ ONLY; ${query}; COMMIT;`);
/** Orders by status, kitchen tasks, bill lines and bill total of the only visit. */
const work = () =>
  sql(`SELECT (SELECT string_agg(source::text || ' ' || decision_status::text, ',' ORDER BY source::text DESC) FROM orders) || ' | ' || (SELECT count(*) FROM kitchen_tasks) || ' | ' || (SELECT count(*) FROM bill_items) || ' | ' || (SELECT total_minor FROM bills)`);

const problems: string[] = [];
let visit: string;
let qr: string;
let old: HistoricalOrder;

async function openVisit() {
  const res = await fetch(`${BASE}/api/v1/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ login: 'waiter@ramanam.demo', password: PASS }),
  });
  const cookies = res.headers.getSetCookie().map((c) => c.split(';')[0]!);
  const [id, code] = sql(`SELECT id || '|' || qr_identifier FROM restaurant_tables WHERE table_number = 'T5'`).split('|');
  qr = code!;
  const opened = await fetch(`${BASE}/api/v1/staff/sessions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: BASE, cookie: cookies.join('; '), 'x-csrf-token': decodeURIComponent(cookies.find((c) => c.startsWith('df_csrf='))!.slice(8)), 'idempotency-key': crypto.randomUUID() },
    body: JSON.stringify({ tableId: id, guestCount: 2, primaryWaiterId: sql(`SELECT id FROM users WHERE login = 'waiter@ramanam.demo'`) }),
  });
  expect(opened.status).toBe(201);
  return ((await opened.json()) as { id: string }).id;
}
async function newPage(browser: Browser, width: number) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  context.on('weberror', (e) => problems.push(e.error().message));
  context.on('response', (r) => r.status() >= 500 && problems.push(`${r.status()} ${r.url()}`));
  return context.newPage();
}
/** A second phone presses Start Ordering, which is what strands the older order. */
async function anotherPhoneStarts(browser: Browser) {
  const page = await newPage(browser, 390);
  await page.goto(`${BASE}/guest/table/${qr}`);
  await page.getByRole('button', { name: 'Start Ordering' }).first().click();
  await expect(page.getByText(/Verified table access active/).first()).toBeVisible();
  return page;
}
async function inbox(browser: Browser, role = 'waiter') {
  const page = await newPage(browser, 1280);
  await page.goto(`${BASE}/ops/login`);
  await page.getByLabel('Email').fill(`${role}@ramanam.demo`);
  await page.getByRole('textbox', { name: 'Password' }).fill(PASS);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).not.toHaveURL(/login/);
  if (role !== 'waiter') await page.goto(`${BASE}/ops/waiter`);
  await page.getByRole('button', { name: /^Orders/ }).first().click();
  await expect(page.getByText(old.displayNumber)).toBeVisible();
  return page;
}
const REJECT_FIRST = /was never verified, so it cannot be accepted\. Reject it first\. Do not enter it in POS until/;
const NOW_POS = /you can now enter it in POS/;
async function tryToAccept(staff: Page) {
  await expect(staff.getByText(/verify|DF-OLD1/i)).toHaveCount(0);
  await staff.getByRole('button', { name: 'Accept order' }).click();
  await expect(staff.getByText(REJECT_FIRST)).toBeVisible();
  await expect(staff.getByText(NOW_POS)).toHaveCount(0);
  expect(work()).toBe('QR PENDING | 0 | 0 | 0');
}
async function reject(staff: Page) {
  await staff.getByRole('button', { name: 'Reject order' }).click();
  await staff.getByLabel(/Rejection reason/).fill('Phone was never verified');
  await staff.getByRole('button', { name: 'Confirm reject' }).click();
}
async function enterInPos(staff: Page) {
  await staff.getByRole('button', { name: /^POS\b/ }).first().click();
  await staff.locator('select').first().selectOption(visit);
  await staff.getByLabel('Search POS menu').fill('Rasam');
  await staff.getByRole('button', { name: 'Add Rasam to POS order' }).click();
  await staff.getByRole('button', { name: 'Confirm & send to kitchen' }).click();
}

test.beforeEach(async ({ browser }) => {
  problems.length = 0;
  visit = await openVisit();
  old = historicalOrder(psql, visit);
  await anotherPhoneStarts(browser);
});
test.afterEach(() => expect(problems, 'page errors and server errors').toEqual([]));

for (const role of ['waiter', 'manager', 'owner']) {
  test(`@${role} rejects the stranded order, then enters it once in POS`, async ({ browser }) => {
    const staff = await inbox(browser, role);
    await tryToAccept(staff);
    await staff.screenshot({ path: path.join(REPORT, `${role}-guidance.png`), fullPage: true });
    await reject(staff);
    await expect(staff.getByText(NOW_POS)).toBeVisible();
    await expect(staff.getByText(REJECT_FIRST)).toHaveCount(0);
    expect(work()).toBe('QR REJECTED | 0 | 0 | 0');
    await staff.screenshot({ path: path.join(REPORT, `${role}-rejected.png`), fullPage: true });
    await enterInPos(staff);
    // One Rasam: 16000 + 2.5% + 2.5%. Only the POS order is prepared and charged.
    await expect.poll(work).toBe('QR REJECTED,POS ACCEPTED | 1 | 1 | 16800');
    expect(sql(`SELECT o.decision_reason || '|' || u.login FROM orders o JOIN users u ON u.id = o.decided_by_user_id WHERE o.id = '${old.orderId}'`)).toBe(`Phone was never verified|${role}@ramanam.demo`);
  });
}

test('@expired the order runs out while staff are reading: no late rejection, and POS only after that is on record', async ({ browser }) => {
  const staff = await inbox(browser);
  await tryToAccept(staff);
  await staff.getByRole('button', { name: 'Reject order' }).click();
  await staff.getByLabel(/Rejection reason/).fill('Phone was never verified');
  psql(`UPDATE orders SET expires_at = now() - interval '1 second' WHERE id = '${old.orderId}'`);
  // Pressed before the list refreshes, or already gone because it did: either way the server's outcome is shown.
  await staff.getByRole('button', { name: 'Confirm reject' }).click({ timeout: 3_000 }).catch(() => {});
  await expect(staff.getByText(new RegExp(`${old.displayNumber} for Table T5 has expired`))).toBeVisible();
  await expect(staff.getByText(NOW_POS)).toBeVisible();
  expect(work()).toBe('QR EXPIRED | 0 | 0 | 0');
  expect(sql(`SELECT count(*) FROM operational_events WHERE event_type = 'order.expired'`)).toBe('1');
});

test('@lost the answer to the rejection never arrives: nothing suggests POS until the server is asked again', async ({ browser }) => {
  const staff = await inbox(browser);
  await tryToAccept(staff);
  let cut = false;
  await staff.route(/\/staff\/orders/, async (route) => {
    if (route.request().method() === 'POST' && !cut) {
      cut = true;
      await route.fetch(); // it did arrive
      return route.abort();
    }
    return cut ? route.abort() : route.continue();
  });
  await reject(staff);
  await expect(staff.getByText('Failed to fetch').first()).toBeVisible();
  expect(work()).toBe('QR REJECTED | 0 | 0 | 0');
  await expect(staff.getByText(REJECT_FIRST)).toBeVisible();
  await expect(staff.getByText(NOW_POS)).toHaveCount(0);
  await staff.unroute(/\/staff\/orders/);
  await staff.getByRole('button', { name: 'Refresh' }).click();
  await expect(staff.getByText(NOW_POS)).toBeVisible();
});

test('@widths the guidance is readable at every staff width and works from the keyboard', async ({ browser }) => {
  const staff = await inbox(browser);
  await tryToAccept(staff);
  for (const width of [320, 390, 768, 1024, 1440]) {
    await staff.setViewportSize({ width, height: 900 });
    await expect(staff.getByText(REJECT_FIRST)).toBeVisible();
    expect(await staff.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${width}`).toBe(true);
    await staff.screenshot({ path: path.join(REPORT, `guidance-${width}.png`), fullPage: true });
  }
  await staff.getByRole('button', { name: 'Reject order' }).focus();
  await staff.keyboard.press('Enter');
  await staff.getByLabel(/Rejection reason/).focus();
  await staff.keyboard.type('Phone was never verified');
  await staff.keyboard.press('Tab');
  await staff.keyboard.press('Enter');
  await expect(staff.getByText(NOW_POS)).toBeVisible();
  await staff.getByRole('button', { name: 'Done' }).focus();
  await staff.keyboard.press('Enter');
  await expect(staff.getByText(NOW_POS)).toHaveCount(0);
});
