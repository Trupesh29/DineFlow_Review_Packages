/**
 * M3B CP04 on the real screens: M3-T03, staff decisions after release, release during checkout, widths and keyboard.
 * Every test needs its own fresh, disposable, seeded database.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';

const need = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for the M3B release suite`);
  return value;
};
const BASE = need('BASE_URL');
const CONTAINER = need('M3B_DB_CONTAINER');
const DB = need('VERIFY_DB_NAME');
const PASS = need('DEMO_STAFF_PASSWORD');
const REPORT = need('M3B_REPORT_DIR');
if (!/^dineflow-m3b-[a-z0-9-]+$/.test(CONTAINER) || !/^dineflow_verify_m3b_[a-z0-9_]+$/.test(DB)) {
  throw new Error('The M3B release suite only runs against its own disposable database');
}
const psql = (statement: string) =>
  execFileSync('docker', ['exec', CONTAINER, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', 'dineflow', '-d', DB, '-c', statement], { encoding: 'utf8' }).trim();
const sql = (query: string) => psql(`BEGIN TRANSACTION READ ONLY; ${query}; COMMIT;`);
const credentials = () => sql(`SELECT coalesce(string_agg(status::text, ',' ORDER BY created_at), '') FROM guest_credentials`);
const money = () =>
  sql(`SELECT md5(coalesce((SELECT string_agg(b::text, '|' ORDER BY id) FROM bills b), '') || coalesce((SELECT string_agg(i::text, '|' ORDER BY id) FROM bill_items i), '') || coalesce((SELECT string_agg(p::text, '|' ORDER BY id) FROM payments p), ''))`);
const total = () => sql(`SELECT total_minor FROM bills`);

type Actor = { cookie: string; csrf: string };
const problems: string[] = [];
let waiter: Actor;
let visit: string;
let qr: string;

async function login(role: string): Promise<Actor> {
  const res = await fetch(`${BASE}/api/v1/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ login: `${role}@ramanam.demo`, password: PASS }),
  });
  const cookies = res.headers.getSetCookie().map((c) => c.split(';')[0]!);
  return { cookie: cookies.join('; '), csrf: decodeURIComponent(cookies.find((c) => c.startsWith('df_csrf='))!.slice(8)) };
}
async function call(who: Actor, url: string, body: unknown) {
  const res = await fetch(`${BASE}/api/v1${url}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: BASE, cookie: who.cookie, 'x-csrf-token': who.csrf, 'idempotency-key': crypto.randomUUID() },
    body: JSON.stringify(body),
  });
  expect(res.ok, `${url} ${res.status}`).toBe(true);
  return (await res.json()) as { id: string };
}
const acceptAll = async () => {
  for (const row of sql(`SELECT id || '|' || version FROM orders WHERE decision_status = 'PENDING' ORDER BY submitted_at`).split('\n')) {
    const [id, version] = row.split('|');
    await call(waiter, `/staff/orders/${id}/accept`, { expectedVersion: Number(version) });
  }
};

test.beforeEach(async () => {
  problems.length = 0;
  waiter = await login('waiter');
  const [id, code] = sql(`SELECT id || '|' || qr_identifier FROM restaurant_tables WHERE table_number = 'T5'`).split('|');
  qr = code!;
  visit = (await call(waiter, '/staff/sessions', { tableId: id, guestCount: 2, primaryWaiterId: sql(`SELECT id FROM users WHERE login = 'waiter@ramanam.demo'`) })).id;
});
test.afterEach(() => expect(problems, 'page errors and server errors').toEqual([]));

async function newPage(browser: Browser, width: number) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  context.on('weberror', (e) => problems.push(e.error().message));
  context.on('response', (r) => r.status() >= 500 && problems.push(`${r.status()} ${r.url()}`));
  return context.newPage();
}
async function phone(browser: Browser) {
  const page = await newPage(browser, 390);
  await page.goto(`${BASE}/guest/table/${qr}`);
  await expect(page.getByRole('heading', { name: 'Ramanam' })).toBeVisible();
  return page;
}
const startOrdering = async (page: Page) => {
  await page.getByRole('button', { name: 'Start Ordering' }).first().click();
  await expect(page.getByText(/Verified table access active/).first()).toBeVisible();
};
async function addRasam(page: Page) {
  await page.getByRole('button', { name: /^Menu$/ }).click();
  await page.getByPlaceholder(/Search/).first().fill('Rasam');
  await page.getByRole('button', { name: 'Customize and add Rasam', exact: true }).click();
  await page.getByRole('button', { name: /Add to order/ }).click();
}
async function orderRasam(page: Page) {
  await addRasam(page);
  await page.getByRole('button', { name: /View cart/ }).click();
  await page.getByRole('button', { name: /Submit order · ₹168\.00/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}
async function floor(browser: Browser, width = 1280) {
  const page = await newPage(browser, width);
  await page.goto(`${BASE}/ops/login`);
  await page.getByLabel('Email').fill('waiter@ramanam.demo');
  await page.getByRole('textbox', { name: 'Password' }).fill(PASS);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('button', { name: /^T5\b/ }).click();
  await expect(page.getByRole('heading', { name: 'Table T5' })).toBeVisible();
  return page;
}
const releaseButton = (page: Page) => page.getByRole('button', { name: 'Release phone' });
async function release(page: Page) {
  await releaseButton(page).click();
  await page.getByLabel('Reason (staff only)').fill('Guest changed phone');
  await page.getByRole('button', { name: 'Confirm release' }).click();
  await expect(page.getByText(/Phone released from Table T5/)).toBeVisible();
}
const status = (page: Page, url: string) => page.evaluate(async (u) => (await fetch(`/api/v1${u}`, { credentials: 'include' })).status, url);

test('@swap M3-T03: the old phone is cut off at once; the new one takes over the visit, not the cart', async ({ browser }) => {
  const [old, next, staff] = [await phone(browser), await phone(browser), await floor(browser)];
  await startOrdering(old);
  await orderRasam(old);
  await expect(old.getByText('PENDING').first()).toBeVisible();
  await acceptAll();
  await orderRasam(old);
  await addRasam(old); // never sent
  await staff.getByRole('button', { name: 'Refresh' }).click();
  await expect(staff.getByText('Ordering phone active')).toBeVisible();

  const waitingNumber = sql(`SELECT display_number FROM orders WHERE decision_status = 'PENDING'`);
  await releaseButton(staff).click();
  await expect(staff.getByRole('listitem')).toHaveText([`${waitingNumber} · 1 × Rasam`]);
  await staff.getByRole('button', { name: 'Keep phone' }).click();
  expect(credentials()).toBe('APPROVED');
  const before = money();
  await release(staff);

  // No reload: the old page clears by itself.
  await expect(old.getByRole('button', { name: 'Start Ordering' }).first()).toBeVisible();
  await expect(old.getByRole('button', { name: /View cart|Review order/ })).toHaveCount(0);
  for (const url of ['/guest/session', '/guest/orders', '/guest/bill', '/guest/receipt', '/guest/service-requests']) expect(await status(old, url), url).toBe(401);
  expect(await old.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain('Rasam');

  await next.reload();
  await startOrdering(next);
  await expect(next.getByRole('button', { name: /View cart|Review order/ })).toHaveCount(0);
  await next.getByRole('button', { name: /^Orders/ }).click();
  await expect(next.getByText(waitingNumber)).toBeVisible();
  await expect(next.getByText('ACCEPTED').first()).toBeVisible();
  await next.getByRole('button', { name: /^Bill$/ }).click();
  await expect(next.getByText('₹168.00').first()).toBeVisible();
  expect([credentials(), money() === before]).toEqual(['REVOKED,APPROVED', true]);
});

test('@decide staff accept and reject waiting orders of a released phone from their own screen', async ({ browser }) => {
  const [guest, staff] = [await phone(browser), await floor(browser)];
  await startOrdering(guest);
  await orderRasam(guest);
  await orderRasam(guest);
  await staff.getByRole('button', { name: 'Refresh' }).click();
  await releaseButton(staff).click();
  await expect(staff.getByRole('listitem')).toHaveCount(2);
  await staff.getByRole('button', { name: 'Keep phone' }).click();
  await release(staff);
  expect([total(), sql(`SELECT count(*) FROM kitchen_tasks`)]).toEqual(['0', '0']);

  await staff.getByRole('button', { name: /^Review pending/ }).click();
  await expect(staff.getByRole('button', { name: 'Accept order' })).toHaveCount(2);
  await staff.getByRole('button', { name: 'Accept order' }).first().click();
  await expect(staff.getByText(/accepted and queued for kitchen/)).toBeVisible();
  await expect(staff.getByRole('button', { name: 'Accept order' })).toHaveCount(1);
  await staff.getByRole('button', { name: 'Reject order' }).click();
  await staff.getByLabel(/Rejection reason/).fill('Ordered by mistake');
  await staff.getByRole('button', { name: 'Confirm reject' }).click();
  await expect(staff.getByText(/rejected \(zero kitchen tasks/)).toBeVisible();
  // One Rasam: 16000 + 2.5% + 2.5%.
  expect([total(), sql(`SELECT count(*) FROM kitchen_tasks`), sql(`SELECT string_agg(decision_status::text, ',' ORDER BY decision_status::text) FROM orders`)]).toEqual(['16800', '1', 'ACCEPTED,REJECTED']);
  expect(credentials()).toBe('REVOKED');
});

test('@expired the floor names an expired phone, and releasing it frees the table', async ({ browser }) => {
  const [guest, next, staff] = [await phone(browser), await phone(browser), await floor(browser)];
  await expect(staff.getByText('Not yet verified')).toBeVisible();
  await startOrdering(guest);
  psql(`UPDATE guest_credentials SET expires_at = now() - interval '1 minute'`);
  await staff.getByRole('button', { name: 'Refresh' }).click();
  await expect(staff.getByText('Phone expired, waiting for release')).toBeVisible();
  await next.reload();
  await expect(next.getByText(/Another browser is currently approved/)).toBeVisible();
  await release(staff);
  await expect(staff.getByText('Not yet verified')).toBeVisible();
  await next.getByRole('button', { name: 'Check again' }).click();
  await startOrdering(next);
  expect(credentials()).toBe('REVOKED,APPROVED');
});

test('@stale a colleague was faster: the phone that signed in since is not touched', async ({ browser }) => {
  const [guest, next, staff] = [await phone(browser), await phone(browser), await floor(browser)];
  await startOrdering(guest);
  await staff.getByRole('button', { name: 'Refresh' }).click();
  await releaseButton(staff).click();
  await staff.getByLabel('Reason (staff only)').fill('Guest changed phone');
  const [id, version] = sql(`SELECT id || '|' || version FROM guest_credentials`).split('|');
  await call(waiter, `/staff/sessions/${visit}/revoke-guest`, { credentialId: id, reason: 'Colleague', expectedVersion: Number(version) });
  await next.reload();
  await startOrdering(next);
  await staff.getByRole('button', { name: 'Confirm release' }).click();
  await expect(staff.getByText('This phone no longer has access to Table T5.')).toBeVisible();
  expect(credentials()).toBe('REVOKED,APPROVED');
  expect(sql(`SELECT count(*) FROM audit_logs WHERE action = 'staff.guest.revoked'`)).toBe('1');
  expect(await status(next, '/guest/session')).toBe(200);
});

test('@checkout D-A: release during checkout warns, changes no money, and the bill is still settled', async ({ browser }) => {
  const [guest, next] = [await phone(browser), await phone(browser)];
  await startOrdering(guest);
  await orderRasam(guest);
  await acceptAll();
  psql(`UPDATE kitchen_tasks SET status = 'READY', ready_at = now(), served_at = now()`);
  const cashier = await login('cashier');
  await call(cashier, `/billing/sessions/${visit}/begin-checkout`, { expectedVersion: Number(sql(`SELECT version FROM dining_sessions WHERE id = '${visit}'`)) });
  const staff = await floor(browser);
  await releaseButton(staff).click();
  await expect(staff.getByText(/in checkout\. No phone can sign in again/)).toBeVisible();
  await staff.screenshot({ path: path.join(REPORT, 'checkout-warning.png') });
  await staff.getByRole('button', { name: 'Keep phone' }).click();
  const before = money();
  await release(staff);
  await expect(staff.getByText(/No phone can sign in again for this visit/)).toBeVisible();
  expect([money() === before, credentials()]).toEqual([true, 'REVOKED']);
  for (const page of [guest, next]) {
    await page.reload();
    await expect(page.getByText('Rasam').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start Ordering' })).toHaveCount(0);
    expect(await status(page, '/guest/bill')).toBe(401);
  }

  const till = await newPage(browser, 1280);
  await till.goto(`${BASE}/ops/login`);
  await till.getByLabel('Email').fill('cashier@ramanam.demo');
  await till.getByRole('textbox', { name: 'Password' }).fill(PASS);
  await till.getByRole('button', { name: 'Sign in' }).click();
  await till.getByRole('button', { name: 'Select Table T5 bill' }).first().click();
  await till.getByRole('button', { name: 'Finalize bill' }).click();
  await expect(till.getByText(/Bill finalized/i)).toBeVisible();
  await till.getByRole('button', { name: 'External UPI', exact: true }).click();
  await till.getByRole('button', { name: 'Verified', exact: true }).click();
  await till.getByLabel(/I have verified full payment receipt/i).check();
  await till.getByRole('button', { name: /Record verified external payment/i }).click();
  await till.getByRole('button', { name: /Confirm & issue receipt/i }).click();
  await expect.poll(() => sql(`SELECT status || ' ' || amount_minor FROM payments`)).toBe('EFFECTIVE 16800');
  expect(sql(`SELECT count(*) FROM receipts`)).toBe('1');
});

test('@keyboard the whole release works without a mouse, at every staff width', async ({ browser }) => {
  const [guest, staff] = [await phone(browser), await floor(browser)];
  await startOrdering(guest);
  await orderRasam(guest);
  await orderRasam(guest);
  await staff.getByRole('button', { name: 'Refresh' }).click();
  await expect(releaseButton(staff)).toBeVisible();
  const reason = staff.getByLabel('Reason (staff only)');
  for (const width of [320, 390, 768, 1024, 1440]) {
    await staff.setViewportSize({ width, height: 900 });
    await releaseButton(staff).focus();
    await staff.keyboard.press('Enter');
    await expect(reason).toBeFocused();
    await staff.keyboard.press('Enter'); // no reason yet: nothing happens
    await staff.keyboard.type('Guest changed phone');
    expect(await staff.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${width}`).toBe(true);
    const form = (await staff.locator('form[aria-labelledby="release-phone-title"]').boundingBox())!;
    expect(form.x >= 0 && form.x + form.width <= width, `form inside ${width}`).toBe(true);
    for (const el of await staff.locator('form[aria-labelledby="release-phone-title"] :is(button, input, li)').all()) {
      const clipped = await el.evaluate((e) => e.scrollWidth > e.clientWidth + 1 && e.tagName !== 'INPUT');
      expect(clipped, `${width}: ${await el.textContent()}`).toBe(false);
    }
    await staff.screenshot({ path: path.join(REPORT, `release-${width}.png`), fullPage: true });
    await staff.keyboard.press('Tab');
    await expect(staff.getByRole('button', { name: 'Confirm release' })).toBeFocused();
    await staff.keyboard.press('Tab');
    await expect(staff.getByRole('button', { name: 'Keep phone' })).toBeFocused();
    await staff.keyboard.press('Escape');
    await expect(releaseButton(staff)).toBeFocused();
    expect(credentials()).toBe('APPROVED');
  }
  await staff.keyboard.press('Enter');
  await expect(reason).toBeFocused();
  await staff.keyboard.type('Guest changed phone');
  await staff.keyboard.press('Enter');
  await expect(staff.getByText(/Phone released from Table T5/)).toBeVisible();
  await expect(staff.getByRole('heading', { name: 'Table T5' })).toBeFocused();
  expect(credentials()).toBe('REVOKED');
});
