// Real-browser checks of the two guest defects against a real API, sockets and cookies on the owned
// disposable runtime. Delays are explicit holds released by the script, never timers.
// Usage: node verify-guest.mjs <label> <section...>
import { writeFileSync } from 'node:fs';
import { chromium, EVID, ORIGIN, API, Actor, login, sql, tableQr } from './lib.mjs';
import { guestVisit } from './flows.mjs';

const [label, ...sections] = process.argv.slice(2);
const results = {};
let failed = 0;
function check(section, name, ok, detail) {
  (results[section] ??= []).push({ name, ok: Boolean(ok), detail });
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} [${section}] ${name}${detail === undefined ? '' : ` :: ${JSON.stringify(detail)}`}`);
}
const until = async (fn, ms = 15000) => {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn().catch(() => false);
    if (v) return v;
    if (Date.now() > end) return false;
    await new Promise((r) => setTimeout(r, 100));
  }
};

const waiter = await login('waiter@ramanam.demo');
const tableId = (t) => sql(`SELECT id FROM restaurant_tables WHERE table_number='${t}';`);
const openTable = async (t) => {
  const r = await waiter.post('/staff/sessions', { tableId: tableId(t), guestCount: 2, primaryWaiterId: waiter.user.id }, crypto.randomUUID());
  if (r.status !== 201) throw new Error(`open ${t}: ${r.status} ${JSON.stringify(r.json)}`);
  return r.json;
};

const browser = await chromium.launch();
async function guestPage() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  page.pageErrors = [];
  page.on('pageerror', (e) => page.pageErrors.push(String(e.message).slice(0, 200)));
  return { ctx, page };
}
const cart = (page) => page.evaluate(() => {
  const raw = localStorage.getItem('dineflow-guest-cart-v1');
  const scopes = raw ? JSON.parse(raw).state.cartsByScope : {};
  return Object.fromEntries(Object.entries(scopes).map(([k, v]) => [k, v.length]));
});
const lines = async (page) => Object.values(await cart(page)).reduce((a, b) => a + b, 0);
const tab = (page, name) => page.getByRole('button', { name: new RegExp(`^${name}( \\(\\d+\\))?$`) }).click();
async function addDosa(page) {
  await tab(page, 'Menu');
  await page.getByRole('button', { name: 'Customize and add Plain Dosa', exact: true }).first().click();
  await page.getByRole('button', { name: /Add to order/ }).click();
}
const goTable = (page, t) => page.goto(`${ORIGIN}/guest/table/${tableQr(t)}`);
const refocus = (page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

/** Holds matching requests. `snapshot` answers are computed by the server before being held. */
async function hold(page, url, { method = 'GET', snapshot = true, count = 1, answer } = {}) {
  const held = [];
  let taken = 0;
  await page.route(url, async (route) => {
    if (route.request().method() !== method || taken >= count) return route.fallback();
    taken += 1;
    const early = snapshot && !answer ? await route.fetch() : null;
    let release;
    const gate = new Promise((r) => { release = r; });
    held.push({ release, headers: await route.request().allHeaders() });
    await gate;
    if (answer) return route.fulfill(await answer(held[0].headers));
    return early ? route.fulfill({ response: early }) : route.continue();
  });
  return {
    arrived: () => until(async () => held.length >= 1),
    release: () => held.forEach((h) => h.release()),
    held,
  };
}

async function submitAndAccept(page) {
  await page.getByRole('button', { name: /View cart/ }).click();
  const submit = page.getByRole('button', { name: /Submit order/ });
  await until(async () => submit.isEnabled());
  const response = page.waitForResponse((r) => r.url().endsWith('/guest/orders/initial'));
  await submit.click();
  return (await response).json();
}
const accept = async (init) => {
  const r = await waiter.post(`/staff/orders/${init.order.id}/accept`, { expectedVersion: init.order.version, verifyGuestCredentialId: init.credentialId, correlationRef: init.correlationRef });
  if (r.status !== 200) throw new Error(`accept ${r.status} ${JSON.stringify(r.json)}`);
};
const verified = (page) => until(async () => {
  await tab(page, 'Orders');
  return page.getByText(/You can track orders and submit additional orders/).isVisible();
});
async function signedInGuest(t) {
  const session = await openTable(t);
  const { ctx, page } = await guestPage();
  await goTable(page, t);
  await addDosa(page);
  const init = await submitAndAccept(page);
  await accept(init);
  if (!(await verified(page))) throw new Error(`guest at ${t} was not promoted`);
  return { session, ctx, page, init };
}

const run = {
  async init() {
    await openTable('T1');
    const { ctx, page } = await guestPage();
    const first = await hold(page, '**/api/v1/guest/session');
    await goTable(page, 'T1');
    await first.arrived();
    await addDosa(page);
    const answered = page.waitForResponse((r) => r.url().endsWith('/guest/session'));
    first.release();
    const status = (await answered).status();
    await page.getByRole('button', { name: /View cart/ }).waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
    check('init', 'late first-visit 401 keeps the cart', status === 401 && (await lines(page)) === 1, { status, lines: await lines(page) });
    const reread = page.waitForResponse((r) => r.url().endsWith('/guest/session'));
    await refocus(page);
    await reread;
    check('init', 'tab return keeps the cart', (await lines(page)) === 1, { lines: await lines(page) });
    const reloaded = page.waitForResponse((r) => r.url().endsWith('/guest/session'));
    await page.reload();
    await reloaded;
    check('init', 'reload keeps the cart', (await lines(page)) === 1, { lines: await lines(page) });
    check('init', 'no page errors', page.pageErrors.length === 0, page.pageErrors);
    await ctx.close();
  },

  async promotion() {
    await openTable('T2');
    const { ctx, page } = await guestPage();
    await goTable(page, 'T2');
    await addDosa(page);
    const init = await submitAndAccept(page);
    await addDosa(page); // unsent second round, must survive promotion
    const before = (await ctx.cookies()).map((c) => `${c.name}=${c.value}`).join('; ');
    // A read that left with the provisional cookie and is answered after the server swapped it.
    const orders = await hold(page, '**/api/v1/guest/orders', {
      answer: async () => {
        const r = await fetch(`${API}/guest/orders`, { headers: { cookie: before } });
        return { status: r.status, contentType: 'application/json', body: await r.text() };
      },
    });
    const promoted = page.waitForResponse((r) => r.url().endsWith('/guest/session/promote'));
    await accept(init);
    await orders.arrived();
    const promoteStatus = (await promoted).status();
    const stale = page.waitForResponse((r) => r.url().endsWith('/guest/orders') && r.status() === 401);
    orders.release();
    const staleStatus = (await stale).status();
    const isVerified = await verified(page);
    check('promotion', 'old-cookie 401 after rotation keeps the unsent cart', promoteStatus === 200 && staleStatus === 401 && isVerified && (await lines(page)) === 1, { promoteStatus, staleStatus, isVerified, lines: await lines(page) });
    check('promotion', 'exactly one order exists', sql(`SELECT count(*) FROM orders o JOIN dining_sessions s ON s.id=o.session_id WHERE s.table_id='${tableId('T2')}';`) === '1');
    await ctx.close();
  },

  async requests() {
    const { session, ctx, page } = await signedInGuest('T3');
    await page.goto('about:blank'); // so the held read is the reloaded page's first one
    const first = await hold(page, '**/api/v1/guest/service-requests'); // snapshot: empty list
    await goTable(page, 'T3');
    await tab(page, 'Service');
    await first.arrived();
    await page.getByText('Request water', { exact: true }).waitFor();
    const posted = page.waitForResponse((r) => r.url().endsWith('/guest/service-requests') && r.request().method() === 'POST');
    await page.getByText('Request water', { exact: true }).locator('xpath=../..').getByRole('button').dblclick();
    await posted;
    const shown = await until(async () => page.getByText('Requested', { exact: true }).isVisible(), 5000);
    check('requests', 'new request visible while the first read is still held', shown);
    first.release();
    await page.waitForLoadState('networkidle');
    check('requests', 'older answer does not hide it', await page.getByText('Requested', { exact: true }).isVisible());
    const count = sql(`SELECT count(*) FROM service_requests WHERE session_id='${session.id}';`);
    check('requests', 'double click created one request', count === '1', { count });
    await ctx.close();
  },

  async reconnect() {
    const session = await openTable('T4');
    const { ctx, page } = await guestPage();
    let down = false;
    let socket = null;
    await page.routeWebSocket(/socket\.io/, (ws) => {
      if (down) return ws.close();
      socket = ws;
      ws.connectToServer();
    });
    await page.route('**/socket.io/**', (route) => (down ? route.abort() : route.fallback()));
    await goTable(page, 'T4');
    await addDosa(page);
    await accept(await submitAndAccept(page));
    await verified(page);
    await tab(page, 'Service');
    await page.getByText('Request water', { exact: true }).locator('xpath=../..').getByRole('button').click();
    await page.getByText('Requested', { exact: true }).waitFor();
    down = true;
    await socket.close();
    const [id, version] = sql(`SELECT id||'|'||version FROM service_requests WHERE session_id='${session.id}';`).split('|');
    const ack = await waiter.post(`/service/requests/${id}/acknowledge`, { expectedVersion: Number(version) });
    check('reconnect', 'still shows the old state while disconnected', await page.getByText('Requested', { exact: true }).isVisible(), { ack: ack.status });
    down = false;
    const caughtUp = await until(async () => page.getByText('Acknowledged', { exact: true }).isVisible());
    check('reconnect', 'reconnect brings the acknowledged state', ack.status < 300 && caughtUp);
    await ctx.close();
  },

  async duplicates() {
    const visit = await guestVisit('T5', waiter);
    const water = () => visit.guest.post('/guest/service-requests', { requestType: 'WATER' }, crypto.randomUUID());
    const both = await Promise.all([water(), water(), water()]);
    const statuses = both.map((r) => r.status).sort();
    const count = sql(`SELECT count(*) FROM service_requests WHERE session_id='${visit.session.id}';`);
    check('duplicates', 'three concurrent water requests create one', count === '1' && statuses.filter((s) => s === 201).length === 1, { statuses, count });
    const key = crypto.randomUUID();
    const a = await visit.guest.post('/guest/service-requests', { requestType: 'NAPKINS' }, key);
    const b = await visit.guest.post('/guest/service-requests', { requestType: 'NAPKINS' }, key);
    check('duplicates', 'replayed request key returns the same request', a.json?.id && a.json.id === b.json?.id, { a: a.status, b: b.status });
    const [itemId, v] = sql(`SELECT id||'|'||pricing_version FROM menu_items WHERE name='Plain Dosa';`).split('|');
    const orderKey = crypto.randomUUID();
    const sessionOrders = () => sql(`SELECT count(*) FROM orders WHERE session_id='${visit.session.id}';`);
    const before = Number(sessionOrders());
    const send = () => visit.guest.post('/guest/orders', { qrId: visit.qrId, observedSessionId: visit.session.id, items: [{ menuItemId: itemId, quantity: 1, expectedPricingVersion: Number(v) }] }, orderKey);
    const o = await Promise.all([send(), send()]);
    const after = Number(sessionOrders());
    check('duplicates', 'concurrent submissions with one key create one order', after - before === 1, { before, after });
    check('duplicates', 'both concurrent submissions get the same created order', o.every((r) => r.status === 201) && o[0].json.id === o[1].json.id, { statuses: o.map((r) => r.status) });
  },

  async revocation() {
    const { session, ctx, page } = await signedInGuest('T6');
    await addDosa(page);
    const cookie = (await ctx.cookies()).map((c) => `${c.name}=${c.value}`).join('; ');
    const detail = (await waiter.get(`/staff/sessions/${session.id}`)).json;
    const cred = detail.guestCredentials.find((c) => c.status === 'APPROVED');
    const r = await waiter.post(`/staff/sessions/${session.id}/revoke-guest`, { credentialId: cred.id, reason: 'guest left', expectedVersion: cred.version });
    const cleared = await until(async () => (await lines(page)) === 0);
    check('revocation', 'live revocation clears the cart', r.status === 200 && cleared, { status: r.status });
    await tab(page, 'Orders');
    check('revocation', 'no private orders remain on screen', (await page.getByText(/You can track orders and submit additional orders/).count()) === 0);
    await page.reload();
    await page.getByRole('button', { name: 'Customize and add Plain Dosa', exact: true }).first().waitFor();
    check('revocation', 'cart stays empty after reload', (await lines(page)) === 0);
    const old = await fetch(`${API}/guest/orders`, { headers: { cookie } });
    check('revocation', 'old credential is refused by the server', old.status === 401, { status: old.status });
    await ctx.close();
  },

  async expiry() {
    const { session, ctx, page } = await signedInGuest('T7');
    await addDosa(page);
    sql(`UPDATE guest_credentials SET expires_at = NOW() - interval '1 minute' WHERE session_id='${session.id}';`);
    await ctx.clearCookies(); // an expired cookie is not sent at all
    const answered = page.waitForResponse((r) => r.url().endsWith('/guest/session'));
    await page.reload();
    const status = (await answered).status();
    const cleared = await until(async () => (await lines(page)) === 0, 5000);
    check('expiry', 'reload after the cookie expired clears the cart', status === 401 && cleared, { status });
    await ctx.close();
  },

  // The server commits the first order but the browser never sees the answer or its cookie.
  async lost() {
    const session = await openTable('T1');
    const { ctx, page } = await guestPage();
    await goTable(page, 'T1');
    await addDosa(page);
    let dropped = null;
    await page.route('**/api/v1/guest/orders/initial', async (route) => {
      if (dropped !== null) return route.fallback();
      const headers = await route.request().allHeaders();
      const r = await fetch(`${API}/guest/orders/initial`, {
        method: 'POST',
        headers: Object.fromEntries(Object.entries(headers).filter(([k]) => ['content-type', 'cookie', 'x-csrf-token', 'idempotency-key', 'origin'].includes(k))),
        body: route.request().postData(),
      });
      dropped = r.status;
      return route.abort();
    });
    const openCart = async () => {
      await page.getByRole('button', { name: /View cart/ }).click();
      const submit = page.getByRole('button', { name: /Submit order/ });
      await until(async () => submit.isEnabled());
      await submit.click();
    };
    const orderCount = () => sql(`SELECT count(*) FROM orders WHERE session_id='${session.id}';`);
    await openCart();
    const failedOnce = await until(async () => page.getByText('Failed to fetch').isVisible());
    check('lost', 'server committed while the browser saw a failure', failedOnce && dropped === 201 && orderCount() === '1', { dropped, orders: orderCount() });
    await page.reload();
    await openCart();
    const signedIn = await until(async () => page.getByText(/ORD-/).first().isVisible());
    check('lost', 'retry after reload recovers the same single order', signedIn && orderCount() === '1', { signedIn, orders: orderCount() });
    check('lost', 'cart is emptied once the order is known', (await lines(page)) === 0);
    await ctx.close();
  },

  async legacy() {
    await openTable('T2');
    const { ctx, page } = await guestPage();
    await goTable(page, 'T2');
    await addDosa(page);
    // Rewrite the stored cart as the previous release left it, then load the page again.
    await page.evaluate(() => {
      const state = JSON.parse(localStorage.getItem('dineflow-guest-cart-v1')).state;
      localStorage.setItem('dineflow-guest-cart-v1', JSON.stringify({ state: { cartsByScope: state.cartsByScope }, version: 0 }));
    });
    const answered = page.waitForResponse((r) => r.url().endsWith('/guest/session'));
    await page.reload();
    await answered;
    check('legacy', 'a previous-release cart is dropped without a credential', await until(async () => (await lines(page)) === 0, 5000), { lines: await lines(page) });
    await addDosa(page);
    const again = page.waitForResponse((r) => r.url().endsWith('/guest/session'));
    await page.reload();
    await again;
    check('legacy', 'a new first-visit cart survives the same answer', (await lines(page)) === 1, { lines: await lines(page) });
    await ctx.close();
  },

  async turnover() {
    const session = await openTable('T8');
    const { ctx, page } = await guestPage();
    await goTable(page, 'T8');
    await addDosa(page);
    const detail = (await waiter.get(`/staff/sessions/${session.id}`)).json;
    const closed = await waiter.post(`/staff/sessions/${session.id}/close`, { departureConfirmed: true, expectedVersion: detail.version }, crypto.randomUUID());
    const tableVersion = Number(sql(`SELECT version FROM restaurant_tables WHERE table_number='T8';`));
    const clean = await waiter.post(`/staff/tables/${tableId('T8')}/mark-clean`, { expectedVersion: tableVersion }, crypto.randomUUID());
    const next = await openTable('T8');
    await page.reload();
    const gone = await until(async () => (await lines(page)) === 0, 8000);
    check('turnover', 'previous visit cart is dropped after turnover', [closed.status, clean.status].every((s) => s < 300) && next.id !== session.id && gone, { closed: closed.status, clean: clean.status, cart: await cart(page) });
    await ctx.close();
  },
};

for (const s of sections) {
  try { await run[s](); } catch (e) { check(s, 'section completed', false, String(e.message).slice(0, 300)); }
}
await browser.close();
writeFileSync(`${EVID}/guest-${label}.json`, JSON.stringify({ label, failed, results }, null, 2));
console.log(JSON.stringify({ label, failed }));
process.exit(failed ? 1 : 0);
