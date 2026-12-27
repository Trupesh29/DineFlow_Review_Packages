/**
 * M3-S03, M3-S04, M3-T01, M3-E-ACC-10: Start Ordering in real browsers.
 * Every test needs its own fresh, disposable, seeded database.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { historicalOrder } from './historical-order';

const need = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for the M3B claim suite`);
  return value;
};
const BASE = need('BASE_URL');
const CONTAINER = need('M3B_DB_CONTAINER');
const DB = need('VERIFY_DB_NAME');
const PASS = need('DEMO_STAFF_PASSWORD');
const REPORT = need('M3B_REPORT_DIR');
if (!/^dineflow-m3b-[a-z0-9-]+$/.test(CONTAINER) || !/^dineflow_verify_m3b_[a-z0-9_]+$/.test(DB)) {
  throw new Error('The M3B claim suite only runs against its own disposable database');
}

const psql = (statement: string) =>
  execFileSync('docker', ['exec', CONTAINER, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', 'dineflow', '-d', DB, '-c', statement], { encoding: 'utf8' }).trim();
const sql = (query: string) => psql(`BEGIN TRANSACTION READ ONLY; ${query}; COMMIT;`);
const credentials = (visit: string) => sql(`SELECT coalesce(string_agg(status::text, ',' ORDER BY created_at), '') FROM guest_credentials WHERE session_id = '${visit}'`);
const claimsRecorded = (visit: string) => Number(sql(`SELECT count(*) FROM audit_logs WHERE action = 'guest.device.claimed' AND details->>'sessionId' = '${visit}'`));
const orders = (visit: string) => Number(sql(`SELECT count(*) FROM orders WHERE session_id = '${visit}'`));
const one = (column: string, from: string, id: string) => sql(`SELECT ${column} FROM ${from} WHERE id = '${id}'`);

type Actor = { cookie: string; csrf: string };
let waiter: Actor;
let table: { id: string; qr: string };
let visit: string;
const problems: string[] = [];

async function call(method: string, url: string, body?: unknown) {
  const res = await fetch(`${BASE}/api/v1${url}`, {
    method,
    headers: { 'content-type': 'application/json', origin: BASE, cookie: waiter.cookie, 'x-csrf-token': waiter.csrf, 'idempotency-key': crypto.randomUUID() },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  expect(res.ok, `${method} ${url} ${res.status}`).toBe(true);
  return (await res.json()) as { id: string };
}
const openVisit = async () =>
  (await call('POST', '/staff/sessions', { tableId: table.id, guestCount: 2, primaryWaiterId: sql(`SELECT id FROM users WHERE login = 'waiter@ramanam.demo'`) })).id;
const closeVisit = () => call('POST', `/staff/sessions/${visit}/close`, { departureConfirmed: true, expectedVersion: Number(one('version', 'dining_sessions', visit)) });

test.beforeEach(async () => {
  problems.length = 0;
  const res = await fetch(`${BASE}/api/v1/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ login: 'waiter@ramanam.demo', password: PASS }),
  });
  const cookies = res.headers.getSetCookie().map((c) => c.split(';')[0]!);
  waiter = { cookie: cookies.join('; '), csrf: decodeURIComponent(cookies.find((c) => c.startsWith('df_csrf='))!.slice(8)) };
  const [id, qr] = sql(`SELECT id || '|' || qr_identifier FROM restaurant_tables WHERE table_number = 'T5'`).split('|');
  table = { id: id!, qr: qr! };
  visit = await openVisit();
});
test.afterEach(() => expect(problems, 'page errors and server errors').toEqual([]));

async function phone(browser: Browser, setUp?: (c: BrowserContext) => Promise<void>) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setUp?.(context);
  context.on('weberror', (e) => problems.push(e.error().message));
  context.on('response', (r) => r.status() >= 500 && problems.push(`${r.status()} ${r.url()}`));
  return { context, page: await scan(context) };
}
async function scan(context: BrowserContext) {
  const page = await context.newPage();
  await page.goto(`${BASE}/guest/table/${table.qr}`);
  await expect(page.getByRole('heading', { name: 'Ramanam' })).toBeVisible();
  return page;
}
const startButton = (page: Page) => page.getByRole('button', { name: 'Start Ordering' }).first();
const signedIn = (page: Page) => expect(page.getByText(/Verified table access active/).first()).toBeVisible();
const heldElsewhere = (page: Page) => expect(page.getByText(/Another browser is currently approved/)).toBeVisible();
const status = (page: Page, url: string) => page.evaluate(async (u) => (await fetch(`/api/v1${u}`, { credentials: 'include' })).status, url);
const PRIVATE = ['/guest/session', '/guest/orders', '/guest/bill', '/guest/receipt', '/guest/service-requests'];
async function addDish(page: Page) {
  await page.getByRole('button', { name: /^Menu$/ }).click();
  await page.getByPlaceholder(/Search/).first().fill('Rasam');
  await page.getByRole('button', { name: 'Customize and add Rasam', exact: true }).click();
  await page.getByRole('button', { name: /Add to order/ }).click();
  await page.getByRole('button', { name: /View cart/ }).click();
}
/** Holds every request to `url` until `count` have arrived, then lets them go together. */
function together(count: number) {
  let release!: () => void;
  const all = new Promise<void>((r) => (release = r));
  let arrived = 0;
  return async () => {
    if (++arrived >= count) release();
    await all;
  };
}

