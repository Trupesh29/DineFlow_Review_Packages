/**
 * M3-E-POS-06 (F-NEW-01): a Staff POS order built for one visit is never written to another.
 * Real browser, API and PostgreSQL. Every test needs its own fresh, disposable, seeded database.
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const need = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for the M3B POS safety suite`);
  return value;
};
const BASE = need('BASE_URL');
const CONTAINER = need('M3B_DB_CONTAINER');
const DB = need('VERIFY_DB_NAME');
const PASS = need('DEMO_STAFF_PASSWORD');
const REPORT = need('M3B_REPORT_DIR');
if (!/^dineflow-m3b-[a-z0-9-]+$/.test(CONTAINER) || !/^dineflow_verify_m3b_[a-z0-9_]+$/.test(DB)) {
  throw new Error('The M3B POS safety suite only runs against its own disposable database');
}

const sql = (query: string) =>
  execFileSync(
    'docker',
    ['exec', CONTAINER, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', 'dineflow', '-d', DB, '-c',
      `BEGIN TRANSACTION READ ONLY; ${query}; COMMIT;`],
    { encoding: 'utf8' },
  ).trim();

/** Everything an order can touch, per visit, plus the restaurant-wide logs. */
function database() {
  return JSON.parse(
    sql(`SELECT json_build_object(
      'visits', coalesce((SELECT json_object_agg(s.id, json_build_object(
        'table', t.table_number, 'status', s.status,
        'orders', (SELECT count(*) FROM orders o WHERE o.session_id = s.id),
        'lines', (SELECT count(*) FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.session_id = s.id),
        'quantity', (SELECT coalesce(sum(i.quantity), 0) FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.session_id = s.id),
        'tasks', (SELECT count(*) FROM kitchen_tasks k JOIN order_items i ON i.id = k.order_item_id JOIN orders o ON o.id = i.order_id WHERE o.session_id = s.id),
        'billLines', (SELECT count(*) FROM bill_items b JOIN bills x ON x.id = b.bill_id WHERE x.session_id = s.id),
        'billTotalMinor', (SELECT total_minor::text FROM bills WHERE session_id = s.id)))
        FROM dining_sessions s JOIN restaurant_tables t ON t.id = s.table_id), '{}'::json),
      'payments', (SELECT count(*) FROM payments), 'receipts', (SELECT count(*) FROM receipts),
      'audit', (SELECT count(*) FROM audit_logs), 'outbox', (SELECT count(*) FROM event_outbox),
      'idempotency', (SELECT count(*) FROM idempotency_records))`),
  ) as { visits: Record<string, Record<string, string | number>> } & Record<string, unknown>;
}

type Actor = { cookie: string; csrf: string };
async function signIn(role: string): Promise<Actor> {
  const res = await fetch(`${BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: BASE },
    body: JSON.stringify({ login: `${role}@ramanam.demo`, password: PASS }),
  });
  expect(res.status, `${role} signs in`).toBe(200);
  const cookies = res.headers.getSetCookie().map((c) => c.split(';')[0]!);
  return { cookie: cookies.join('; '), csrf: decodeURIComponent(cookies.find((c) => c.startsWith('df_csrf='))!.slice(8)) };
}
async function call(actor: Actor | null, url: string, body: unknown) {
  const res = await fetch(`${BASE}/api/v1${url}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json', origin: BASE, 'idempotency-key': crypto.randomUUID(),
      ...(actor ? { cookie: actor.cookie, 'x-csrf-token': actor.csrf } : {}),
    },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json().catch(() => null)) as { id?: string; error?: { code: string } } | null };
}
const version = (table: string, id: string) => Number(sql(`SELECT version FROM ${table} WHERE id = '${id}'`));
const tableId = (n: string) => sql(`SELECT id FROM restaurant_tables WHERE table_number = '${n}'`);

