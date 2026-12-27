// Real-browser checks of the two guest defects against a real API, sockets and cookies on the owned
// disposable runtime. Delays are explicit holds released by the script, never timers.
// Usage: node verify-guest.mjs <label> <section...>
import { writeFileSync } from 'node:fs';
import { chromium, EVID, ORIGIN, API, Actor, login, sql, tableQr, staffLoginUI } from './lib.mjs';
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


// Everything an order submission writes, for one visit.
const counts = (sessionId) => ({
  orders: Number(sql(`SELECT count(*) FROM orders WHERE session_id='${sessionId}';`)),
  lines: Number(sql(`SELECT count(*) FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.session_id='${sessionId}';`)),
  qty: Number(sql(`SELECT coalesce(sum(i.quantity),0) FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.session_id='${sessionId}';`)),
  tasks: Number(sql(`SELECT count(*) FROM kitchen_tasks k JOIN order_items i ON i.id=k.order_item_id JOIN orders o ON o.id=i.order_id WHERE o.session_id='${sessionId}';`)),
  billQty: Number(sql(`SELECT coalesce(sum(bi.quantity),0) FROM bill_items bi JOIN bills b ON b.id=bi.bill_id WHERE b.session_id='${sessionId}';`)),
  subtotal: Number(sql(`SELECT subtotal_minor FROM bills WHERE session_id='${sessionId}';`) || 0),
  audit: Number(sql(`SELECT count(*) FROM audit_logs a JOIN orders o ON o.id::text=a.target_id::text WHERE o.session_id='${sessionId}' AND a.action IN ('guest.order.submitted','guest.order.initial_submitted');`)),
  outbox: Number(sql(`SELECT count(*) FROM event_outbox x JOIN operational_events e ON e.id=x.event_id JOIN orders o ON o.id::text=e.aggregate_id::text WHERE o.session_id='${sessionId}' AND e.event_type='order.submitted';`)),
});
const dosaQty = async (page) => Object.values(await page.evaluate(() => JSON.parse(localStorage.getItem('dineflow-guest-cart-v1') ?? '{"state":{"cartsByScope":{}}}').state.cartsByScope)).flat().map((l) => l.quantity).join();
const stored = (page) => page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('dineflow-guest-submission')).map(([, v]) => JSON.parse(v)));
const sendBtn = (page) => page.getByRole('button', { name: /Submit order/ });
const openCartDrawer = async (page) => {
  if (!(await page.getByRole('dialog').isVisible().catch(() => false))) await page.getByRole('button', { name: /View cart|Review order/ }).click();
};
const closeDrawer = (page) => page.getByRole('button', { name: 'Close cart' }).click();
const press = async (page, name) => page.getByRole('button', { name, exact: true }).click();
async function sendCart(page) {
  await openCartDrawer(page);
  await until(async () => sendBtn(page).isEnabled());
  await sendBtn(page).click();
}
/** Lets the server commit the next order POST, then drops the answer. */
async function loseAnswer(page, path) {
  const lost = {};
  await page.route(`**${path}`, async (route) => {
    if (route.request().method() !== 'POST' || lost.status) return route.fallback();
    const response = await route.fetch();
    Object.assign(lost, { status: response.status(), body: await response.json() });
    return route.abort();
  });
  return lost;
}
/** A guest browser whose first Dosa order staff accepted. */
async function approvedGuest(t) {
  const session = await openTable(t);
  const g = await guestPage();
  await goTable(g.page, t);
  await addDosa(g.page);
  const first = g.page.waitForResponse((r) => r.url().endsWith('/guest/orders/initial') && r.request().method() === 'POST');
  await sendCart(g.page);
  const initial = await (await first).json();
  await waiter.post(`/staff/orders/${initial.order.id}/accept`, { expectedVersion: initial.order.version, verifyGuestCredentialId: initial.credentialId, correlationRef: initial.correlationRef });
  await until(async () => g.page.getByText(/Verified table access/i).first().isVisible());
  return { session, ...g };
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

  // Codex R04-I-01: an accepted initial Dosa; one more is committed but its answer is lost and staff
  // accept it; the guest then raises the unchanged cart line from 1 to 2 and tries to send.
  async edited() {
    const session = await openTable('T3');
    const { ctx, page } = await guestPage();
    await goTable(page, 'T3');
    await addDosa(page);
    const first = page.waitForResponse((r) => r.url().endsWith('/guest/orders/initial') && r.request().method() === 'POST');
    await page.getByRole('button', { name: /View cart/ }).click();
    const send = page.getByRole('button', { name: /Submit order/ });
    await until(async () => send.isEnabled());
    await send.click();
    const initial = await (await first).json();
    await waiter.post(`/staff/orders/${initial.order.id}/accept`, { expectedVersion: initial.order.version, verifyGuestCredentialId: initial.credentialId, correlationRef: initial.correlationRef });
    await until(async () => page.getByText(/Verified table access/i).first().isVisible());

    const q = (query) => sql(query);
    const counts = () => ({
      orders: Number(q(`SELECT count(*) FROM orders WHERE session_id='${session.id}';`)),
      orderQty: Number(q(`SELECT coalesce(sum(i.quantity),0) FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.session_id='${session.id}';`)),
      tasks: Number(q(`SELECT count(*) FROM kitchen_tasks k JOIN order_items i ON i.id=k.order_item_id JOIN orders o ON o.id=i.order_id WHERE o.session_id='${session.id}';`)),
      billQty: Number(q(`SELECT coalesce(sum(bi.quantity),0) FROM bill_items bi JOIN bills b ON b.id=bi.bill_id WHERE b.session_id='${session.id}';`)),
      subtotal: Number(q(`SELECT subtotal_minor FROM bills WHERE session_id='${session.id}';`) || 0),
      audit: Number(q(`SELECT count(*) FROM audit_logs a JOIN orders o ON o.id::text=a.target_id::text WHERE o.session_id='${session.id}' AND a.action IN ('guest.order.submitted','guest.order.initial_submitted');`)),
      outbox: Number(q(`SELECT count(*) FROM event_outbox x JOIN operational_events e ON e.id=x.event_id JOIN orders o ON o.id::text=e.aggregate_id::text WHERE o.session_id='${session.id}' AND e.event_type='order.submitted';`)),
    });

    await addDosa(page);
    let lost = null;
    await page.route('**/api/v1/guest/orders', async (route) => {
      if (route.request().method() !== 'POST' || lost) return route.fallback();
      const response = await route.fetch();
      lost = { status: response.status(), order: await response.json() };
      return route.abort();
    });
    await page.getByRole('button', { name: /View cart/ }).click();
    await until(async () => send.isEnabled());
    await send.click();
    await until(async () => lost);
    await waiter.post(`/staff/orders/${lost.order.id}/accept`, { expectedVersion: lost.order.version });
    check('edited', 'server committed the order whose answer was lost', lost.status === 201 && counts().orders === 2, counts());

    await page.getByRole('button', { name: 'Increase quantity of Plain Dosa' }).click();
    const sendNow = await until(async () => send.isEnabled(), 3000);
    if (sendNow) {
      const sent = page.waitForResponse((r) => r.url().endsWith('/api/v1/guest/orders') && r.request().method() === 'POST');
      await send.click();
      const order = await (await sent).json();
      await waiter.post(`/staff/orders/${order.id}/accept`, { expectedVersion: order.version });
    }
    const afterEdit = counts();
    check('edited', 'the edited cart is not sent before the earlier order is settled', !sendNow && afterEdit.orders === 2, afterEdit);
    check('edited', 'no quantity is billed beyond the two orders sent', afterEdit.billQty === 2 && afterEdit.subtotal === 26000, afterEdit);
    if (sendNow) return ctx.close();

    await page.screenshot({ path: `${EVID}/edited-unresolved.png` });
    await page.getByRole('button', { name: 'Check earlier order' }).click();
    const told = await until(async () => page.getByText(/Your earlier order was received/).isVisible());
    const remaining = Object.values(await page.evaluate(() => JSON.parse(localStorage.getItem('dineflow-guest-cart-v1')).state.cartsByScope)).flat().map((l) => l.quantity);
    check('edited', 'guest is shown the received order and only the extra Dosa stays', told && remaining.join() === '1', { told, remaining });
    check('edited', 'nothing is sent without a decision', !(await send.isVisible().catch(() => false)) && counts().orders === 2, counts());
    await page.screenshot({ path: `${EVID}/edited-confirmed.png` });
    await page.getByRole('button', { name: 'Yes, order these too' }).click();
    await until(async () => send.isEnabled());
    const third = page.waitForResponse((r) => r.url().endsWith('/api/v1/guest/orders') && r.request().method() === 'POST');
    await send.click();
    const extra = await (await third).json();
    await waiter.post(`/staff/orders/${extra.id}/accept`, { expectedVersion: extra.version });
    const final = counts();
    check('edited', 'three orders, three Dosas, three tasks, subtotal exactly 39000', final.orders === 3 && final.orderQty === 3 && final.tasks === 3 && final.billQty === 3 && final.subtotal === 39000, final);
    check('edited', 'one audit and one outbox record per guest order', final.audit === 3 && final.outbox === 3, final);
    check('edited', 'no page errors', page.pageErrors.length === 0, page.pageErrors);
    await ctx.close();
  },

  // The first order's answer is lost; after a reload the guest wants one more.
  async initialEdited() {
    const session = await openTable('T4');
    const { ctx, page } = await guestPage();
    await goTable(page, 'T4');
    await addDosa(page);
    const lost = await loseAnswer(page, '/api/v1/guest/orders/initial');
    await sendCart(page);
    await until(async () => lost.status);
    await page.reload();
    await openCartDrawer(page);
    await press(page, 'Increase quantity of Plain Dosa');
    check('initialEdited', 'no send button while the first order is unsettled', !(await sendBtn(page).isVisible()) && counts(session.id).orders === 1, counts(session.id));
    await press(page, 'Check earlier order');
    const told = await until(async () => page.getByText(/Your earlier order was received/).isVisible());
    const signedIn = (await ctx.cookies()).some((c) => c.name === 'df_guest_session');
    check('initialEdited', 'received order shown, phone signed back in, one Dosa left', told && signedIn && (await dosaQty(page)) === '1', { told, signedIn, cart: await dosaQty(page) });
    await press(page, 'Yes, order these too');
    await sendCart(page);
    await until(async () => counts(session.id).orders === 2);
    const c = counts(session.id);
    check('initialEdited', 'two orders, two Dosas, one record each', c.orders === 2 && c.qty === 2 && c.lines === 2 && c.audit === 2 && c.outbox === 2, c);
    await ctx.close();
  },

  async closure() {
    const g = await approvedGuest('T5');
    await addDosa(g.page);
    const lost = await loseAnswer(g.page, '/api/v1/guest/orders');
    await sendCart(g.page);
    await until(async () => lost.status);
    const saved = await g.ctx.storageState();
    await g.ctx.close();
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState: saved });
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    await goTable(page, 'T5');
    await openCartDrawer(page);
    await press(page, 'Increase quantity of Plain Dosa');
    check('closure', 'after the browser was closed the edited cart is still blocked', !(await sendBtn(page).isVisible()) && counts(g.session.id).orders === 2, counts(g.session.id));
    await press(page, 'Check earlier order');
    await until(async () => page.getByText(/Your earlier order was received/).isVisible());
    await press(page, 'Remove them');
    const c = counts(g.session.id);
    check('closure', 'dropping the extra leaves exactly the two sent orders', (await dosaQty(page)) === '' && c.orders === 2 && c.qty === 2, c);
    await ctx.close();
  },

  async tabs() {
    const g = await approvedGuest('T6');
    const a = g.page;
    await addDosa(a);
    let release;
    const gate = new Promise((r) => { release = r; });
    let held = 0;
    await a.route('**/api/v1/guest/orders', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      held += 1;
      await gate;
      return route.continue();
    });
    const b = await g.ctx.newPage();
    b.setDefaultTimeout(15000);
    await goTable(b, 'T6');
    await sendCart(a);
    await until(async () => held === 1);
    await openCartDrawer(b);
    await press(b, 'Increase quantity of Plain Dosa');
    check('tabs', 'second tab cannot send a changed cart while the first is sending', !(await sendBtn(b).isVisible()), await stored(b));
    await press(b, 'Check earlier order');
    const busy = await until(async () => b.getByText(/another tab/i).isVisible());
    check('tabs', 'second tab cannot settle an order that is still being sent', busy, { busy });
    release();
    await until(async () => counts(g.session.id).orders === 2);
    const only = await until(async () => (await dosaQty(b)) === '1');
    const c = counts(g.session.id);
    check('tabs', 'both tabs end with one extra order and only the unsent Dosa', only && c.orders === 2 && c.qty === 2, { c, cart: await dosaQty(b) });

    // Both tabs press Submit at once on the same cart.
    await a.unroute('**/api/v1/guest/orders');
    await openCartDrawer(a);
    await openCartDrawer(b);
    await until(async () => (await sendBtn(a).isEnabled()) && (await sendBtn(b).isEnabled()));
    await Promise.all([sendBtn(a).click().catch(() => {}), sendBtn(b).click().catch(() => {})]);
    await until(async () => counts(g.session.id).orders === 3);
    await until(async () => (await dosaQty(a)) === '' && (await dosaQty(b)) === '');
    const after = counts(g.session.id);
    check('tabs', 'simultaneous submits create exactly one order', after.orders === 3 && after.qty === 3, after);
    await g.ctx.close();
  },

  async never() {
    const g = await approvedGuest('T7');
    await addDosa(g.page);
    let attempts = 0;
    const keys = [];
    await g.page.route('**/api/v1/guest/orders', async (route) => {
      if (route.request().method() !== 'POST' || attempts >= 3) return route.fallback();
      attempts += 1;
      keys.push((await route.request().allHeaders())['idempotency-key']);
      return route.abort();
    });
    for (let i = 1; i <= 3; i += 1) {
      await sendCart(g.page);
      await until(async () => attempts === i && sendBtn(g.page).isEnabled());
    }
    check('never', 'repeated retries reuse one key and create nothing', new Set(keys).size === 1 && counts(g.session.id).orders === 1, { keys: new Set(keys).size });
    await press(g.page, 'Increase quantity of Plain Dosa');
    await press(g.page, 'Check earlier order');
    const told = await until(async () => g.page.getByText(/was not received/).isVisible());
    check('never', 'guest is told it never arrived and keeps the edited cart', told && (await dosaQty(g.page)) === '2' && counts(g.session.id).orders === 1, { told });
    const late = await g.page.evaluate(async ({ key, sessionId, qr }) => {
      const csrf = document.cookie.split('; ').find((c) => c.startsWith('df_guest_csrf='))?.split('=')[1] ?? '';
      const item = JSON.parse(localStorage.getItem('dineflow-guest-cart-v1')).state.cartsByScope[`${qr}::${sessionId}`][0];
      const r = await fetch('/api/v1/guest/orders', { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': csrf, 'idempotency-key': key },
        body: JSON.stringify({ qrId: qr, observedSessionId: sessionId, items: [{ menuItemId: item.menuItemId, variantId: null, modifierOptionIds: [], quantity: 1, instructions: null, expectedPricingVersion: item.pricingVersion }] }) });
      return { status: r.status, code: (await r.json()).error?.code };
    }, { key: keys[0], sessionId: g.session.id, qr: tableQr('T7') });
    check('never', 'the original request arriving late is refused', late.status === 409 && late.code === 'SUBMISSION_VOIDED' && counts(g.session.id).orders === 1, late);
    await sendCart(g.page);
    await until(async () => counts(g.session.id).orders === 2);
    const c = counts(g.session.id);
    check('never', 'the intended order is then placed once', c.orders === 2 && c.qty === 3, c);
    await g.ctx.close();
  },

  async lostExpiry() {
    const g = await approvedGuest('T2');
    await addDosa(g.page);
    const lost = await loseAnswer(g.page, '/api/v1/guest/orders');
    await sendCart(g.page);
    await until(async () => lost.status);
    sql(`UPDATE guest_credentials SET expires_at = NOW() - interval '1 minute' WHERE session_id='${g.session.id}';`);
    await g.ctx.clearCookies();
    await g.page.reload();
    await until(async () => (await lines(g.page)) === 0, 8000);
    const records = await stored(g.page);
    await openCartDrawer(g.page);
    const warned = await g.page.getByText(/ask a member of staff/i).isVisible();
    check('lostExpiry', 'expired credential: dishes dropped, guest told to ask staff', warned && records.length === 1 && records[0].state === 'UNVERIFIABLE' && records[0].lines.length === 0, records);
    await g.ctx.close();
  },

  async lostTurnover() {
    const session = await openTable('T1');
    const { ctx, page } = await guestPage();
    await goTable(page, 'T1');
    await addDosa(page);
    const lost = await loseAnswer(page, '/api/v1/guest/orders/initial');
    await sendCart(page);
    await until(async () => lost.status);
    await waiter.post(`/staff/orders/${lost.body.order.id}/reject`, { expectedVersion: 1, reason: 'turnover check' });
    const detail = (await waiter.get(`/staff/sessions/${session.id}`)).json;
    const closed = await waiter.post(`/staff/sessions/${session.id}/close`, { departureConfirmed: true, expectedVersion: detail.version }, crypto.randomUUID());
    const version = Number(sql(`SELECT version FROM restaurant_tables WHERE table_number='T1';`));
    await waiter.post(`/staff/tables/${tableId('T1')}/mark-clean`, { expectedVersion: version }, crypto.randomUUID());
    const next = await openTable('T1');
    await page.reload();
    await page.getByRole('button', { name: 'Customize and add Plain Dosa', exact: true }).first().waitFor();
    const noBar = !(await page.getByRole('button', { name: 'Review order' }).isVisible());
    await addDosa(page);
    await sendCart(page);
    await until(async () => counts(next.id).orders === 1);
    check('lostTurnover', 'the next visit is not blocked or shown the previous one', closed.status < 300 && noBar && counts(next.id).orders === 1 && counts(next.id).qty === 1, { closed: closed.status, noBar, next: counts(next.id) });
    await ctx.close();
  },

  // Staff POS: the answer is lost, the waiter leaves the POS tab and enters the dishes again.
  async pos() {
    const session = await openTable('T3');
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    await staffLoginUI(page, 'waiter@ramanam.demo');
    const openPos = async () => {
      await page.getByRole('button', { name: /^POS\b/ }).click();
      await page.getByRole('combobox', { name: /Active table/ }).selectOption(session.id);
    };
    const add = async () => {
      await page.getByRole('button', { name: 'Add Plain Dosa to POS order' }).click();
      const dialog = page.getByRole('dialog');
      if (await dialog.isVisible().catch(() => false)) await dialog.getByRole('button', { name: 'Add to order' }).click();
    };
    const confirm = page.getByRole('button', { name: /Confirm & send to kitchen/ });
    await openPos();
    await add();
    const lost = await loseAnswer(page, `/api/v1/staff/sessions/${session.id}/pos-orders`);
    await until(async () => confirm.isEnabled());
    await confirm.click();
    await until(async () => lost.status);
    await page.getByRole('button', { name: /^Live floor/ }).click();
    await openPos();
    await add();
    await page.getByRole('button', { name: '+', exact: true }).click();
    check('pos', 'a re-entered, larger order is blocked until the earlier one is checked', (await confirm.isDisabled()) && counts(session.id).orders === 1, counts(session.id));
    await press(page, 'Check earlier order');
    await until(async () => page.getByText(/was received and is with the kitchen/).isVisible());
    await press(page, 'Send these too');
    await until(async () => confirm.isEnabled());
    await confirm.click();
    await until(async () => counts(session.id).orders === 2);
    const c = counts(session.id);
    check('pos', 'two Dosas billed once each, subtotal 26000', c.orders === 2 && c.qty === 2 && c.tasks === 2 && c.billQty === 2 && c.subtotal === 26000, c);
    await page.screenshot({ path: `${EVID}/pos-settled.png` });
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