test('@claim scanning claims nothing; pressing Start Ordering does, and staff still confirm the order', async ({ browser }) => {
  const { context, page } = await phone(browser);
  await expect(startButton(page)).toBeVisible();
  await page.reload();
  await expect(startButton(page)).toBeVisible();
  expect(credentials(visit)).toBe('');
  expect((await context.cookies()).map((c) => c.name)).toEqual([]);

  await addDish(page);
  await expect(page.getByRole('button', { name: /Submit order/ })).toHaveCount(0);
  await page.getByRole('dialog').getByRole('button', { name: 'Start Ordering' }).click();
  await page.getByRole('button', { name: /Submit order · ₹/ }).click();
  await expect(page.getByText('PENDING').first()).toBeVisible();
  await expect(page.getByText(/Awaiting waiter verification/)).toHaveCount(0);
  await signedIn(page);
  expect([credentials(visit), claimsRecorded(visit), orders(visit)]).toEqual(['APPROVED', 1, 1]);
  expect(sql(`SELECT count(*) FROM kitchen_tasks`)).toBe('0');
  const cookies = await context.cookies();
  expect(cookies.find((c) => c.name === 'df_guest_session')).toMatchObject({ httpOnly: true, sameSite: 'Lax' });
  const secret = cookies.find((c) => c.name === 'df_guest_session')!.value;
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }) + location.href)).not.toContain(secret);

  const order = sql(`SELECT id || '|' || version FROM orders WHERE session_id = '${visit}'`).split('|');
  await call('POST', `/staff/orders/${order[0]}/accept`, { expectedVersion: Number(order[1]) });
  await expect(page.getByText('ACCEPTED').first()).toBeVisible();
  expect(sql(`SELECT count(*) FROM kitchen_tasks`)).toBe('1');

  // The same browser, reloaded and in a second tab, is still the ordering device; another one is not.
  await page.reload();
  await signedIn(page);
  await signedIn(await scan(context));
  const other = await phone(browser);
  await heldElsewhere(other.page);
  await expect(startButton(other.page)).toHaveCount(0);
  await expect(other.page.getByText('Rasam').first()).toBeVisible();
  for (const url of PRIVATE) expect(await status(other.page, url), url).toBe(401);
  expect([credentials(visit), claimsRecorded(visit)]).toEqual(['APPROVED', 1]);
});