async function openVisit(waiter: Actor, table: string): Promise<string> {
  const waiterId = sql(`SELECT id FROM users WHERE login = 'waiter@ramanam.demo'`);
  const res = await call(waiter, '/staff/sessions', { tableId: tableId(table), guestCount: 2, primaryWaiterId: waiterId });
  expect(res.status, `open ${table}`).toBe(201);
  return res.body!.id!;
}
async function closeAndClean(waiter: Actor, visit: string, table: string) {
  const closed = await call(waiter, `/staff/sessions/${visit}/close`, { departureConfirmed: true, expectedVersion: version('dining_sessions', visit) });
  expect(closed.status, `close ${table}`).toBe(200);
  const clean = await call(waiter, `/staff/tables/${tableId(table)}/mark-clean`, { expectedVersion: version('restaurant_tables', tableId(table)) });
  expect(clean.status, `clean ${table}`).toBe(200);
}
/** The visit gets one dish of its own, so the cashier has a bill to check out. */
async function orderDirectly(waiter: Actor, visit: string) {
  const [id, pricing] = sql(`SELECT id || '|' || pricing_version FROM menu_items WHERE external_key = 'ram-item-rasam'`).split('|');
  const res = await call(waiter, `/staff/sessions/${visit}/pos-orders`, { items: [{ menuItemId: id, quantity: 1, expectedPricingVersion: Number(pricing) }] });
  expect(res.status).toBe(201);
}
const beginCheckout = async (visit: string) => {
  const cashier = await signIn('cashier');
  const res = await call(cashier, `/billing/sessions/${visit}/begin-checkout`, { expectedVersion: version('dining_sessions', visit) });
  expect(res.status, 'cashier begins checkout').toBeLessThan(300);
};

const confirm = (page: Page) => page.getByRole('button', { name: 'Confirm & send to kitchen' });
const blockedNotice = (page: Page, table: string) => page.getByText(new RegExp(`Table ${table} is no longer open for ordering`));
const line = (page: Page) => page.getByText('2 × Rasam', { exact: true });

/** A waiter opens Staff POS and builds an order of two Rasam. `choose` picks the table; otherwise the screen's own choice stands. */
async function buildOrder(page: Page, choose?: string) {
  await page.goto(`${BASE}/ops/login`);
  await page.getByLabel('Email').fill('waiter@ramanam.demo');
  await page.getByRole('textbox', { name: 'Password' }).fill(PASS);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('button', { name: /^POS\b/ }).first()).toBeVisible();
  await page.getByRole('button', { name: /^POS\b/ }).first().click();
  if (choose) await page.locator('select').first().selectOption(choose);
  await page.getByLabel('Search POS menu').fill('Rasam');
  const add = page.getByRole('button', { name: 'Add Rasam to POS order' });
  await add.click();
  await add.click();
  await expect(line(page)).toBeVisible();
  await expect(confirm(page)).toBeEnabled();
}
/** Waits until the screen has reacted to the new floor, then presses Confirm if it is offered. Returns what was requested. */
async function reactThenPress(page: Page, reacted: () => Promise<boolean>) {
  const requests: string[] = [];
  page.on('request', (r) => { if (r.method() === 'POST' && r.url().endsWith('/pos-orders')) requests.push(r.url().split('/').at(-2)!); });
  await expect.poll(reacted, { timeout: 15_000 }).toBe(true);
  const before = database();
  const offered = await confirm(page).isEnabled();
  const shown = (await page.locator('h2:text-is("New table order") + p').textContent())?.trim();
  if (offered) {
    const answer = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/pos-orders'));
    await confirm(page).click();
    await answer;
  }
  return { offered, shown, requests, before, after: database() };
}
function record(name: string, value: unknown) {
  writeFileSync(path.join(REPORT, `${name}.json`), JSON.stringify(value, null, 2), 'utf8');
}
const blocked = (page: Page) => blockedNotice(page, 'T5').isVisible();
const movedTo = async (page: Page, table: string) =>
  (await page.getByText(new RegExp(`^Table ${table} · .* · Active visit$`)).isVisible()) && (await confirm(page).isEnabled());

test('@path1 checkout starts on the chosen table while another is open', async ({ page }) => {
  const waiter = await signIn('waiter');
  const t2 = await openVisit(waiter, 'T2');
  const t5 = await openVisit(waiter, 'T5');
  await orderDirectly(waiter, t5);
  await buildOrder(page, t5);
  await beginCheckout(t5);
  const run = await reactThenPress(page, async () => (await blocked(page)) || (await movedTo(page, 'T2')));
  await page.screenshot({ path: path.join(REPORT, 'path1.png'), fullPage: true });
  record('path1', { intendedVisit: t5, otherVisit: t2, ...run });
  expect(run.requests, 'no order leaves the browser').toEqual([]);
  expect(run.after, 'nothing is written anywhere').toEqual(run.before);
  await expect(blockedNotice(page, 'T5')).toBeVisible();
  await expect(confirm(page)).toBeDisabled();
  await expect(line(page)).toBeVisible();
});

