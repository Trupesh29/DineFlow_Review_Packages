import { requiredProbeSetting } from './probe-settings.mjs';
import { execFileSync, execSync, spawn, spawnSync } from 'node:child_process';
import { closeSync, mkdirSync, openSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { buildRunId, provisionOwnedDisposableDatabase, ResourceRegistry, toDbSuffix } from '../../../../scripts/verification/harness-lib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const { io } = createRequire(path.join(root, 'apps/api/package.json'))('socket.io-client');
const runId = buildRunId();
const db = `dineflow_verify_m2fa_${toDbSuffix(runId)}`.slice(0, 48);
const url = `postgresql://dineflow_test:${encodeURIComponent(requiredProbeSetting('M2F_PROBE_DATABASE_PASSWORD'))}@127.0.0.1:5435/${db}?schema=public`;
const env = { ...process.env, DATABASE_URL: url, DEMO_SEED_ENABLED: 'true', DINEFLOW_DATASET: 'ramanam', DEMO_STAFF_PASSWORD: (process.env.DEMO_STAFF_PASSWORD ?? (() => { throw new Error('DEMO_STAFF_PASSWORD is required'); })()) };
const base = 'http://127.0.0.1:3043/api/v1';
const dir = path.join(root, 'docs/milestones/M2F_FINAL_ACCEPTANCE/evidence', runId);
const registry = new ResourceRegistry(runId);
const observations = {};
function assert(ok, message) { if (!ok) throw new Error(message); }
function sql(query, allowFailure = false) {
  const r = spawnSync('docker', ['exec', 'dineflow-postgres-test', 'psql', '-U', 'dineflow_test', '-d', db, '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-c', query], { encoding: 'utf8' });
  if (allowFailure) return { code: r.status, stdout: r.stdout?.trim(), stderr: r.stderr?.trim() };
  if (r.status !== 0) throw new Error(`SQL failed: ${r.stderr || r.error}`);
  return r.stdout.trim();
}
const q = (s) => `'${String(s).replaceAll("'", "''")}'`;
async function request(route, actor, body, extra = {}) {
  const res = await fetch(base + route, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { connection: 'close', ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...(actor ? { cookie: actor.cookie, 'x-csrf-token': actor.csrf } : {}), ...extra },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }).catch((e) => { throw new Error(`${route}: ${e.message}; ${e.cause?.message ?? ''}`); });
  const data = await res.json();
  return { status: res.status, data, cookies: res.headers.getSetCookie?.() ?? [] };
}
function cookie(cookies, name) {
  return cookies.map((x) => x.split(';')[0]).find((x) => x.startsWith(name + '=')) ?? '';
}
async function login(role) {
  const r = await request('/auth/login', null, { login: `${role}@ramanam.demo`, password: env.DEMO_STAFF_PASSWORD });
  assert(r.status === 200, `Login ${role}: ${r.status}`);
  return { cookie: cookie(r.cookies, 'df_staff_session'), csrf: r.data.csrfToken };
}
async function main() {
  mkdirSync(dir, { recursive: true });
  let error = null;
  try {
    // Refuse to attach to any existing listener.
    const net = await import('node:net');
    const server = net.createServer();
    await new Promise((resolve, reject) => server.once('error', reject).listen(3043, '127.0.0.1', resolve));
    await new Promise((resolve) => server.close(resolve));
    provisionOwnedDisposableDatabase({ registry, container: 'dineflow-postgres-test', user: 'dineflow_test', dbName: db, runId });
    for (const cmd of ['pnpm --filter @dineflow/api prisma:migrate:deploy', 'pnpm --filter @dineflow/api prisma:seed'])
      execSync(cmd, { cwd: root, env, stdio: 'pipe' });
    const log = openSync(path.join(dir, 'api.log'), 'w');
    const api = spawn('node', ['apps/api/dist/main.js'], { cwd: root, env: { ...env, HOST: '127.0.0.1', PORT: '3043', NODE_ENV: 'development', TRUST_PROXY: 'false' }, stdio: ['ignore', log, log] });
    closeSync(log);
    registry.registerProcess('m2f-final-probe-api', api);
    let ready = false;
    for (let i = 0; i < 120 && api.exitCode === null; i++) {
      try { if ((await fetch(base + '/health/ready')).ok) { ready = true; break; } } catch {}
      await new Promise((r) => setTimeout(r, 250));
    }
    assert(ready, 'Owned API did not become ready');
    const waiter = await login('waiter'), cashier = await login('cashier'), manager = await login('manager'), kitchen = await login('kitchen'), owner = await login('owner');
    const floor = (await request('/staff/floor', waiter)).data;
    const table = (n) => floor.tables.find((t) => t.tableNumber === 'T' + n && t.operationalStatus === 'AVAILABLE');
    const open = async (n) => {
      const r = await request('/staff/sessions', waiter, { tableId: table(n).id, guestCount: 2, primaryWaiterId: floor.waiters[0].id });
      assert(r.status === 201, `Open T${n}: ${r.status}`); return r.data;
    };
    const close = (s, actor, outcome, reason) => request(`/staff/sessions/${s.id}/close`, actor, { departureConfirmed: true, expectedVersion: s.version, outcome, ...(reason ? { reason } : {}) });
    const empty = await open(4);
    const closureSnapshot = () => sql(`SELECT json_build_object('session',(SELECT to_jsonb(s) FROM dining_sessions s WHERE id=${q(empty.id)}),
      'table',(SELECT to_jsonb(t) FROM restaurant_tables t WHERE id=${q(table(4).id)}),
      'bill',(SELECT to_jsonb(b) FROM bills b WHERE session_id=${q(empty.id)}),
      'credentials',(SELECT count(*) FROM guest_credentials WHERE session_id=${q(empty.id)}),
      'audit',(SELECT count(*) FROM audit_logs WHERE target_id IN (${q(empty.id)},${q(table(4).id)})),
      'events',(SELECT count(*) FROM operational_events WHERE aggregate_id IN (${q(empty.id)},${q(table(4).id)})))::text`);
    const before = closureSnapshot();
    const denied = await close(empty, cashier, 'NO_CHARGE');
    const after = closureSnapshot();
    const waiterClose = await close(empty, waiter, 'NO_CHARGE');
    assert(denied.status === 403 && before === after && waiterClose.status === 200, 'A02 NO_CHARGE authorization or positive control failed');
    const clean = await request(`/staff/tables/${table(4).id}/mark-clean`, cashier, { expectedVersion: waiterClose.data.tableVersion ?? table(4).version + 2 });
    observations.A02 = { cashierNoCharge: denied.status, unchangedSession: before === after, waiterNoCharge: waiterClose.status, cashierMarkClean: clean.status };
    assert(clean.status === 403, 'Cashier mark-clean was not forbidden');
    const ownerVisit = await open(6);
    const ownerClose = await close(ownerVisit, owner, 'NO_CHARGE');
    assert(ownerClose.status === 200, 'Owner NO_CHARGE positive control');
    const ownerClean = await request(`/staff/tables/${table(6).id}/mark-clean`, owner, {
      expectedVersion: Number(sql(`SELECT version FROM restaurant_tables WHERE id=${q(table(6).id)}`)),
    });
    assert(ownerClean.status === 200 || ownerClean.status === 201, 'Owner mark-clean positive control');
    observations.A02.ownerNoCharge = ownerClose.status;
    observations.A02.ownerMarkClean = ownerClean.status;

    const dosa = sql("SELECT id FROM menu_items WHERE restaurant_id=(SELECT id FROM restaurants WHERE slug='ramanam') AND name='Masala Dosa' LIMIT 1");
    const pos = async (s) => {
      const r = await request(`/staff/sessions/${s.id}/pos-orders`, waiter, { items: [{ menuItemId: dosa, quantity: 1, modifierOptionIds: [] }] }, { 'idempotency-key': crypto.randomUUID() });
      assert(r.status === 201, `POS: ${r.status}`); return r.data;
    };
    const a = await open(1), b = await open(2);
    await pos(a);
    const tableB = JSON.parse(sql(`SELECT json_build_object('qr',qr_identifier)::text FROM restaurant_tables WHERE id=${q(table(2).id)}`));
    const boot = await request('/guest/sessions/bootstrap', null, { qrId: tableB.qr });
    assert(boot.status === 200, `Guest bootstrap: ${boot.status}`);
    const initial = await request('/guest/orders/initial', { cookie: cookie(boot.cookies, 'df_guest_bootstrap'), csrf: boot.data.csrfToken }, {
      qrId: tableB.qr, observedSessionId: boot.data.observedSessionId,
      items: [{ menuItemId: dosa, quantity: 1, expectedPricingVersion: Number(sql(`SELECT pricing_version FROM menu_items WHERE id=${q(dosa)}`)) }],
    }, { 'idempotency-key': crypto.randomUUID() });
    assert(initial.status === 201, `Guest initial: ${initial.status}`);
    const accepted = await request(`/staff/orders/${initial.data.order.id}/accept`, waiter, {
      expectedVersion: initial.data.order.version, verifyGuestCredentialId: initial.data.credentialId, correlationRef: initial.data.correlationRef,
    }, { 'idempotency-key': crypto.randomUUID() });
    assert(accepted.status === 200, `Guest accept: ${accepted.status}`);
    const promoted = await request('/guest/session/promote', { cookie: cookie(initial.cookies, 'df_guest_session'), csrf: cookie(initial.cookies, 'df_guest_csrf').split('=')[1] }, {});
    assert(promoted.status === 200, `Guest promotion: ${promoted.status}`);
    const guest = { cookie: cookie(promoted.cookies, 'df_guest_session'), csrf: promoted.data.csrfToken };
    const ids = sql(`SELECT json_build_object('restaurant', a.restaurant_id, 'billA', a.id, 'itemA', ai.id, 'billB', b.id, 'itemB', bi.id, 'user', (SELECT id FROM users WHERE login='manager@ramanam.demo')) FROM bills a JOIN bill_items ai ON ai.bill_id=a.id CROSS JOIN bills b JOIN bill_items bi ON bi.bill_id=b.id WHERE a.session_id=${q(a.id)} AND b.session_id=${q(b.id)} LIMIT 1`);
    const x = JSON.parse(ids);
    const insert = (bill, item, restaurant = x.restaurant) => `INSERT INTO bill_adjustments (id,restaurant_id,bill_id,bill_item_id,adjustment_type,amount_minor,reason,adjusted_by_user_id) VALUES (gen_random_uuid()::text,${q(restaurant)},${q(bill)},${q(item)},'SERVED_WAIVER',1,'Independent integrity probe',${q(x.user)})`;
    const valid = sql(`BEGIN; ${insert(x.billA, x.itemA)}; ROLLBACK;`, true);
    const cross = sql(`BEGIN; ${insert(x.billA, x.itemB)}; ROLLBACK;`, true);
    const duplicate = sql(`BEGIN; ${insert(x.billA, x.itemA)}; ${insert(x.billA, x.itemA)}; ROLLBACK;`, true);
    observations.A06 = { validSameBill: valid.code === 0, crossBillCode: cross.code, crossBillConstraint: cross.stderr?.match(/constraint "([^"]+)"/)?.[1], duplicateCode: duplicate.code, duplicateConstraint: duplicate.stderr?.match(/constraint "([^"]+)"/)?.[1] };
    assert(valid.code === 0 && cross.code !== 0 && cross.stderr.includes('bill_adjustments_restaurant_id_bill_id_bill_item_id_fkey') && duplicate.code !== 0 && duplicate.stderr.includes('duplicate key'), 'A06 intended SQL assertions failed');
    const task = (s) => JSON.parse(sql(`SELECT row_to_json(t)::text FROM (SELECT kt.id, kt.version FROM kitchen_tasks kt JOIN order_items oi ON oi.id=kt.order_item_id JOIN orders o ON o.id=oi.order_id WHERE o.session_id=${q(s.id)} LIMIT 1) t`));
    const serve = async (s) => {
      const t = task(s);
      for (const [route, who, version] of [[`/kitchen/tasks/${t.id}/start`, kitchen, t.version], [`/kitchen/tasks/${t.id}/ready`, kitchen, t.version + 1], [`/service/ready-items/${t.id}/serve`, waiter, t.version + 2]]) {
        const r = await request(route, who, { expectedVersion: version }); assert(r.status === 201, `Serve ${route}: ${r.status}`);
      }
    };
    await serve(a);
    // An ordinary OPEN request is a fixture in this owned database only.
    const reqId = crypto.randomUUID();
    sql(`INSERT INTO service_requests (id,restaurant_id,session_id,request_type,status,requested_by_staff_id,updated_at) VALUES (${q(reqId)},${q(x.restaurant)},${q(a.id)},'WATER','OPEN',${q(x.user)},now())`);
    const current = (s) => ({ ...s, version: Number(sql(`SELECT version FROM dining_sessions WHERE id=${q(s.id)}`)) });
    const cashierUnpaid = await close(current(a), cashier, 'UNPAID_EXCEPTION', 'Guest departed');
    const unpaid = await close(current(a), manager, 'UNPAID_EXCEPTION', 'Guest departed');
    const persisted = JSON.parse(sql(`SELECT json_build_object('session',s.status,'outcome',s.closure_outcome,'request',r.status,'table',t.operational_status) FROM dining_sessions s JOIN service_requests r ON r.session_id=s.id JOIN restaurant_tables t ON t.id=s.table_id WHERE r.id=${q(reqId)}`));
    observations.A04 = { cashierUnpaid: cashierUnpaid.status, managerUnpaid: unpaid.status, persisted, expected: '409 OPEN_OPERATIONS_REMAIN with request still open' };
    assert(cashierUnpaid.status === 403, 'Cashier unpaid closure was not forbidden');
    // A separate approved guest visit provides the clean historical settlement scenario.
    const guestEvents = [];
    const socket = io('http://127.0.0.1:3043', { path: '/socket.io', transports: ['websocket'], reconnection: false, extraHeaders: { cookie: guest.cookie } });
    let revoked = false, disconnected = false;
    socket.on('df:invalidation', (event) => guestEvents.push(event));
    socket.on('guest.revoked', () => { revoked = true; });
    socket.on('disconnect', () => { disconnected = true; });
    const wait = async (predicate, label) => {
      const end = Date.now() + 20000;
      while (!predicate() && Date.now() < end) await new Promise((r) => setTimeout(r, 100));
      assert(predicate(), label);
    };
    await wait(() => socket.connected, 'Approved guest socket did not connect');
    const bTask = task(b);
    await serve(b);
    await wait(() => guestEvents.some((e) => e.type === 'kitchen.task.started' && e.resourceId === bTask.id), 'Private positive event not delivered');
    if (unpaid.status === 200) {
      const t = (await request('/staff/tables/' + table(1).id + '/mark-clean', manager, { expectedVersion: unpaid.data.tableVersion ?? table(1).version + 2 }));
      observations.A04.markCleanAfterUnexpectedClosure = t.status;
    }
    const historicalClose = await close(current(b), manager, 'UNPAID_EXCEPTION', 'Guest departed without payment');
    assert(historicalClose.status === 200, `Historical close: ${historicalClose.status}`);
    await wait(() => revoked && disconnected, 'Guest revocation or disconnection not observed');
    const cleaned = await request(`/staff/tables/${table(2).id}/mark-clean`, manager, { expectedVersion: Number(sql(`SELECT version FROM restaurant_tables WHERE id=${q(table(2).id)}`)) });
    assert(cleaned.status === 201 || cleaned.status === 200, `Historical table clean: ${cleaned.status}`);
    const next = await open(2);
    await pos(next);
    const familySnapshot = () => sql(`SELECT json_build_object('session',(SELECT to_jsonb(s) FROM dining_sessions s WHERE id=${q(next.id)}),'bill',(SELECT to_jsonb(b) FROM bills b WHERE session_id=${q(next.id)}),'orders',(SELECT json_agg(to_jsonb(o) ORDER BY id) FROM orders o WHERE session_id=${q(next.id)}),'table',(SELECT to_jsonb(t) FROM restaurant_tables t WHERE id=${q(table(2).id)}))::text`);
    const beforeFamily = familySnapshot();
    const billId = sql(`SELECT id FROM bills WHERE session_id=${q(b.id)}`);
    const version = () => Number(sql(`SELECT version FROM bills WHERE id=${q(billId)}`));
    const finalized = await request(`/billing/bills/${billId}/finalize`, cashier, { expectedVersion: version() });
    assert(finalized.status === 201, `Historical finalize: ${finalized.status}`);
    const settle = (actor) => request(`/billing/bills/${billId}/settle`, actor, {
      billRevisionId: finalized.data.currentRevisionId, method: 'CASH', amountMinor: finalized.data.totalMinor,
      cashTenderMinor: finalized.data.totalMinor, outcome: 'CONFIRMED',
    });
    const deniedHist = await settle(cashier);
    assert(deniedHist.status === 403, `Historical Cashier: ${deniedHist.status}`);
    const paid = await settle(manager);
    assert(paid.status === 201, `Historical settle: ${paid.status}`);
    const reversed = await request(`/billing/bills/${billId}/reverse-settlement`, manager, {
      paymentId: paid.data.payment.id, reason: 'Independent historical correction', expectedVersion: paid.data.bill.version,
    });
    assert(reversed.status === 201 || reversed.status === 200, `Historical reversal: ${reversed.status}`);
    const reopened = await request(`/billing/bills/${billId}/reopen`, manager, { reason: 'Invalid reopen', expectedVersion: reversed.data.version });
    assert(reopened.status === 409, `Closed reopen: ${reopened.status}`);
    const repaid = await settle(manager);
    assert(repaid.status === 201, `Historical re-settle: ${repaid.status}`);
    const history = JSON.parse(sql(`SELECT json_build_object('session',s.status,'outcome',s.closure_outcome,
      'credentials',(SELECT json_agg(status) FROM guest_credentials WHERE session_id=s.id),
      'effectivePayments',(SELECT count(*) FROM payments WHERE bill_id=${q(billId)} AND status='EFFECTIVE'),
      'reversedPayments',(SELECT count(*) FROM payments WHERE bill_id=${q(billId)} AND status='REVERSED'),
      'effectiveReceipts',(SELECT count(*) FROM receipts WHERE bill_id=${q(billId)} AND status='EFFECTIVE'),
      'reversedReceipts',(SELECT count(*) FROM receipts WHERE bill_id=${q(billId)} AND status='REVERSED'))::text FROM dining_sessions s WHERE id=${q(b.id)}`));
    const afterFamily = familySnapshot();
    const oldAccess = await request('/guest/session', guest);
    await new Promise((r) => setTimeout(r, 1000));
    observations.A10 = { approvedConnected: true, privatePositiveEvent: true, revoked, disconnected,
      oldGuestAccess: oldAccess.status, subsequentFamilyEvents: guestEvents.filter((e) => e.sessionId === next.id).length,
      redacted: !JSON.stringify(guestEvents).includes('token') };
    socket.disconnect();
    assert(oldAccess.status === 401 && observations.A10.subsequentFamilyEvents === 0 && observations.A10.redacted, 'Guest revocation or isolation failed');
    observations.A03 = { historicalClose: historicalClose.status, cashierDenied: deniedHist.status, paid: paid.status,
      reversed: reversed.status, reopen: reopened.status, repaid: repaid.status, history, familyUnchanged: beforeFamily === afterFamily, oldGuestAccess: oldAccess.status };
    assert(history.session === 'CLOSED' && history.outcome === 'UNPAID_EXCEPTION' && history.effectivePayments === 1 &&
      history.reversedPayments === 1 && history.effectiveReceipts === 1 && history.reversedReceipts === 1 && beforeFamily === afterFamily,
    'Historical financial or family isolation assertion failed');
    const againReversed = await request(`/billing/bills/${billId}/reverse-settlement`, manager, {
      paymentId: repaid.data.payment.id, reason: 'Concurrent family isolation', expectedVersion: repaid.data.bill.version,
    });
    assert(againReversed.status === 201 || againReversed.status === 200, 'Second historical reversal');
    const tableBeforeConcurrent = sql(`SELECT to_jsonb(t)::text FROM restaurant_tables t WHERE id=${q(table(2).id)}`);
    const [concurrentPay, concurrentOrder] = await Promise.all([settle(manager), pos(next)]);
    const tableAfterConcurrent = sql(`SELECT to_jsonb(t)::text FROM restaurant_tables t WHERE id=${q(table(2).id)}`);
    const concurrentState = JSON.parse(sql(`SELECT json_build_object('session',s.status,'table',t.operational_status,
      'orders',(SELECT count(*) FROM orders WHERE session_id=s.id),'payments',(SELECT count(*) FROM payments p JOIN bills b ON b.id=p.bill_id WHERE b.session_id=s.id))::text
      FROM dining_sessions s JOIN restaurant_tables t ON t.id=s.table_id WHERE s.id=${q(next.id)}`));
    observations.A09HistoricalConcurrency = {settle:concurrentPay.status,orderCreated:Boolean(concurrentOrder),
      tableUnchanged:tableBeforeConcurrent===tableAfterConcurrent,subsequent:concurrentState};
    assert(concurrentPay.status===201 && concurrentState.session==='OPEN' && concurrentState.table==='OCCUPIED' &&
      concurrentState.orders===2 && concurrentState.payments===0 && tableBeforeConcurrent===tableAfterConcurrent,
    'Historical payment interfered with the subsequent family');
    const paidVisit = await open(5);
    await pos(paidVisit);
    await serve(paidVisit);
    const begun = await request(`/billing/sessions/${paidVisit.id}/begin-checkout`, cashier, { expectedVersion: current(paidVisit).version });
    assert(begun.status === 201 || begun.status === 200, `Begin paid visit: ${begun.status}`);
    const paidBill = sql(`SELECT id FROM bills WHERE session_id=${q(paidVisit.id)}`);
    const billVersion = () => Number(sql(`SELECT version FROM bills WHERE id=${q(paidBill)}`));
    const fin = await request(`/billing/bills/${paidBill}/finalize`, cashier, { expectedVersion: billVersion() });
    assert(fin.status === 201, `Finalize paid visit: ${fin.status}`);
    const payInput = { billRevisionId: fin.data.currentRevisionId, method: 'CASH', amountMinor: fin.data.totalMinor, cashTenderMinor: fin.data.totalMinor, outcome: 'CONFIRMED' };
    const firstPay = await request(`/billing/bills/${paidBill}/settle`, cashier, payInput);
    assert(firstPay.status === 201, `Pay active visit: ${firstPay.status}`);
    const paidClose = await close(current(paidVisit), waiter, 'SETTLED');
    assert(paidClose.status === 200, `Close paid visit: ${paidClose.status}`);
    const reversePaid = await request(`/billing/bills/${paidBill}/reverse-settlement`, manager, { paymentId: firstPay.data.payment.id, reason: 'Correct historical paid visit', expectedVersion: billVersion() });
    assert(reversePaid.status === 201 || reversePaid.status === 200, `Reverse paid closed visit: ${reversePaid.status}`);
    const cashierRepay = await request(`/billing/bills/${paidBill}/settle`, cashier, payInput);
    assert(cashierRepay.status === 403, `Cashier historical re-settlement: ${cashierRepay.status}`);
    const paidAgain = await request(`/billing/bills/${paidBill}/settle`, manager, payInput);
    assert(paidAgain.status === 201, `Re-settle paid closed visit: ${paidAgain.status}`);
    const paidHistory = JSON.parse(sql(`SELECT json_build_object('session',s.status,'outcome',s.closure_outcome,'effective',(SELECT count(*) FROM payments WHERE bill_id=${q(paidBill)} AND status='EFFECTIVE'),'reversed',(SELECT count(*) FROM payments WHERE bill_id=${q(paidBill)} AND status='REVERSED'),'receipts',(SELECT count(*) FROM receipts WHERE bill_id=${q(paidBill)} AND status='EFFECTIVE'),'reversedReceipts',(SELECT count(*) FROM receipts WHERE bill_id=${q(paidBill)} AND status='REVERSED'))::text FROM dining_sessions s WHERE id=${q(paidVisit.id)}`));
    observations.A03PreviouslyPaid = { closed: paidClose.status, reversed: reversePaid.status, cashierDenied: cashierRepay.status, repaid: paidAgain.status, history: paidHistory };
    assert(paidHistory.session === 'CLOSED' && paidHistory.outcome === 'SETTLED' && paidHistory.effective === 1 && paidHistory.reversed === 1 && paidHistory.receipts === 1 && paidHistory.reversedReceipts === 1, 'Previously paid closed history changed');
  } catch (e) { error = e instanceof Error ? e.message : String(e); }
  finally {
    const cleanup = await registry.cleanupAll();
    const result = { runId, database: db, observations, error, cleanup, execution: error || !cleanup.ok ? 'INCOMPLETE' : 'COMPLETE' };
    writeFileSync(path.join(dir, 'result.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result, null, 2));
    if (error || !cleanup.ok) process.exitCode = 1;
  }
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
