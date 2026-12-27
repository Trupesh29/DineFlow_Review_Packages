import { writeFileSync } from 'node:fs';
import { chromium, ORIGIN, login, sql, tableQr } from './lib.mjs';

const path = 'F:/DineFlow-Review-Packages/R04_K_20261223T053812Z-codex/decisive-result.json';
const result = { candidate: '469ebadd5271a622ea0c83f8c7517f015b1380f7', startedAt: new Date().toISOString(), checks: [] };
const save = () => writeFileSync(path, JSON.stringify(result, null, 2));
const check = (name, passed, detail) => {
  result.checks.push({ name, passed: Boolean(passed), detail }); save();
  console.log((passed ? 'PASS ' : 'FAIL ') + name + ' ' + JSON.stringify(detail));
  if (!passed) throw new Error('check failed: ' + name);
};
let browser;
try {
  const waiter = await login('waiter@ramanam.demo');
  const tableId = sql("SELECT id FROM restaurant_tables WHERE table_number='T1';");
  const opened = await waiter.post('/staff/sessions', { tableId, guestCount: 2, primaryWaiterId: waiter.user.id }, crypto.randomUUID());
  check('owned visit opened', opened.status === 201, { status: opened.status });
  const sid = opened.json.id;
  const counts = () => ({
    orders: Number(sql("SELECT count(*) FROM orders WHERE session_id='" + sid + "';")),
    quantity: Number(sql("SELECT coalesce(sum(i.quantity),0) FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.session_id='" + sid + "';")),
    tasks: Number(sql("SELECT count(*) FROM kitchen_tasks k JOIN order_items i ON i.id=k.order_item_id JOIN orders o ON o.id=i.order_id WHERE o.session_id='" + sid + "';")),
    billQuantity: Number(sql("SELECT coalesce(sum(bi.quantity),0) FROM bill_items bi JOIN bills b ON b.id=bi.bill_id WHERE b.session_id='" + sid + "' AND bi.voided_at IS NULL;")),
    subtotalMinor: Number(sql("SELECT coalesce((SELECT subtotal_minor FROM bills WHERE session_id='" + sid + "'),0);")),
    payments: Number(sql("SELECT count(*) FROM payments p JOIN bills b ON b.id=p.bill_id WHERE b.session_id='" + sid + "';")),
    audit: Number(sql("SELECT count(*) FROM audit_logs a JOIN orders o ON o.id::text=a.target_id::text WHERE o.session_id='" + sid + "' AND a.action IN ('guest.order.submitted','guest.order.initial_submitted');")),
    outbox: Number(sql("SELECT count(*) FROM event_outbox x JOIN operational_events e ON e.id=x.event_id JOIN orders o ON o.id::text=e.aggregate_id::text WHERE o.session_id='" + sid + "' AND e.event_type='order.submitted';")),
  });
  browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  const pageErrors = [];
  page.on('pageerror', e => pageErrors.push(String(e.message).slice(0, 200)));
  await page.goto(ORIGIN + '/guest/table/' + tableQr('T1'));
  const addDosa = async () => {
    await page.getByRole('button', { name: /^Menu( \(\d+\))?$/ }).click();
    await page.getByRole('button', { name: 'Customize and add Plain Dosa', exact: true }).first().click();
    await page.getByRole('button', { name: /Add to order/ }).click();
  };
  const send = () => page.getByRole('button', { name: /Submit order/ });
  await addDosa();
  await page.getByRole('button', { name: /View cart/ }).click();
  const first = page.waitForResponse(r => r.url().endsWith('/guest/orders/initial') && r.request().method() === 'POST');
  await send().click();
  const initial = await (await first).json();
  check('initial order pending', Boolean(initial.order?.id), { status: initial.order?.decisionStatus });
  const acceptedInitial = await waiter.post('/staff/orders/' + initial.order.id + '/accept', { expectedVersion: initial.order.version, verifyGuestCredentialId: initial.credentialId, correlationRef: initial.correlationRef });
  check('initial order accepted', acceptedInitial.status === 200, { status: acceptedInitial.status });
  await page.reload();
  await page.getByText(/Verified table access active/).waitFor({ state: 'visible' });
  await addDosa();
  await page.getByRole('button', { name: /View cart/ }).click();
  let firstKey = null, laterKey = null, firstQty = null, laterQty = null, lost = null;
  let resolveLost;
  const captured = new Promise(resolve => { resolveLost = resolve; });
  await page.route('**/api/v1/guest/orders', async route => {
    if (route.request().method() !== 'POST') return route.fallback();
    if (lost) {
      laterKey = route.request().headers()['idempotency-key'];
      laterQty = route.request().postDataJSON().items[0].quantity;
      return route.fallback();
    }
    firstKey = route.request().headers()['idempotency-key'];
    firstQty = route.request().postDataJSON().items[0].quantity;
    const response = await route.fetch();
    lost = { status: response.status(), body: await response.json() };
    resolveLost();
    return route.abort('failed');
  });
  await send().click();
  await captured;
  check('lost answer followed committed order', lost.status === 201, { status: lost.status, firstQty });
  const acceptedLost = await waiter.post('/staff/orders/' + lost.body.id + '/accept', { expectedVersion: lost.body.version });
  check('staff accepted unanswered order', acceptedLost.status === 200, { status: acceptedLost.status });
  await page.getByRole('button', { name: 'Check earlier order' }).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Increase quantity of Plain Dosa' }).click();
  const before = counts();
  check('changed cart cannot submit yet', (await send().count()) === 0 && before.orders === 2 && before.billQuantity === 2 && before.subtotalMinor === 26000 && before.payments === 0, before);
  await page.screenshot({ path: 'F:/DineFlow-Review-Packages/R04_K_20261223T053812Z-codex/notice-before-check.png' });
  const response = page.waitForResponse(r => r.url().endsWith('/guest/orders/reconcile') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Check earlier order' }).click();
  const reconciledResponse = await response;
  const reconciled = await reconciledResponse.json();
  await page.getByText(/Your earlier order was received/).waitFor({ state: 'visible' });
  const qty = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('dineflow-guest-cart-v1')).state.cartsByScope).flat().map(x => x.quantity));
  const afterCheck = counts();
  check('reconciliation reports committed and leaves one unsent item', reconciledResponse.status() === 200 && reconciled.outcome === 'COMMITTED' && qty.join() === '1' && afterCheck.orders === 2 && afterCheck.subtotalMinor === 26000 && (await send().count()) === 0, { status: reconciledResponse.status(), outcome: reconciled.outcome, qty, afterCheck });
  await page.screenshot({ path: 'F:/DineFlow-Review-Packages/R04_K_20261223T053812Z-codex/notice-after-check.png' });
  await page.getByRole('button', { name: 'Yes, order these too' }).click();
  const thirdResponse = page.waitForResponse(r => r.url().endsWith('/guest/orders') && r.request().method() === 'POST');
  await send().click();
  const third = await thirdResponse;
  const extra = await third.json();
  check('explicit additional order is distinct and one line', third.status() === 201 && extra.id !== lost.body.id && laterKey !== firstKey && firstQty === 1 && laterQty === 1, { status: third.status(), sameKey: laterKey === firstKey, firstQty, laterQty });
  const acceptedExtra = await waiter.post('/staff/orders/' + extra.id + '/accept', { expectedVersion: extra.version });
  check('intentional extra accepted', acceptedExtra.status === 200, { status: acceptedExtra.status });
  const final = counts();
  check('exact finance, kitchen and event deltas', final.orders === 3 && final.quantity === 3 && final.tasks === 3 && final.billQuantity === 3 && final.subtotalMinor === 39000 && final.payments === 0 && final.audit === 3 && final.outbox === 3, final);
  check('no page exception', pageErrors.length === 0, pageErrors);
  result.completedAt = new Date().toISOString();
  result.acceptance = 'PASS_FOCUSED_PATH';
  save();
} catch (error) {
  result.completedAt = new Date().toISOString();
  result.error = String(error?.stack ?? error);
  result.acceptance = 'FAIL';
  save();
  console.error(result.error);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
}