test('@path2 no table was chosen and an earlier one opens', async ({ page }) => {
  const waiter = await signIn('waiter');
  const t5 = await openVisit(waiter, 'T5');
  await buildOrder(page);
  const t2 = await openVisit(waiter, 'T2');
  const run = await reactThenPress(page, async () => (await page.locator(`option[value="${t2}"]`).count()) === 1 && (await confirm(page).isEnabled()));
  await page.screenshot({ path: path.join(REPORT, 'path2.png'), fullPage: true });
  record('path2', { intendedVisit: t5, otherVisit: t2, ...run });
  expect(run.requests, 'the order goes to the table it was built for').toEqual([t5]);
  expect(run.after.visits[t2], 'the other table is untouched').toEqual(run.before.visits[t2]);
  // Two Rasam at 16000 paise, 2.5% CGST and 2.5% SGST: 32000 + 800 + 800.
  expect(run.after.visits[t5]).toMatchObject({ orders: 1, lines: 1, quantity: 2, tasks: 1, billLines: 1, billTotalMinor: '33600' });
});

for (const [tag, next] of [['@path3 the last visit closes and another table opens', 'T2'], ['@path3b the same table receives a new party', 'T5']] as const) {
  test(tag, async ({ page }) => {
    const waiter = await signIn('waiter');
    const t5 = await openVisit(waiter, 'T5');
    await buildOrder(page, t5);
    await closeAndClean(waiter, t5, 'T5');
    await expect.poll(async () => (await blocked(page)) || (await page.getByText(/No active OPEN dining sessions found/).isVisible())).toBe(true);
    const later = await openVisit(waiter, next);
    const run = await reactThenPress(page, async () =>
      (await page.locator(`option[value="${later}"]`).count()) === 1 && ((await blocked(page)) || (await confirm(page).isEnabled())));
    const name = tag.split(' ')[0]!.slice(1);
    await page.screenshot({ path: path.join(REPORT, `${name}.png`), fullPage: true });
    record(name, { intendedVisit: t5, laterVisit: later, ...run });
    expect(run.requests, 'no order leaves the browser').toEqual([]);
    expect(run.after, 'nothing is written anywhere').toEqual(run.before);
    await expect(blockedNotice(page, 'T5')).toBeVisible();
    await expect(line(page)).toBeVisible();
  });
}

test('@stale checkout starts but the screen has not heard yet', async ({ page }) => {
  const waiter = await signIn('waiter');
  await openVisit(waiter, 'T2');
  const t5 = await openVisit(waiter, 'T5');
  await orderDirectly(waiter, t5);
  await buildOrder(page, t5);
  let release!: () => void;
  const held = new Promise<void>((r) => { release = r; });
  await page.route('**/api/v1/staff/floor', async (route) => { await held; await route.continue(); });
  await beginCheckout(t5);
  const before = database();
  const answer = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/pos-orders'));
  await confirm(page).click();
  const refusal = await answer;
  const after = database();
  record('stale', { intendedVisit: t5, status: refusal.status(), before, after });
  expect(refusal.status()).toBe(409);
  expect(refusal.url()).toContain(t5);
  expect(after, 'the server refuses and writes nothing').toEqual(before);
  release();
  await expect(blockedNotice(page, 'T5')).toBeVisible();
  await expect(line(page)).toBeVisible();
});

test('@lost a committed order whose answer was lost stays with its visit', async ({ page }) => {
  const waiter = await signIn('waiter');
  const t2 = await openVisit(waiter, 'T2');
  const t5 = await openVisit(waiter, 'T5');
  await buildOrder(page, t5);
  await page.route('**/pos-orders', async (route) => { await route.fetch(); await route.abort('connectionreset'); }, { times: 1 });
  await confirm(page).click();
  await expect(page.getByText(/An order for this table was not confirmed/)).toBeVisible();
  const committed = database();
  expect(committed.visits[t5]).toMatchObject({ orders: 1, tasks: 1, billLines: 1, billTotalMinor: '33600' });
  await beginCheckout(t5);
  await expect(blockedNotice(page, 'T5')).toBeVisible();
  const posts: string[] = [];
  page.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/pos-orders')) posts.push(r.url().split('/api/v1')[1]!); });
  await page.getByRole('button', { name: 'Discard these dishes' }).click();
  await expect(page.getByText(/An order for this table was not confirmed/)).toBeVisible();
  await page.getByRole('button', { name: 'Check earlier order' }).click();
  await expect(page.getByText(/was received and is with the kitchen/)).toBeVisible();
  const after = database();
  record('lost', { intendedVisit: t5, otherVisit: t2, posts, committed, after });
  expect(posts, 'only the check is sent, for its own visit').toEqual([`/staff/sessions/${t5}/pos-orders/reconcile`]);
  expect({ ...after.visits[t5], status: 'OPEN' }).toEqual(committed.visits[t5]);
  expect(after.visits[t2]).toEqual(committed.visits[t2]);
});

