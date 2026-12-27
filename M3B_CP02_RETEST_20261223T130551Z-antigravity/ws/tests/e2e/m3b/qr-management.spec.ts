/**
 * M3-E-QR-05, 07 and 08, F-NEW-05: owner QR codes in a real browser, read back by an independent decoder.
 * Every test needs its own fresh, disposable, seeded database. M3B_QR_DECODER names a module that exports
 * decode(png: Buffer): string | null; the application itself has no decoder.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test, type Download, type Page } from '@playwright/test';

const need = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for the M3B QR suite`);
  return value;
};
const BASE = need('BASE_URL');
const CONTAINER = need('M3B_DB_CONTAINER');
const DB = need('VERIFY_DB_NAME');
const PASS = need('DEMO_STAFF_PASSWORD');
const REPORT = need('M3B_REPORT_DIR');
const DECODER = need('M3B_QR_DECODER');
if (!/^dineflow-m3b-[a-z0-9-]+$/.test(CONTAINER) || !/^dineflow_verify_m3b_[a-z0-9_]+$/.test(DB)) {
  throw new Error('The M3B QR suite only runs against its own disposable database');
}
let decode: (png: Buffer) => string | null;
test.beforeAll(async () => {
  ({ decode } = (await import(pathToFileURL(DECODER).href)) as { decode: typeof decode });
});

const sql = (query: string) =>
  execFileSync(
    'docker',
    ['exec', CONTAINER, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', 'dineflow', '-d', DB, '-c',
      `BEGIN TRANSACTION READ ONLY; ${query}; COMMIT;`],
    { encoding: 'utf8' },
  ).trim();
const locator = (table: string) => sql(`SELECT qr_identifier FROM restaurant_tables WHERE table_number = '${table}'`);
const tableId = (table: string) => sql(`SELECT id FROM restaurant_tables WHERE table_number = '${table}'`);
const version = (from: string, id: string) => Number(sql(`SELECT version FROM ${from} WHERE id = '${id}'`));
const state = () =>
  sql(`SELECT json_build_object('table', (SELECT md5(string_agg(t::text, '|' ORDER BY id)) FROM restaurant_tables t),
    'visits', (SELECT md5(coalesce(string_agg(s::text, '|' ORDER BY id), '')) FROM dining_sessions s),
    'bills', (SELECT md5(coalesce(string_agg(b::text, '|' ORDER BY id), '')) FROM bills b),
    'orders', (SELECT count(*) FROM orders), 'audit', (SELECT count(*) FROM audit_logs), 'outbox', (SELECT count(*) FROM event_outbox))`);

type Actor = { cookie: string; csrf: string };
async function signIn(role: string): Promise<Actor> {
  const res = await fetch(`${BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: BASE },
    body: JSON.stringify({ login: `${role}@ramanam.demo`, password: PASS }),
  });
  expect(res.status).toBe(200);
  const cookies = res.headers.getSetCookie().map((c) => c.split(';')[0]!);
  return { cookie: cookies.join('; '), csrf: decodeURIComponent(cookies.find((c) => c.startsWith('df_csrf='))!.slice(8)) };
}
async function call(actor: Actor, method: string, url: string, body?: unknown) {
  const res = await fetch(`${BASE}/api/v1${url}`, {
    method,
    headers: { 'content-type': 'application/json', origin: BASE, cookie: actor.cookie, 'x-csrf-token': actor.csrf },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: res.status, body: (await res.json()) as { id: string; error?: { code: string } } };
}
async function openVisit(waiter: Actor, table: string) {
  const res = await call(waiter, 'POST', '/staff/sessions', {
    tableId: tableId(table), guestCount: 2, primaryWaiterId: sql(`SELECT id FROM users WHERE login = 'waiter@ramanam.demo'`),
  });
  expect(res.status).toBe(201);
  return res.body.id;
}
const closeVisit = async (waiter: Actor, visit: string) =>
  expect((await call(waiter, 'POST', `/staff/sessions/${visit}/close`, { departureConfirmed: true, expectedVersion: version('dining_sessions', visit) })).status).toBe(200);

async function ownerAt(page: Page, table: string) {
  await page.goto(`${BASE}/ops/login`);
  await page.getByLabel('Email').fill('owner@ramanam.demo');
  await page.getByRole('textbox', { name: 'Password' }).fill(PASS);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Dining areas & physical tables' })).toBeVisible();
  await page.getByRole('button', { name: new RegExp(`^${table}\\b`) }).click();
  await expect(page.getByRole('heading', { name: `Table ${table}`, exact: true })).toBeVisible();
}
const preview = (page: Page, table: string) => page.getByRole('img', { name: new RegExp(`^QR code for Table ${table},`) });
const record = (name: string, value: unknown) => writeFileSync(path.join(REPORT, `${name}.json`), JSON.stringify(value, null, 2), 'utf8');
const pngSize = (png: Buffer) => [png.readUInt32BE(16), png.readUInt32BE(20)];
async function fileOf(download: Promise<Download>) {
  const d = await download;
  const to = path.join(REPORT, d.suggestedFilename());
  await d.saveAs(to);
  return { name: d.suggestedFilename(), bytes: readFileSync(to) };
}

for (const mode of ['test', 'permanent'] as const) {
  test(`@${mode} copy, PNG and SVG all carry the same address`, async ({ page, context, browser }) => {
    const site = need('M3B_GUEST_SITE');
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
    await ownerAt(page, 'T5');
    const expected = `${site}/guest/table/${locator('T5')}`;
    await page.getByRole('button', { name: 'Copy address' }).click();
    await expect(page.getByText('Guest address copied.')).toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    const png = await fileOf(Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download PNG' }).click()]).then(([d]) => d));
    const svg = await fileOf(Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download SVG' }).click()]).then(([d]) => d));
    // The SVG is opened as a file of its own, away from the application and its styles.
    const viewer = await browser.newPage({ viewport: { width: 1000, height: 1260 } });
    await viewer.setContent(`<body style="margin:0"><img alt="" src="data:image/svg+xml;base64,${svg.bytes.toString('base64')}"></body>`);
    const size = await viewer.locator('img').evaluate(async (i: HTMLImageElement) => { await i.decode(); return [i.naturalWidth, i.naturalHeight]; });
    const drawn = await viewer.screenshot({ path: path.join(REPORT, 'svg-drawn.png') });
    const small = await preview(page, 'T5').screenshot({ path: path.join(REPORT, 'preview.png') });
    await page.screenshot({ path: path.join(REPORT, 'owner.png'), fullPage: true });
    const read = { copied, png: decode(png.bytes), svg: decode(drawn), preview: decode(small) };
    const text = svg.bytes.toString('utf8');
    record('export', { same: Object.values(read).every((v) => v === expected), files: [png.name, svg.name], pngSize: pngSize(png.bytes), svgSize: size, svgBytes: svg.bytes.length });
    expect(read).toEqual({ copied: expected, png: expected, svg: expected, preview: expected });
    expect([png.name, svg.name]).toEqual(['dineflow-table-T5-qr.png', 'dineflow-table-T5-qr.svg']);
    expect(png.bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect([pngSize(png.bytes), size]).toEqual([[1000, 1260], [1000, 1260]]);
    expect(text).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
    expect(text).toContain('>Table T5<');
    expect(text).toContain('>Main Hall<');
    expect(text.includes('TEST ONLY')).toBe(mode === 'test');
    expect(text).not.toMatch(/<script|href=|url\(/i);
  });
}

test('@print labels only, one per usable table, at a practical size', async ({ page }) => {
  const owner = await signIn('owner');
  expect((await call(owner, 'PATCH', `/admin/tables/${tableId('T3')}`, { active: false, expectedVersion: version('restaurant_tables', tableId('T3')) })).status).toBe(200);
  await page.addInitScript(() => { window.print = () => { (window as unknown as { printed: number }).printed = ((window as unknown as { printed?: number }).printed ?? 0) + 1; }; });
  await ownerAt(page, 'T5');
  const sheet = page.getByTestId('qr-print-sheet');
  const labels = sheet.getByRole('img', { name: /^QR code for Table/ });
  const jobs: Record<string, unknown> = {};
  for (const [button, wanted] of [
    ['Print all QR codes (7)', ['T1', 'T2', 'T4', 'T5', 'T6', 'T7', 'T8']],
    ['Print this code', ['T5']],
  ] as const) {
    await page.getByRole('button', { name: button }).click();
    await expect(sheet).toBeHidden(); // on screen nothing changes
    await page.emulateMedia({ media: 'print' });
    await expect(labels).toHaveCount(wanted.length);
    await expect(page.locator('#root')).toBeHidden();
    const read: string[] = [];
    for (let i = 0; i < wanted.length; i++) {
      const label = labels.nth(i);
      await expect(label).toHaveAttribute('aria-label', new RegExp(`^QR code for Table ${wanted[i]}, .*test only$`));
      await expect(label.getByText(`Table ${wanted[i]}`, { exact: true })).toBeVisible();
      await expect(label.getByText('TEST ONLY')).toBeVisible();
      read.push(decode(await label.screenshot()) ?? 'unreadable');
      expect((await label.boundingBox())!.width).toBeGreaterThan(295); // about 80 mm at 96 dpi
    }
    expect(read).toEqual(wanted.map((t) => `${BASE}/guest/table/${locator(t)}`));
    const pdf = await page.pdf({ path: path.join(REPORT, `labels-${wanted.length}.pdf`), format: 'A4', preferCSSPageSize: true });
    jobs[button] = { labels: wanted.length, pages: pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length };
    await page.emulateMedia({ media: 'screen' });
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await expect(sheet).toHaveCount(0);
  }
  expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(2);
  record('print', jobs);
  expect(jobs).toEqual({ 'Print all QR codes (7)': { labels: 7, pages: 2 }, 'Print this code': { labels: 1, pages: 1 } });
});

test('@rotate refused during a visit, allowed after it, and the old code dies', async ({ page, browser }) => {
  const waiter = await signIn('waiter');
  const old = locator('T5');
  const visit = await openVisit(waiter, 'T5');
  const guest = await browser.newPage();
  await guest.goto(`${BASE}/guest/table/${old}`);
  await expect(guest.getByText(/Table T5/).first()).toBeVisible();
  await ownerAt(page, 'T5');
  const attempt = async () => {
    await page.getByRole('button', { name: 'Rotate QR' }).click();
    await page.getByLabel('Reason').fill('Sticker was stolen');
    const answer = page.waitForResponse((r) => r.url().endsWith('/rotate-qr'));
    await page.getByRole('button', { name: 'Confirm QR rotation' }).click();
    return (await answer).status();
  };
  const before = state();
  expect(await attempt()).toBe(409);
  await expect(page.getByText(/This table has an active visit/)).toBeVisible();
  await page.screenshot({ path: path.join(REPORT, 'refused.png'), fullPage: true });
  expect(state(), 'a refused rotation writes nothing').toBe(before);
  await guest.reload();
  await expect(guest.getByText(/Table T5/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Keep the current code' }).click();
  expect(state(), 'keeping the code writes nothing').toBe(before);
  await closeVisit(waiter, visit);
  await page.reload();
  await page.getByRole('button', { name: /^T5\b/ }).click();
  expect(await attempt()).toBe(200);
  await expect(page.getByText(/Table T5 has a new QR code. The old one no longer works/)).toBeVisible();
  const now = locator('T5');
  expect(now).not.toBe(old);
  await expect(page.getByText(`${BASE}/guest/table/${now}`)).toBeVisible();
  const read = decode(await preview(page, 'T5').screenshot());
  record('rotate', { newCodeRead: read === `${BASE}/guest/table/${now}`, locatorChanged: now !== old });
  expect(read).toBe(`${BASE}/guest/table/${now}`);
  await guest.reload();
  await expect(guest.getByText(/invalid|disabled|unavailable/i).first()).toBeVisible();
  await guest.goto(read!);
  await expect(guest.getByText(/Table T5/).first()).toBeVisible();
});

test('@states the printed code leads to the right page in every table state', async ({ page, browser }) => {
  const [owner, waiter] = [await signIn('owner'), await signIn('waiter')];
  await ownerAt(page, 'T5');
  const address = decode(await preview(page, 'T5').screenshot())!;
  const guest = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const add = guest.getByRole('button', { name: /^Customize and add / });
  const arrive = async () => {
    await guest.goto(address);
    await expect(guest.getByText(/Table T5/).first()).toBeVisible();
    await expect(guest.getByText('Rasam', { exact: true }).first()).toBeVisible();
  };
  for (const party of [1, 2]) {
    await arrive();
    await expect(add, 'browse only before a visit').toHaveCount(0);
    const visit = await openVisit(waiter, 'T5');
    await arrive();
    await expect(add.first(), `party ${party} can order`).toBeVisible();
    await closeVisit(waiter, visit);
    await arrive();
    await expect(add, 'browse only while cleaning').toHaveCount(0);
    expect((await call(waiter, 'POST', `/staff/tables/${tableId('T5')}/mark-clean`, { expectedVersion: version('restaurant_tables', tableId('T5')) })).status).toBe(200);
  }
  // Checkout: a visit with something on its bill, taken over by the cashier.
  const visit = await openVisit(waiter, 'T5');
  const [item, pricing] = sql(`SELECT id || '|' || pricing_version FROM menu_items WHERE external_key = 'ram-item-rasam'`).split('|');
  expect((await call(waiter, 'POST', `/staff/sessions/${visit}/pos-orders`, { items: [{ menuItemId: item, quantity: 1, expectedPricingVersion: Number(pricing) }] })).status).toBe(201);
  expect((await call(await signIn('cashier'), 'POST', `/billing/sessions/${visit}/begin-checkout`, { expectedVersion: version('dining_sessions', visit) })).status).toBeLessThan(300);
  await arrive();
  await expect(add, 'browse only during checkout').toHaveCount(0);
  expect((await call(owner, 'POST', `/admin/tables/${tableId('T5')}/rotate-qr`, { expectedVersion: version('restaurant_tables', tableId('T5')) })).body.error?.code).toBe('TABLE_HAS_ACTIVE_VISIT');

  // Disabled, on a table without a visit.
  expect((await call(owner, 'PATCH', `/admin/tables/${tableId('T6')}`, { active: false, expectedVersion: version('restaurant_tables', tableId('T6')) })).status).toBe(200);
  await guest.goto(`${BASE}/guest/table/${locator('T6')}`);
  await expect(guest.getByText(/invalid|disabled|unavailable/i).first()).toBeVisible();
  await expect(guest.getByText('Rasam', { exact: true })).toHaveCount(0);
  await page.reload();
  await page.getByRole('button', { name: /^T6\b/ }).click();
  await expect(page.getByText(/This table is disabled and its QR code does not work/)).toBeVisible();
  await expect(preview(page, 'T6')).toHaveCount(0);
});

test('@missing no address means no code, never a guessed one', async ({ page }) => {
  await ownerAt(page, 'T5');
  await expect(page.getByText(/No guest address is configured.*GUEST_PUBLIC_BASE_URL/)).toBeVisible();
  await expect(preview(page, 'T5')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Print all QR codes (0)' })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Copy address|Download/ })).toHaveCount(0);
  expect(await page.locator('body').innerText()).not.toContain('/guest/table/');
  await page.screenshot({ path: path.join(REPORT, 'missing.png'), fullPage: true });
});

test('@reach every action works by keyboard and at every owner width', async ({ page }) => {
  await ownerAt(page, 'T5');
  const names = ['Copy address', 'Download PNG', 'Download SVG', 'Print this code', 'Print all QR codes (8)', 'Rotate QR'];
  const seen: Record<string, number> = {};
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const name of names) {
      const button = page.getByRole('button', { name, exact: true });
      await button.scrollIntoViewIfNeeded();
      await expect(button).toBeInViewport({ ratio: 1 });
      await button.click({ trial: true });
    }
    expect(decode(await preview(page, 'T5').screenshot()), `readable at ${width}`).toBe(`${BASE}/guest/table/${locator('T5')}`);
    seen[width] = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (width === 390) await page.screenshot({ path: path.join(REPORT, 'owner-390.png'), fullPage: true });
  }
  record('reach', { sidewaysScroll: seen });
  expect(Object.values(seen).every((overflow) => overflow <= 0)).toBe(true);
  await page.getByRole('button', { name: 'Copy address' }).focus();
  for (const name of ['Download PNG', 'Download SVG', 'Print this code']) {
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name })).toBeFocused();
  }
  await page.getByRole('button', { name: 'Rotate QR' }).focus();
  await page.keyboard.press('Enter');
  await page.getByLabel('Reason').focus();
  await page.keyboard.type('Sticker was stolen');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Keep the current code' })).toBeFocused();
  const before = state();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Reason')).toHaveCount(0);
  expect(state(), 'keeping the code by keyboard writes nothing').toBe(before);
});