test('@race two phones pressing at the same moment: one orders, the other is told and can still browse', async ({ browser }) => {
  const [a, b] = [await phone(browser), await phone(browser)];
  const hold = together(2);
  for (const p of [a, b]) await p.page.route('**/guest/sessions/claim', async (r) => { await hold(); await r.continue(); });
  const answers = [a, b].map((p) => p.page.waitForResponse('**/guest/sessions/claim'));
  await Promise.all([a, b].map((p) => startButton(p.page).click()));
  const statuses = (await Promise.all(answers)).map((r) => r.status());
  expect([...statuses].sort()).toEqual([200, 409]);
  const [won, lost] = statuses[0] === 200 ? [a, b] : [b, a];
  await signedIn(won!.page);
  await expect(lost!.page.getByText(/Another device is already ordering/)).toBeVisible();
  await heldElsewhere(lost!.page);
  await expect(lost!.page.getByText('Rasam').first()).toBeVisible();
  expect([credentials(visit), claimsRecorded(visit)]).toEqual(['APPROVED', 1]);
});

for (const locks of [true, false]) {
  test(`@${locks ? 'tabs' : 'nolocks'} two tabs of one phone pressing together end with one working device (${locks ? 'with' : 'without'} Web Locks)`, async ({ browser }) => {
    const { context, page } = await phone(browser, async (c) => {
      if (!locks) await c.addInitScript(() => Object.defineProperty(Navigator.prototype, 'locks', { value: undefined }));
    });
    expect(await page.evaluate(() => Boolean(navigator.locks))).toBe(locks);
    const second = await scan(context);
    let claims = 0;
    context.on('request', (r) => r.url().endsWith('/guest/sessions/claim') && claims++);
    await Promise.all([startButton(page).click(), startButton(second).click()]);
    await signedIn(page);
    await signedIn(second);
    expect([credentials(visit), claimsRecorded(visit)]).toEqual(['APPROVED', 1]);
    if (locks) expect(claims).toBe(1);
    // Both tabs can order with what they now hold, once the guest looks at them.
    for (const [i, tab] of [page, second].entries()) {
      await tab.bringToFront();
      await tab.reload();
      await signedIn(tab);
      await addDish(tab);
      await tab.getByRole('button', { name: /Submit order · ₹/ }).click();
      await expect.poll(() => orders(visit)).toBe(i + 1);
    }
  });
}

test('@lost an answer that never arrives is asked for again after a reload, by this phone only', async ({ browser }) => {
  const { context, page } = await phone(browser);
  let before: Awaited<ReturnType<BrowserContext['cookies']>> = [];
  await page.route('**/guest/sessions/claim', async (route) => {
    before = await context.cookies();
    expect((await route.fetch()).status()).toBe(200);
    // The server committed; neither the answer nor its cookies reach the phone.
    await context.clearCookies();
    await context.addCookies(before);
    await route.abort('connectionreset');
  }, { times: 1 });
  await startButton(page).click();
  await expect(page.getByText('Failed to fetch')).toBeVisible();
  expect(credentials(visit)).toBe('APPROVED');
  expect(await status(page, '/guest/session')).toBe(401);
  await page.reload();
  const other = await phone(browser);
  await heldElsewhere(other.page);
  await startButton(page).click();
  await signedIn(page);
  expect([credentials(visit), claimsRecorded(visit)]).toEqual(['APPROVED', 1]);
});

test('@r04 an unanswered first order is settled before Start Ordering can replace its bootstrap', async ({ browser }) => {
  const { context, page } = await phone(browser);
  const dish = sql(`SELECT id || '|' || pricing_version FROM menu_items WHERE external_key = 'ram-item-rasam'`).split('|');
  // What the page of before had stored when it sent its first order; the order itself is on the server, its answer was lost.
  const bootstrapCsrf = await page.evaluate(
    async ({ qrId, observedSessionId, menuItemId, expectedPricingVersion }) => {
      const res = await fetch('/api/v1/guest/sessions/bootstrap', { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ qrId, observedSessionId }) });
      const { csrfToken } = (await res.json()) as { csrfToken: string };
      const items = [{ menuItemId, variantId: null, modifierOptionIds: [], quantity: 1, instructions: null, expectedPricingVersion }];
      localStorage.setItem(`dineflow-guest-submission-v1:${qrId}::${observedSessionId}`, JSON.stringify({
        state: 'UNKNOWN', kind: 'INITIAL', sessionId: observedSessionId, key: 'first-order-key', bootstrapCsrf: csrfToken, payload: JSON.stringify(items), lines: [{ lineKey: 'k', name: 'Rasam', quantity: 1 }],
      }));
      return csrfToken;
    },
    { qrId: table.qr, observedSessionId: visit, menuItemId: dish[0]!, expectedPricingVersion: Number(dish[1]) },
  );
  historicalOrder(psql, visit, { bootstrapCsrf, key: 'first-order-key' });
  expect((await context.cookies()).map((c) => c.name)).not.toContain('df_guest_session');
  await page.reload();
  const asked: string[] = [];
  page.on('request', (r) => r.method() === 'POST' && asked.push(new URL(r.url()).pathname.replace('/api/v1', '')));
  await startButton(page).click();
  await expect(page.getByText(/This phone is not ordering for the table yet/)).toBeVisible();
  expect(asked).toEqual(['/guest/orders/initial/reconcile', '/guest/session/recover']);
  await page.getByRole('button', { name: 'Review order' }).click();
  await expect(page.getByText(/Your earlier order was received/)).toBeVisible();
  expect([credentials(visit), claimsRecorded(visit), orders(visit)]).toEqual(['PROVISIONAL', 0, 1]);
});

