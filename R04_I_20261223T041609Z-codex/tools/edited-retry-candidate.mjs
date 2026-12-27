import { writeFileSync } from 'node:fs';
import { chromium, ORIGIN, login, sql, tableQr } from './lib2.mjs';

const out = 'F:/DineFlow-Review-Packages/R04_I_20261223T041609Z-codex/edited-retry-candidate-result.json';
const result = { candidate: '08d8c29645e43e13444621644b77205d09763489', startedAt: new Date().toISOString(), steps: [] };
const record = (name, detail) => { result.steps.push({ name, detail }); writeFileSync(out, JSON.stringify(result, null, 2)); console.log(JSON.stringify({ name, detail })); };
let browser;
try {
  const waiter = await login('waiter@ramanam.demo');
  const tableId = sql("SELECT id FROM restaurant_tables WHERE table_number='T1';");
  const opened = await waiter.post('/staff/sessions', { tableId, guestCount: 2, primaryWaiterId: waiter.user.id }, crypto.randomUUID());
  if (opened.status !== 201) throw new Error('open table status ' + opened.status);
  const sessionId = opened.json.id;
  record('opened', { status: opened.status, sessionId });
  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  await page.goto(ORIGIN + '/guest/table/' + tableQr('T1'));
  const addDosa = async () => {
    await page.getByRole('button', { name: /^Menu( \(\d+\))?$/ }).click();
    await page.getByRole('button', { name: 'Customize and add Plain Dosa', exact: true }).first().click();
    await page.getByRole('button', { name: /Add to order/ }).click();
  };
  await addDosa();
  await page.getByRole('button', { name: /View cart/ }).click();
  const initialResponse = page.waitForResponse(r => r.url().endsWith('/guest/orders/initial') && r.request().method() === 'POST');
  await page.getByRole('button', { name: /Submit order/ }).click();
  const init = await (await initialResponse).json();
  record('initial', { orderId: init.order.id, status: init.order.decisionStatus });
  const acceptedInitial = await waiter.post('/staff/orders/' + init.order.id + '/accept', { expectedVersion: init.order.version, verifyGuestCredentialId: init.credentialId, correlationRef: init.correlationRef });
  if (acceptedInitial.status !== 200) throw new Error('accept initial status ' + acceptedInitial.status);
  await page.reload();
  await page.getByText(/Verified table access active/).waitFor({ state: 'visible' });
  await addDosa();
  await page.getByRole('button', { name: /View cart/ }).click();
  let resolveFirst;
  const firstCaptured = new Promise(resolve => { resolveFirst = resolve; });
  let captured = null; let firstKey = null; let secondKey = null; let firstQty = null; let secondQty = null;
  await page.route('**/api/v1/guest/orders', async route => {
    if (route.request().method() !== 'POST') return route.fallback(); if (captured) { secondKey = route.request().headers()['idempotency-key']; secondQty = route.request().postDataJSON().items[0].quantity; return route.fallback(); } firstKey = route.request().headers()['idempotency-key']; firstQty = route.request().postDataJSON().items[0].quantity;
    const response = await route.fetch();
    captured = { status: response.status(), body: await response.json() };
    resolveFirst();
    await route.abort('failed');
  });
  await page.getByRole('button', { name: /Submit order/ }).click();
  await firstCaptured;
  record('lostCommittedResponse', { httpStatus: captured.status, orderId: captured.body.id, version: captured.body.version });
  if (captured.status !== 201) throw new Error('first additional status ' + captured.status);
  const acceptedFirst = await waiter.post('/staff/orders/' + captured.body.id + '/accept', { expectedVersion: captured.body.version });
  if (acceptedFirst.status !== 200) throw new Error('accept first additional status ' + acceptedFirst.status);
  record('staffAcceptedLostOrder', { status: acceptedFirst.status, orderId: captured.body.id });
  await page.getByRole('button', { name: 'Increase quantity of Plain Dosa' }).click();
  const retryResponse = page.waitForResponse(r => r.url().endsWith('/guest/orders') && r.request().method() === 'POST');
  await page.getByRole('button', { name: /Submit order/ }).click();
  const retry = await retryResponse;
  const retried = await retry.json();
  record('editedRetry', { httpStatus: retry.status(), orderId: retried.id, version: retried.version, errorCode: retried.error?.code, sameKey: firstKey === secondKey, firstQty, secondQty });
  if (retry.status() !== 201) throw new Error('edited retry status ' + retry.status());
  const acceptedRetry = await waiter.post('/staff/orders/' + retried.id + '/accept', { expectedVersion: retried.version });
  if (acceptedRetry.status !== 200) throw new Error('accept edited retry status ' + acceptedRetry.status);
  const detail = JSON.parse(sql("SELECT json_build_object('orders',(SELECT count(*) FROM orders WHERE session_id='" + sessionId + "'), 'orderQuantity',(SELECT coalesce(sum(oi.quantity),0) FROM orders o JOIN order_items oi ON oi.order_id=o.id WHERE o.session_id='" + sessionId + "'), 'tasks',(SELECT count(*) FROM kitchen_tasks kt JOIN order_items oi ON oi.id=kt.order_item_id JOIN orders o ON o.id=oi.order_id WHERE o.session_id='" + sessionId + "'), 'billQuantity',(SELECT coalesce(sum(bi.quantity),0) FROM bills b JOIN bill_items bi ON bi.bill_id=b.id WHERE b.session_id='" + sessionId + "' AND bi.voided_at IS NULL), 'billSubtotalMinor',(SELECT subtotal_minor::text FROM bills WHERE session_id='" + sessionId + "'))::text;"));
  record('finalRows', detail);
  result.completedAt = new Date().toISOString();
  result.duplicateOrderConfirmed = captured.body.id !== retried.id && detail.orders === 3 && Number(detail.orderQuantity) === 4 && Number(detail.billQuantity) === 4;
  writeFileSync(out, JSON.stringify(result, null, 2));
  console.log('duplicateOrderConfirmed=' + result.duplicateOrderConfirmed);
} catch (error) {
  result.error = String(error?.stack ?? error);
  result.completedAt = new Date().toISOString();
  writeFileSync(out, JSON.stringify(result, null, 2));
  console.error(result.error);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
}