test('@discard dishes are dropped only by choice and a new order starts clean', async ({ page }) => {
  const waiter = await signIn('waiter');
  const t2 = await openVisit(waiter, 'T2');
  const t5 = await openVisit(waiter, 'T5');
  await orderDirectly(waiter, t5);
  await buildOrder(page, t5);
  await beginCheckout(t5);
  await expect(blockedNotice(page, 'T5')).toBeVisible();
  const before = database();
  await page.getByRole('button', { name: 'Discard these dishes' }).click();
  await expect(line(page)).toHaveCount(0);
  expect(database(), 'discarding writes nothing').toEqual(before);
  await page.getByRole('button', { name: 'Add Rasam to POS order' }).click();
  await confirm(page).click();
  await expect(page.getByText(/for Table T2 confirmed/)).toBeVisible();
  const after = database();
  record('discard', { closedVisit: t5, newVisit: t2, before, after });
  // One Rasam: 16000 + 400 + 400.
  expect(after.visits[t2]).toMatchObject({ orders: 1, lines: 1, quantity: 1, tasks: 1, billLines: 1, billTotalMinor: '16800' });
  expect(after.visits[t5]).toEqual(before.visits[t5]);
});

test('@widths the notice and its action are reachable at every POS width', async ({ page }) => {
  const waiter = await signIn('waiter');
  await openVisit(waiter, 'T2');
  const t5 = await openVisit(waiter, 'T5');
  await orderDirectly(waiter, t5);
  await buildOrder(page, t5);
  await beginCheckout(t5);
  const seen: Record<string, unknown> = {};
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const discard = page.getByRole('button', { name: 'Discard these dishes' });
    for (const target of [blockedNotice(page, 'T5'), discard]) {
      await target.scrollIntoViewIfNeeded();
      await expect(target).toBeInViewport({ ratio: 1 });
    }
    await discard.click({ trial: true });
    await expect(confirm(page)).toBeDisabled();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await page.screenshot({ path: path.join(REPORT, `blocked-${width}.png`), fullPage: true });
    seen[width] = { overflow };
    expect(overflow, `no sideways scrolling at ${width}`).toBeLessThanOrEqual(0);
  }
  record('widths', seen);
});

test('@access only authorized staff may write a POS order, and only to an open visit', async () => {
  const waiter = await signIn('waiter');
  const t5 = await openVisit(waiter, 'T5');
  await orderDirectly(waiter, t5);
  const [id, pricing] = sql(`SELECT id || '|' || pricing_version FROM menu_items WHERE external_key = 'ram-item-rasam'`).split('|');
  const body = { items: [{ menuItemId: id, quantity: 1, expectedPricingVersion: Number(pricing) }] };
  const actors = { nobody: null, kitchen: await signIn('kitchen'), cashier: await signIn('cashier') };
  await beginCheckout(t5);
  const before = database();
  const results = {
    nobody: (await call(actors.nobody, `/staff/sessions/${t5}/pos-orders`, body)).status,
    kitchen: (await call(actors.kitchen, `/staff/sessions/${t5}/pos-orders`, body)).status,
    cashier: (await call(actors.cashier, `/staff/sessions/${t5}/pos-orders`, body)).status,
    waiterDuringCheckout: await call(waiter, `/staff/sessions/${t5}/pos-orders`, body),
  };
  const after = database();
  record('access', { results, before, after });
  expect(results).toMatchObject({ nobody: 401, kitchen: 403, cashier: 403, waiterDuringCheckout: { status: 409, body: { error: { code: 'SESSION_NOT_OPEN' } } } });
  expect(after).toEqual(before);
});
