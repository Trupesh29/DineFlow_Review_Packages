// R04_I_CLAUDE independent decisive probe: lost committed answer + edited cart (1 -> 2 Plain Dosa).
// Written by the independent reviewer. Real browser (390x844), real API and DB on the owned runtime.
// Response loss: Playwright route lets the real request reach the server and commit, then aborts the
// browser's copy of the answer. Whole-database deltas are captured at every decision point.
import { writeFileSync } from 'node:fs';
import { chromium, ORIGIN, login, sql, tableQr, EVID } from './lib.mjs';

const OUT = 'F:/DineFlow-Review-Packages/R04_I_CLAUDE_20261223T060253Z-independent/evidence/decisive-independent.json';
const result = { candidate: '469ebadd5271a622ea0c83f8c7517f015b1380f7', startedAt: new Date().toISOString(), checks: [], snapshots: {} };
const save = () => writeFileSync(OUT, JSON.stringify(result, null, 2));
let failed = 0;
const check = (name, ok, detail) => {
  result.checks.push({ name, passed: Boolean(ok), detail });
  if (!ok) failed += 1;
  save();
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${JSON.stringify(detail)}`);
};
const TABLES = ['orders', 'order_items', 'kitchen_tasks', 'bills', 'bill_items', 'bill_revisions', 'payments', 'receipts',
  'audit_logs', 'operational_events', 'event_outbox', 'idempotency_records', 'guest_credentials', 'dining_sessions'];
const globalCounts = () => Object.fromEntries(TABLES.map((t) => [t, Number(sql(`SELECT count(*) FROM ${t};`))]));
const delta = (a, b) => Object.fromEntries(TABLES.map((t) => [t, b[t] - a[t]]).filter(([, d]) => d !== 0));

let browser;
try {
  const waiter = await login('waiter@ramanam.demo');
  const tableId = sql("SELECT id FROM restaurant_tables WHERE table_number='T1';");
  const opened = await waiter.post('/staff/sessions', { tableId, guestCount: 2, primaryWaiterId: waiter.user.id }, crypto.randomUUID());
  check('owned visit opened on T1', opened.status === 201, { status: opened.status });
  const sid = opened.json.id;
  const visit = () => ({
    orders: Number(sql(`SELECT count(*) FROM orders WHERE session_id='${sid}';`)),
    perOrderQty: sql(`SELECT string_agg(q::text, ',' ORDER BY s) FROM (SELECT o.submitted_at s, sum(i.quantity) q FROM orders o JOIN order_items i ON i.order_id=o.id WHERE o.session_id='${sid}' GROUP BY o.id, o.submitted_at) x;`),
    dosas: Number(sql(`SELECT coalesce(sum(i.quantity),0) FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.session_id='${sid}' AND i.name_snapshot='Plain Dosa';`)),
    tasks: Number(sql(`SELECT count(*) FROM kitchen_tasks k JOIN order_items i ON i.id=k.order_item_id JOIN orders o ON o.id=i.order_id WHERE o.session_id='${sid}';`)),
    billQty: Number(sql(`SELECT coalesce(sum(bi.quantity),0) FROM bill_items bi JOIN bills b ON b.id=bi.bill_id WHERE b.session_id='${sid}' AND bi.voided_at IS NULL;`)),
    subtotalMinor: Number(sql(`SELECT coalesce((SELECT subtotal_minor FROM bills WHERE session_id='${sid}'),0);`)),
    payments: Number(sql(`SELECT count(*) FROM payments p JOIN bills b ON b.id=p.bill_id WHERE b.session_id='${sid}';`)),
    voidedKeys: Number(sql(`SELECT count(*) FROM idempotency_records WHERE request_hash='VOIDED';`)),
  });

  browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e.message).slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200)); });
  const posts = [];
  page.on('request', (r) => { if (r.method() === 'POST' && /\/guest\/orders/.test(r.url())) posts.push({ path: new URL(r.url()).pathname, key: r.headers()['idempotency-key'] ?? null, body: r.postData() }); });

  await page.goto(`${ORIGIN}/guest/table/${tableQr('T1')}`);
  const addDosa = async () => {
    await page.getByRole('button', { name: /^Menu( \(\d+\))?$/ }).click();
    await page.getByRole('button', { name: 'Customize and add Plain Dosa', exact: true }).first().click();
    await page.getByRole('button', { name: /Add to order/ }).click();
  };
  const submitBtn = () => page.getByRole('button', { name: /Submit order/ });

  // 1. Initial Plain Dosa, accepted.
  await addDosa();
  await page.getByRole('button', { name: /View cart/ }).click();
  const firstResp = page.waitForResponse((r) => r.url().endsWith('/guest/orders/initial') && r.request().method() === 'POST');
  await submitBtn().click();
  const initial = await (await firstResp).json();
  const acc1 = await waiter.post(`/staff/orders/${initial.order.id}/accept`, { expectedVersion: initial.order.version, verifyGuestCredentialId: initial.credentialId, correlationRef: initial.correlationRef });
  check('initial Plain Dosa accepted', acc1.status === 200, { status: acc1.status, displayNumber: initial.order.displayNumber });
  await page.reload();
  await page.getByText(/Verified table access active/).waitFor({ state: 'visible' });

  // 2. One more Dosa: server commits, the browser never sees the answer.
  await addDosa();
  await page.getByRole('button', { name: /View cart/ }).click();
  let lost = null;
  let release;
  const lostSeen = new Promise((r) => { release = r; });
  await page.route('**/api/v1/guest/orders', async (route) => {
    if (route.request().method() !== 'POST' || lost) return route.fallback();
    const response = await route.fetch();
    lost = { status: response.status(), body: await response.json(), key: route.request().headers()['idempotency-key'] };
    release();
    return route.abort('failed');
  });
  await submitBtn().click();
  await lostSeen;
  await page.unroute('**/api/v1/guest/orders');
  check('second order committed but its answer was lost', lost.status === 201, { status: lost.status, displayNumber: lost.body.displayNumber });
  const acc2 = await waiter.post(`/staff/orders/${lost.body.id}/accept`, { expectedVersion: lost.body.version });
  check('staff accepted the unanswered order', acc2.status === 200, { status: acc2.status });

  // 3. Edit cart 1 -> 2. No Submit; Check earlier order is required.
  await page.getByRole('button', { name: 'Check earlier order' }).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Increase quantity of Plain Dosa' }).click();
  const gBefore = globalCounts();
  const vBefore = visit();
  result.snapshots.beforeCheck = { global: gBefore, visit: vBefore };
  const warning = page.getByRole('status').filter({ hasText: 'We could not confirm your earlier order' });
  const warnText = (await warning.count()) ? await warning.first().innerText() : null;
  check('edited cart: Submit absent, Check earlier order shown, warning in role=status',
    (await submitBtn().count()) === 0 && (await page.getByRole('button', { name: 'Check earlier order' }).isVisible()) && /Your cart has changed since/.test(warnText ?? ''),
    { submitButtons: await submitBtn().count(), warnText });
  check('before confirmation: 2 orders, 2 Dosas, 26000 paise', vBefore.orders === 2 && vBefore.dosas === 2 && vBefore.billQty === 2 && vBefore.subtotalMinor === 26000 && vBefore.payments === 0, vBefore);
  await page.screenshot({ path: `${EVID}/independent-before-check.png` });

  // Pressing Enter on the focused button (keyboard path), not a mouse click.
  const recResp = page.waitForResponse((r) => r.url().endsWith('/guest/orders/reconcile') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Check earlier order' }).focus();
  await page.keyboard.press('Enter');
  const rec = await recResp;
  const recBody = await rec.json();
  await page.getByText(/Your earlier order was received/).waitFor({ state: 'visible' });
  const gAfterCheck = globalCounts();
  const vAfterCheck = visit();
  result.snapshots.afterCheck = { global: gAfterCheck, visit: vAfterCheck, delta: delta(gBefore, gAfterCheck) };
  const notice = await page.getByRole('status').filter({ hasText: 'Your earlier order was received' }).first().innerText();
  const cartQty = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('dineflow-guest-cart-v1')).state.cartsByScope).flat().map((x) => x.quantity));
  check('check reports COMMITTED with the original order number and lines', rec.status() === 200 && recBody.outcome === 'COMMITTED' && recBody.order?.id === lost.body.id && notice.includes(lost.body.displayNumber) && /1 × Plain Dosa/.test(notice),
    { status: rec.status(), outcome: recBody.outcome, sameOrder: recBody.order?.id === lost.body.id, notice });
  check('check made no mutation anywhere in the database', Object.keys(delta(gBefore, gAfterCheck)).length === 0, delta(gBefore, gAfterCheck));
  check('cart now holds only the 1 unsent Dosa; Submit still absent; explicit question shown',
    cartQty.join() === '1' && (await submitBtn().count()) === 0 && (await page.getByRole('button', { name: 'Yes, order these too' }).isVisible()) && (await page.getByRole('button', { name: 'Remove them' }).isVisible()),
    { cartQty, submitButtons: await submitBtn().count() });
  await page.screenshot({ path: `${EVID}/independent-after-check.png` });

  // 4. Explicit Yes, then Submit: exactly one new order of one Dosa under a new key.
  await page.getByRole('button', { name: 'Yes, order these too' }).click();
  const thirdResp = page.waitForResponse((r) => r.url().endsWith('/guest/orders') && r.request().method() === 'POST');
  await submitBtn().click();
  const third = await thirdResp;
  const extra = await third.json();
  const thirdPost = posts.filter((p) => p.path.endsWith('/guest/orders')).at(-1);
  check('explicit extra order: new key, one line of quantity 1', third.status() === 201 && thirdPost.key !== lost.key && JSON.parse(thirdPost.body).items.length === 1 && JSON.parse(thirdPost.body).items[0].quantity === 1,
    { status: third.status(), sameKeyAsLost: thirdPost.key === lost.key, items: JSON.parse(thirdPost.body).items.map((i) => i.quantity) });
  const acc3 = await waiter.post(`/staff/orders/${extra.id}/accept`, { expectedVersion: extra.version });
  const gFinal = globalCounts();
  const vFinal = visit();
  const d = delta(gBefore, gFinal);
  result.snapshots.final = { global: gFinal, visit: vFinal, deltaFromBeforeCheck: d };
  check('after confirmation: 3 orders, 3 Dosas, 3 tasks, 39000 paise, no payment', acc3.status === 200 && vFinal.orders === 3 && vFinal.dosas === 3 && vFinal.tasks === 3 && vFinal.billQty === 3 && vFinal.subtotalMinor === 39000 && vFinal.payments === 0, vFinal);
  check('no fourth Dosa and no 52000 subtotal', vFinal.dosas !== 4 && vFinal.subtotalMinor !== 52000, { dosas: vFinal.dosas, subtotal: vFinal.subtotalMinor });
  check('global delta of the confirmed extra is exactly one order, line, task and bill line', d.orders === 1 && d.order_items === 1 && d.kitchen_tasks === 1 && d.bill_items === 1 && !d.payments && !d.receipts && !d.dining_sessions && !d.guest_credentials, d);
  check('order POSTs: initial, lost, extra only (no silent resend)', posts.filter((p) => /\/guest\/orders(\/initial)?$/.test(p.path)).length === 3, posts.map((p) => p.path));
  check('no page exceptions or console errors', pageErrors.length === 0 && consoleErrors.filter((e) => !/Failed to load resource|ERR_FAILED/.test(e)).length === 0, { pageErrors, consoleErrors });
  await ctx.close();
} catch (error) {
  failed += 1;
  result.error = String(error?.stack ?? error);
  console.error(result.error);
} finally {
  if (browser) await browser.close();
  result.completedAt = new Date().toISOString();
  result.acceptance = failed ? 'FAIL' : 'PASS_DECISIVE_PATH';
  save();
  process.exitCode = failed ? 1 : 0;
}
