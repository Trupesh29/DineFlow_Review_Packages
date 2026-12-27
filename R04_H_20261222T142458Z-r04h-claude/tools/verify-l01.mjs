// R04-H runtime verification of L01 (billing request lifecycle) and FIN-01 (NO_CHARGE) against the
// built correction candidate in the owned fixture, including the cashier UI resolution path.
import { writeFileSync } from 'node:fs';
import { chromium, EVID, expect, loadResults, log, login, newPage, ORIGIN, record, shot, staffLoginUI } from './lib.mjs';
import { financial, guestVisit, serveAll } from './flows.mjs';

loadResults();
const failures = [];
const waiter = await login('waiter@ramanam.demo');
const kitchen = await login('kitchen@ramanam.demo');
const dosaChef = await login('kitchen-dosa@ramanam.demo');
const cashier = await login('cashier@ramanam.demo');
const manager = await login('manager@ramanam.demo');
const crew = { kitchen, dosaChef, waiter };

// ---- L01 on T1 ----
log('L01: T1 fixture visit');
const v = await guestVisit('T1', waiter);
const water = await v.guest.post('/guest/service-requests', { requestType: 'WATER' }, crypto.randomUUID());
await serveAll(v.session.id, crew);
await waiter.post(`/service/requests/${water.json.id}/complete`, { expectedVersion: water.json.version });
const billReq = await v.guest.post('/guest/service-requests', { requestType: 'BILL' }, crypto.randomUUID());
expect(billReq.status === 201, `guest BILL request 201 (got ${billReq.status})`, failures);
const ack = await waiter.post(`/service/requests/${billReq.json.id}/acknowledge`, { expectedVersion: billReq.json.version });
expect(ack.status === 201, `acknowledge 201 (got ${ack.status})`, failures);

const detail = (await cashier.get(`/billing/bills/${v.session.billId}`)).json;
record('L01', 'preResolutionDetail', { sessionStatus: detail.sessionStatus, billStatus: detail.status, totalMinor: detail.totalMinor, billRequestStatus: detail.billRequestStatus, canFinalize: detail.canFinalize, canBeginCheckout: detail.canBeginCheckout, blockers: detail.blockers.map((b) => b.code) });
expect(detail.canFinalize === false && detail.canBeginCheckout === true, 'canFinalize false / canBeginCheckout true with ACKNOWLEDGED BILL', failures);

const before = financial(v.session.id);
const fin = await cashier.post(`/billing/bills/${v.session.billId}/finalize`, { expectedVersion: detail.version }, crypto.randomUUID());
const after = financial(v.session.id);
record('L01', 'directFinalize', { status: fin.status, code: fin.json?.error?.code, requestId: fin.json?.error?.requestId, blockers: fin.json?.error?.details?.blockers?.map((b) => b.code), before: JSON.parse(before), after: JSON.parse(after), unchanged: before === after });
expect(fin.status === 409 && fin.json?.error?.code === 'BILL_REQUEST_REQUIRES_CHECKOUT', 'direct finalize denied with BILL_REQUEST_REQUIRES_CHECKOUT', failures);
expect(before === after, 'direct finalize made zero DB mutations (bill/revisions/payments/requests/audit/events)', failures);

const sessV = Number(JSON.parse(after).session.split('/v')[1]);
const close = await manager.post(`/staff/sessions/${v.session.id}/close`, { departureConfirmed: true, outcome: 'UNPAID_EXCEPTION', reason: 'R04-H blocker probe', expectedVersion: sessV });
record('L01', 'closeWhileRequestActive', { status: close.status, code: close.json?.error?.code, message: close.json?.error?.message, details: close.json?.error?.details });
expect(close.status === 409 && close.json?.error?.details?.blockers?.[0]?.byType?.BILL === 1, 'close names ACTIVE_SERVICE_REQUESTS BILL:1', failures);

// Cashier UI: blocker shown, no Finalize button, Begin checkout resolves, then Finalize.
const browser = await chromium.launch();
const { ctx, page, consoleErrors } = await newPage(browser, { width: 1440, height: 900, label: 'cashier' });
await staffLoginUI(page, 'cashier@ramanam.demo');
await page.getByRole('button', { name: /Table T1/ }).first().click();
await page.getByText('Cannot finalize yet').waitFor({ timeout: 15000 });
const blockerText = await page.getByText(/guest bill request must be completed with Begin checkout/i).isVisible();
const finalizeVisibleBefore = await page.getByRole('button', { name: 'Finalize bill' }).count();
await shot(page, 'l01-cashier-blocked-1440');
expect(blockerText && finalizeVisibleBefore === 0, 'UI shows BILL request blocker and hides Finalize', failures);
await page.getByRole('button', { name: 'Begin checkout' }).click();
await page.getByRole('button', { name: 'Finalize bill' }).waitFor({ timeout: 15000 });
await shot(page, 'l01-cashier-after-begin-1440');
await page.getByRole('button', { name: 'Finalize bill' }).click();
await page.getByText(/Bill finalized/i).first().waitFor({ timeout: 15000 });
await shot(page, 'l01-cashier-finalized-1440');
record('L01', 'uiPath', { blockerText, finalizeVisibleBefore, beganCheckout: true, finalized: true });

