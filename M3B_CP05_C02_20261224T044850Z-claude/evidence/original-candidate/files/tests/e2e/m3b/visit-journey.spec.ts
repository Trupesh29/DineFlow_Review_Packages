/**
 * M3-T01 end to end: the owner's own code is read from the screen, one party claims the table through it, orders, is charged
 * and leaves, and the next party uses the same printed code without seeing anything of the first.
 * Needs a fresh, disposable, seeded database. M3B_QR_DECODER names a module that exports decode(png: Buffer): string | null.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test, type Browser, type Page } from '@playwright/test';

const need = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for the M3B journey`);
  return value;
};
const BASE = need('BASE_URL');
const CONTAINER = need('M3B_DB_CONTAINER');
const DB = need('VERIFY_DB_NAME');
const PASS = need('DEMO_STAFF_PASSWORD');
const REPORT = need('M3B_REPORT_DIR');
const DECODER = need('M3B_QR_DECODER');
if (!/^dineflow-m3b-[a-z0-9-]+$/.test(CONTAINER) || !/^dineflow_verify_m3b_[a-z0-9_]+$/.test(DB)) {
  throw new Error('The M3B journey only runs against its own disposable database');
}
const psql = (statement: string) =>
  execFileSync('docker', ['exec', CONTAINER, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', 'dineflow', '-d', DB, '-c', statement], { encoding: 'utf8' }).trim();
const sql = (query: string) => psql(`BEGIN TRANSACTION READ ONLY; ${query}; COMMIT;`);

type Actor = { cookie: string; csrf: string };
async function signIn(role: string): Promise<Actor> {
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
  expect(res.ok, `${url} ${res.status} ${res.ok ? '' : await res.text()}`).toBe(true);
  return (await res.json()) as { id: string };
}
const version = (from: string, id: string) => Number(sql(`SELECT version FROM ${from} WHERE id = '${id}'`));
const status = (page: Page, url: string) => page.evaluate(async (u) => (await fetch(`/api/v1${u}`, { credentials: 'include' })).status, url);

const problems: string[] = [];
async function newPage(browser: Browser, width: number) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  context.on('weberror', (e) => problems.push(e.error().message));
  context.on('response', (r) => r.status() >= 500 && problems.push(`${r.status()} ${r.url()}`));
  return context.newPage();
}
const start = (page: Page) => page.getByRole('button', { name: 'Start Ordering' }).first();
const signedIn = (page: Page) => expect(page.getByText(/Verified table access active/).first()).toBeVisible();

test('@journey one printed code, two parties, nothing carried over', async ({ browser }) => {
  test.setTimeout(90_000);
  const { decode } = (await import(pathToFileURL(DECODER).href)) as { decode: (png: Buffer) => string | null };
  const owner = await newPage(browser, 1280);
  await owner.goto(`${BASE}/ops/login`);
  await owner.getByLabel('Email').fill('owner@ramanam.demo');
  await owner.getByRole('textbox', { name: 'Password' }).fill(PASS);
  await owner.getByRole('button', { name: 'Sign in' }).click();
  await owner.getByRole('button', { name: /^T5\b/ }).click();
  const address = decode(await owner.getByRole('img', { name: /^QR code for Table T5,/ }).screenshot())!;
  const table = sql(`SELECT id FROM restaurant_tables WHERE table_number = 'T5'`);
  expect(address).toBe(`${BASE}/guest/table/${sql(`SELECT qr_identifier FROM restaurant_tables WHERE id = '${table}'`)}`);

  const [waiter, kitchen, cashier] = [await signIn('waiter'), await signIn('kitchen'), await signIn('cashier')];
  const open = async () => (await call(waiter, '/staff/sessions', { tableId: table, guestCount: 2, primaryWaiterId: sql(`SELECT id FROM users WHERE login = 'waiter@ramanam.demo'`) })).id;

  // First party
  const first = await open();
  const phone = await newPage(browser, 390);
  await phone.goto(address);
  await start(phone).click();
  await signedIn(phone);
  await phone.getByPlaceholder(/Search/).first().fill('Rasam');
  await phone.getByRole('button', { name: 'Customize and add Rasam', exact: true }).click();
  await phone.getByRole('button', { name: /Add to order/ }).click();
  await phone.getByRole('button', { name: /View cart/ }).click();
  await phone.getByRole('button', { name: /Submit order · ₹168\.00/ }).click();
  await expect(phone.getByText('PENDING').first()).toBeVisible();
  const [order, number] = sql(`SELECT id || '|' || display_number FROM orders`).split('|') as [string, string];
  await call(waiter, `/staff/orders/${order}/accept`, { expectedVersion: 1 });
  await expect(phone.getByText('ACCEPTED').first()).toBeVisible();
  const task = sql(`SELECT id FROM kitchen_tasks`);
  await call(kitchen, `/kitchen/tasks/${task}/start`, { expectedVersion: version('kitchen_tasks', task) });
  await call(kitchen, `/kitchen/tasks/${task}/ready`, { expectedVersion: version('kitchen_tasks', task) });
  await call(waiter, `/service/ready-items/${task}/serve`, { expectedVersion: version('kitchen_tasks', task) });
  const bill = sql(`SELECT id FROM bills`);
  await call(cashier, `/billing/sessions/${first}/begin-checkout`, { expectedVersion: version('dining_sessions', first) });
  await call(cashier, `/billing/bills/${bill}/finalize`, { expectedVersion: version('bills', bill) });
  await call(cashier, `/billing/bills/${bill}/settle`, { billRevisionId: sql(`SELECT current_revision_id FROM bills`), method: 'CASH', amountMinor: '16800', cashTenderMinor: '20000', outcome: 'CONFIRMED' });
  expect(sql(`SELECT status || ' ' || amount_minor || ' ' || change_minor FROM payments`)).toBe('EFFECTIVE 16800 3200');
  await call(waiter, `/staff/sessions/${first}/close`, { departureConfirmed: true, expectedVersion: version('dining_sessions', first) });
  await call(waiter, `/staff/tables/${table}/mark-clean`, { expectedVersion: version('restaurant_tables', table) });

  // Next party, same printed code, on the very same browser and on another one
  const second = await open();
  await phone.goto(address);
  const other = await newPage(browser, 390);
  await other.goto(address);
  for (const page of [phone, other]) {
    await expect(start(page)).toBeVisible();
    await expect(page.getByText(number)).toHaveCount(0);
    for (const url of ['/guest/session', '/guest/orders', '/guest/bill', '/guest/receipt']) expect(await status(page, url), url).toBe(401);
    expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain('Rasam');
  }
  await start(other).click();
  await signedIn(other);
  await other.getByRole('button', { name: /^Orders/ }).click();
  await expect(other.getByText(number)).toHaveCount(0);
  expect(await other.evaluate(async () => (await (await fetch('/api/v1/guest/orders', { credentials: 'include' })).json()) as unknown)).toEqual({ orders: [] });
  expect(sql(`SELECT session_id || ' ' || status FROM guest_credentials ORDER BY created_at`).split('\n')).toEqual([`${first} REVOKED`, `${second} APPROVED`]);
  await other.screenshot({ path: path.join(REPORT, 'second-party.png'), fullPage: true });
  expect(problems, 'page errors and server errors').toEqual([]);
});
