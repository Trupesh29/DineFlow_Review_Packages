// Independent CP03 runtime probe: Priority 1 legacy-route authorization & staff conflict,
// Challenge #4 stranger disclosure across holder states, and Challenge #3 table-limit bypass nuance.
import { randomBytes } from 'node:crypto';
import { psql, save, state } from './lib.mjs';
import { login, makeClone, startApp } from './runtime.mjs';

class Jar {
  constructor(base) { this.base = base; this.cookies = new Map(); }
  cookieHeader() { return [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; '); }
  async req(method, path, body, headers = {}) {
    const res = await fetch(`${this.base}/api/v1${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        origin: this.base,
        ...(this.cookies.size ? { cookie: this.cookieHeader() } : {}),
        'x-csrf-token': headers['x-csrf-token'] ?? this.cookies.get('df_guest_csrf') ?? '',
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    for (const sc of res.headers.getSetCookie()) {
      const [name, ...rest] = sc.split(';')[0].split('=');
      this.cookies.set(name, rest.join('='));
    }
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { json = { raw: text.slice(0, 200) }; }
    return { status: res.status, body: json };
  }
}

async function staffReq(base, s, method, path, body) {
  const res = await fetch(`${base}/api/v1${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      origin: base,
      cookie: s.cookie,
      'x-csrf-token': s.csrf,
      'idempotency-key': randomBytes(12).toString('hex'),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: res.status, body: await res.json() };
}

const db = await makeClone(`p1probe_${process.pid}`, { testPasswords: true });
const app = await startApp(db, 'p1-probe');
const out = { capturedAt: new Date().toISOString(), priority1: {}, challenge4: {}, challenge3: {} };

try {
  const waiter = await login(app.baseUrl, 'waiter@ramanam.demo');
  const waiterId = psql(db, "SELECT id FROM users WHERE login='waiter@ramanam.demo';");
  const dishId = psql(db, "SELECT id FROM menu_items WHERE external_key='ram-item-rasam';");
  const dishVer = Number(psql(db, "SELECT pricing_version FROM menu_items WHERE external_key='ram-item-rasam';"));
  const getTable = (num) => ({
    id: psql(db, `SELECT id FROM restaurant_tables WHERE table_number='${num}';`),
    qr: psql(db, `SELECT qr_identifier FROM restaurant_tables WHERE table_number='${num}';`),
  });
  const open = async (num) => {
    const t = getTable(num);
    const r = await staffReq(app.baseUrl, waiter, 'POST', '/staff/sessions', { tableId: t.id, guestCount: 2, primaryWaiterId: waiterId });
    if (r.status !== 201) throw new Error(`open ${num} failed: ${r.status} ${JSON.stringify(r.body)}`);
    return { ...t, sessionId: r.body.id };
  };

  // --- PRIORITY 1: Legacy-first A -> Claim B -> Staff conflict ---
  const t5 = await open('T5');
  const phoneA = new Jar(app.baseUrl);
  const bootA = await phoneA.req('POST', '/guest/sessions/bootstrap', { qrId: t5.qr, observedSessionId: t5.sessionId });
  const initA = await phoneA.req(
    'POST',
    '/guest/orders/initial',
    { qrId: t5.qr, observedSessionId: t5.sessionId, items: [{ menuItemId: dishId, quantity: 1, expectedPricingVersion: dishVer }] },
    { 'idempotency-key': randomBytes(12).toString('hex') },
  );
  const credAId = psql(db, `SELECT id FROM guest_credentials WHERE session_id='${t5.sessionId}' ORDER BY created_at ASC LIMIT 1;`);
  const corrRefA = psql(db, `SELECT correlation_ref FROM guest_credentials WHERE id='${credAId}';`);
  const orderAId = initA.body?.order?.id;

  const provOrders = await phoneA.req('GET', '/guest/orders');
  const provAddOrder = await phoneA.req(
    'POST',
    '/guest/orders',
    { qrId: t5.qr, observedSessionId: t5.sessionId, items: [{ menuItemId: dishId, quantity: 1, expectedPricingVersion: dishVer }] },
    { 'idempotency-key': randomBytes(12).toString('hex') },
  );
  const provBill = await phoneA.req('GET', '/guest/bill');
  const provService = await phoneA.req('POST', '/guest/service-requests', { type: 'WATER' }, { 'idempotency-key': randomBytes(12).toString('hex') });

  // Phone B claims while A's order is PENDING
  const phoneB = new Jar(app.baseUrl);
  await phoneB.req('POST', '/guest/sessions/bootstrap', { qrId: t5.qr, observedSessionId: t5.sessionId });
  const claimB = await phoneB.req('POST', '/guest/sessions/claim', { qrId: t5.qr, observedSessionId: t5.sessionId });

  const orderVer = Number(psql(db, `SELECT version FROM orders WHERE id='${orderAId}';`));
  const acceptWithoutVerify = await staffReq(app.baseUrl, waiter, 'POST', `/staff/orders/${orderAId}/accept`, { expectedVersion: orderVer });
  const acceptWithVerify = await staffReq(app.baseUrl, waiter, 'POST', `/staff/orders/${orderAId}/accept`, {
    expectedVersion: orderVer,
    verifyGuestCredentialId: credAId,
    correlationRef: corrRefA,
  });
  const kitchenTasksBeforeReject = Number(psql(db, `SELECT count(*) FROM kitchen_tasks kt JOIN order_items oi ON oi.id=kt.order_item_id JOIN orders o ON o.id=oi.order_id WHERE o.session_id='${t5.sessionId}';`));

  // Waiter rejects A's stranded order; verify B remains APPROVED and can order
  const rejectA = await staffReq(app.baseUrl, waiter, 'POST', `/staff/orders/${orderAId}/reject`, { expectedVersion: orderVer, reason: 'Superseded by claimed device' });
  const bSessionAfterReject = await phoneB.req('GET', '/guest/session');
  const bOrder = await phoneB.req(
    'POST',
    '/guest/orders',
    { qrId: t5.qr, observedSessionId: t5.sessionId, items: [{ menuItemId: dishId, quantity: 1, expectedPricingVersion: dishVer }] },
    { 'idempotency-key': randomBytes(12).toString('hex') },
  );

  // Phone C tries legacy route while B holds the visit
  const phoneC = new Jar(app.baseUrl);
  await phoneC.req('POST', '/guest/sessions/bootstrap', { qrId: t5.qr, observedSessionId: t5.sessionId });
  const legacyWhileClaimed = await phoneC.req(
    'POST',
    '/guest/orders/initial',
    { qrId: t5.qr, observedSessionId: t5.sessionId, items: [{ menuItemId: dishId, quantity: 1, expectedPricingVersion: dishVer }] },
    { 'idempotency-key': randomBytes(12).toString('hex') },
  );

  out.priority1 = {
    bootA: bootA.status,
    initA: { status: initA.status, orderStatus: initA.body?.order?.decisionStatus, credStatus: initA.body?.guestSession?.status ?? psql(db, `SELECT status FROM guest_credentials WHERE id='${credAId}';`) },
    provisionalChecks: {
      getOrders: { status: provOrders.status, count: provOrders.body?.orders?.length ?? null },
      postOrder: { status: provAddOrder.status, code: provAddOrder.body?.error?.code ?? null },
      getBill: { status: provBill.status, code: provBill.body?.error?.code ?? null },
      postService: { status: provService.status, code: provService.body?.error?.code ?? null },
    },
    claimB: { status: claimB.status },
    acceptWithoutVerify: { status: acceptWithoutVerify.status, code: acceptWithoutVerify.body?.error?.code ?? null },
    acceptWithVerify: { status: acceptWithVerify.status, code: acceptWithVerify.body?.error?.code ?? null },
    kitchenTasksBeforeReject,
    rejectA: { status: rejectA.status, decisionStatus: rejectA.body?.decisionStatus ?? null },
    bSessionAfterReject: { status: bSessionAfterReject.status, credStatus: bSessionAfterReject.body?.status ?? null },
    bOrder: { status: bOrder.status, decisionStatus: bOrder.body?.decisionStatus ?? null },
    legacyWhileClaimed: { status: legacyWhileClaimed.status, code: legacyWhileClaimed.body?.error?.code ?? null },
  };

  // --- CHALLENGE #4: Stranger refusal parity across APPROVED / EXPIRED / REVOKED ---
  const t6 = await open('T6');
  const phoneD = new Jar(app.baseUrl);
  await phoneD.req('POST', '/guest/sessions/bootstrap', { qrId: t6.qr, observedSessionId: t6.sessionId });
  await phoneD.req('POST', '/guest/sessions/claim', { qrId: t6.qr, observedSessionId: t6.sessionId });

  const strangerProbe = async () => {
    const s = new Jar(app.baseUrl);
    const tbl = await s.req('GET', `/guest/tables/${t6.qr}`);
    await s.req('POST', '/guest/sessions/bootstrap', { qrId: t6.qr, observedSessionId: t6.sessionId });
    const clm = await s.req('POST', '/guest/sessions/claim', { qrId: t6.qr, observedSessionId: t6.sessionId });
    return {
      requiresReplacement: tbl.body?.requiresReplacement,
      claimStatus: clm.status,
      claimCode: clm.body?.error?.code ?? null,
      claimMessage: clm.body?.error?.message ?? null,
    };
  };

  const approvedView = await strangerProbe();
  psql(db, `UPDATE guest_credentials SET status='EXPIRED', expires_at=now()-interval '1 minute' WHERE session_id='${t6.sessionId}';`, { write: true });
  const expiredView = await strangerProbe();
  const sExp = new Jar(app.baseUrl);
  await sExp.req('POST', '/guest/sessions/bootstrap', { qrId: t6.qr, observedSessionId: t6.sessionId });
  const legacyWhileExpired = await sExp.req(
    'POST',
    '/guest/orders/initial',
    { qrId: t6.qr, observedSessionId: t6.sessionId, items: [{ menuItemId: dishId, quantity: 1, expectedPricingVersion: dishVer }] },
    { 'idempotency-key': randomBytes(12).toString('hex') },
  );
  psql(db, `UPDATE guest_credentials SET status='REVOKED', revoked_at=now() WHERE session_id='${t6.sessionId}';`, { write: true });
  const revokedView = await strangerProbe();
  out.challenge4 = {
    approvedView,
    expiredView,
    legacyWhileExpired: { status: legacyWhileExpired.status, code: legacyWhileExpired.body?.error?.code ?? null },
    revokedView,
    approvedMatchesExpiredExactly:
      approvedView.requiresReplacement === expiredView.requiresReplacement &&
      approvedView.claimStatus === expiredView.claimStatus &&
      approvedView.claimCode === expiredView.claimCode &&
      approvedView.claimMessage === expiredView.claimMessage,
  };

  // --- CHALLENGE #3: Table-limit isolation & revoked-bootstrap bypass nuance ---
  const t7 = await open('T7');
  const revokedHolder = new Jar(app.baseUrl);
  await revokedHolder.req('POST', '/guest/sessions/bootstrap', { qrId: t7.qr, observedSessionId: t7.sessionId });
  await revokedHolder.req('POST', '/guest/sessions/claim', { qrId: t7.qr, observedSessionId: t7.sessionId });
  // Revoke that holder so another phone claims T7
  psql(db, `UPDATE guest_credentials SET status='REVOKED', revoked_at=now() WHERE session_id='${t7.sessionId}';`, { write: true });
  const activeHolder = new Jar(app.baseUrl);
  await activeHolder.req('POST', '/guest/sessions/bootstrap', { qrId: t7.qr, observedSessionId: t7.sessionId });
  await activeHolder.req('POST', '/guest/sessions/claim', { qrId: t7.qr, observedSessionId: t7.sessionId });

  // Send 12 claims using revokedHolder's old bootstrap+cookie (matches `own` in sessions.service.ts:183!)
  const revokedStatuses = [];
  for (let i = 0; i < 12; i++) {
    const r = await revokedHolder.req('POST', '/guest/sessions/claim', { qrId: t7.qr, observedSessionId: t7.sessionId });
    revokedStatuses.push(`${r.status}:${r.body?.error?.code ?? 'OK'}`);
  }
  out.challenge3 = {
    note: 'revokedHolder has own.bootstrapId matching a REVOKED row in guest_credentials; expected 409 (bypassing 10/min table limiter) instead of 429 after 10, still bounded by 40/min IP limiter',
    revokedHolder12Responses: revokedStatuses,
    all409TableAlreadyClaimed: revokedStatuses.every((s) => s === '409:TABLE_ALREADY_CLAIMED'),
  };

  save('p1-probe-results.json', out);
  console.log(JSON.stringify(out, null, 2));
} finally {
  await app.stop();
}