const finalized = (await cashier.get(`/billing/bills/${v.session.billId}`)).json;
const settle = await cashier.post(`/billing/bills/${v.session.billId}/settle`, { billRevisionId: finalized.currentRevisionId, method: 'CASH', amountMinor: '19950', cashTenderMinor: '20000', outcome: 'CONFIRMED' }, crypto.randomUUID());
expect(settle.status === 201, `settle 19950 (got ${settle.status})`, failures);
const dup = await cashier.post(`/billing/bills/${v.session.billId}/settle`, { billRevisionId: finalized.currentRevisionId, method: 'CASH', amountMinor: '19950', cashTenderMinor: '20000', outcome: 'CONFIRMED' }, crypto.randomUUID());
expect(dup.status === 409, 'duplicate settlement denied', failures);
const s2 = Number(JSON.parse(financial(v.session.id)).session.split('/v')[1]);
const closeOk = await waiter.post(`/staff/sessions/${v.session.id}/close`, { departureConfirmed: true, outcome: 'SETTLED', expectedVersion: s2 });
expect(closeOk.status === 200 && closeOk.json.tableOperationalStatus === 'CLEANING', 'close SETTLED -> CLEANING', failures);
const tv = await waiter.get('/staff/floor');
const t1 = tv.json.tables.find((t) => t.tableNumber === 'T1');
const clean = await waiter.post(`/staff/tables/${t1.id}/mark-clean`, { expectedVersion: t1.version });
expect(clean.status === 200 && clean.json.operationalStatus === 'AVAILABLE', 'mark-clean -> AVAILABLE', failures);
const oldGuest = await v.guest.get('/guest/bill');
expect(oldGuest.status === 401, 'old guest credential denied after turnover', failures);
record('L01', 'final', { settle: settle.status, duplicateSettle: dup.status, dupCode: dup.json?.error?.code, close: closeOk.status, table: clean.json?.operationalStatus, oldGuestBill: oldGuest.status, financial: JSON.parse(financial(v.session.id)) });

// ---- FIN-01 on T2 (zero value NO_CHARGE) ----
log('FIN-01: T2 fixture visit');
const z = await guestVisit('T2', waiter);
const dosaTask = (await import('./lib.mjs')).sql(`SELECT oi.id||'|'||kt.version FROM order_items oi JOIN orders o ON o.id=oi.order_id JOIN kitchen_tasks kt ON kt.order_item_id=oi.id JOIN menu_items m ON m.id=oi.menu_item_id WHERE o.session_id='${z.session.id}' AND m.name='Plain Dosa';`).split('|');
const cancel = await waiter.post(`/staff/order-items/${dosaTask[0]}/cancel`, { reason: 'Guest changed order', expectedVersion: Number(dosaTask[1]) });
expect(cancel.status === 200, `queued cancel 13000 (got ${cancel.status})`, failures);
await serveAll(z.session.id, crew);
const zd = (await manager.get(`/billing/bills/${z.session.billId}`)).json;
const neer = zd.items.find((i) => i.descriptionSnapshot.startsWith('Neer Mor') && !i.voidedAt);
const waive = await manager.post(`/billing/bills/${z.session.billId}/adjustments`, { billItemId: neer.id, adjustmentType: 'SERVED_WAIVER', reason: 'Service recovery waiver', expectedVersion: zd.version }, crypto.randomUUID());
expect(waive.status === 201, `waiver 6000 (got ${waive.status})`, failures);
const zero = (await cashier.get(`/billing/bills/${z.session.billId}`)).json;
expect(zero.totalMinor === '0' && zero.cgstMinor === '0' && zero.sgstMinor === '0' && zero.subtotalMinor === '19000', 'zero tax / zero payable', failures);
const zFin = await cashier.post(`/billing/bills/${z.session.billId}/finalize`, { expectedVersion: zero.version }, crypto.randomUUID());
const zPay = await cashier.post(`/billing/bills/${z.session.billId}/settle`, { billRevisionId: crypto.randomUUID(), method: 'CASH', amountMinor: '1', cashTenderMinor: '1' }, crypto.randomUUID());
const zSess = Number(JSON.parse(financial(z.session.id)).session.split('/v')[1]);
const zNoDep = await waiter.post(`/staff/sessions/${z.session.id}/close`, { departureConfirmed: false, outcome: 'NO_CHARGE', expectedVersion: zSess });
const zClose = await waiter.post(`/staff/sessions/${z.session.id}/close`, { departureConfirmed: true, outcome: 'NO_CHARGE', expectedVersion: zSess });
const tz = (await waiter.get('/staff/floor')).json.tables.find((t) => t.tableNumber === 'T2');
const zClean = await waiter.post(`/staff/tables/${tz.id}/mark-clean`, { expectedVersion: tz.version });
const zOld = await z.guest.get('/guest/bill');
record('FIN-01', 'result', { finalize: [zFin.status, zFin.json?.error?.code], payment: [zPay.status, zPay.json?.error?.code], closeWithoutDeparture: zNoDep.status, close: [zClose.status, zClose.json?.closureOutcome], table: zClean.json?.operationalStatus, oldGuestBill: zOld.status, financial: JSON.parse(financial(z.session.id)) });
expect(zFin.status === 409 && zPay.status === 409 && zNoDep.status === 400 && zClose.status === 200 && zClean.json?.operationalStatus === 'AVAILABLE' && zOld.status === 401, 'FIN-01 NO_CHARGE lifecycle', failures);

record('L01', 'consoleErrors', consoleErrors);
await ctx.close();
await browser.close();
record('L01', 'failures', failures);
writeFileSync(`${EVID}/l01-done.txt`, failures.length ? `FAIL ${failures.length}` : 'PASS');
log(`L01/FIN-01 done: ${failures.length ? failures.join('; ') : 'PASS'}`);
process.exit(failures.length ? 1 : 0);