test('@turnover checkout, closing and the next party: the old phone keeps nothing and must press again', async ({ browser }) => {
  const { page } = await phone(browser);
  await startButton(page).click();
  await signedIn(page);
  await addDish(page);
  await page.getByRole('button', { name: 'Close cart' }).click();
  await closeVisit();
  await expect(page.getByText(/not open for ordering yet/)).toBeVisible();
  await expect(startButton(page)).toHaveCount(0);
  await expect(page.getByText('Rasam').first()).toBeVisible();
  for (const url of PRIVATE) expect(await status(page, url), url).toBe(401);
  await call('POST', `/staff/tables/${table.id}/mark-clean`, { expectedVersion: Number(one('version', 'restaurant_tables', table.id)) });
  const old = visit;
  visit = await openVisit();
  await page.reload();
  await expect(startButton(page)).toBeVisible();
  await expect(page.getByRole('button', { name: /View cart/ })).toHaveCount(0);
  expect(credentials(visit)).toBe('');
  await startButton(page).click();
  await signedIn(page);
  expect([credentials(old), credentials(visit)]).toEqual(['REVOKED', 'APPROVED']);
});

test('@expired an expired phone keeps the table until staff release it', async ({ browser }) => {
  const [holder, other] = [await phone(browser), await phone(browser)];
  await startButton(holder.page).click();
  await signedIn(holder.page);
  psql(`UPDATE guest_credentials SET expires_at = now() - interval '1 minute' WHERE session_id = '${visit}'`);
  for (const p of [holder, other]) {
    await p.page.reload();
    await heldElsewhere(p.page);
    await expect(startButton(p.page)).toHaveCount(0);
  }
  const [id, version] = sql(`SELECT id || '|' || version FROM guest_credentials WHERE session_id = '${visit}'`).split('|');
  await call('POST', `/staff/sessions/${visit}/revoke-guest`, { credentialId: id, reason: 'Guest changed phone', expectedVersion: Number(version) });
  await other.page.getByRole('button', { name: 'Check again' }).click();
  await startButton(other.page).click();
  await signedIn(other.page);
  expect(credentials(visit)).toBe('REVOKED,APPROVED');
});

test('@widths every state can be read and used at 320, 390 and 768', async ({ browser }) => {
  const [first, second] = [await phone(browser), await phone(browser)];
  const check = async (page: Page, name: string, reach: string | RegExp) => {
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 844 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${name} ${width}`).toBe(true);
      const button = page.getByRole('button', { name: reach }).last();
      await button.scrollIntoViewIfNeeded();
      await button.click({ trial: true });
      await page.screenshot({ path: path.join(REPORT, `${name}-${width}.png`) });
    }
  };
  await check(first.page, 'eligible', 'Start Ordering');
  await addDish(first.page);
  await check(first.page, 'cart-before', 'Start Ordering');
  await first.page.getByRole('dialog').getByRole('button', { name: 'Start Ordering' }).click();
  await check(first.page, 'cart-after', /Submit order · ₹/);
  await second.page.reload();
  await check(second.page, 'held-elsewhere', 'Check again');
});
