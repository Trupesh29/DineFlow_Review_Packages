import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../../../app.module.js';
import { GlobalHttpExceptionFilter } from '../../../common/filters/http-exception.filter.js';
import { requestIdMiddleware } from '../../../common/middleware/request-id.middleware.js';
import { PrismaService } from '../../../database/prisma.service.js';
import { runDemoSeed } from '../../../database/seed.js';
import { assertSafeIntegrationTestDatabase } from '../../../database/test-db-guard.js';
import { claimTable, historicalFirstOrder } from '../../../testing/guest-admission.js';
import { assertSeededMenu } from '../../../testing/menu-fixture.js';
import { AuthService } from '../../auth/auth.service.js';
import { SessionsService } from '../../sessions/sessions.service.js';

// Concurrent requests sharing an Idempotency-Key must behave as one request: identical answers,
// one set of rows (domain, audit, outbox), a silent replay, and a rejected changed payload.

const GUEST_ORIGIN = 'http://127.0.0.1:5175';
const demoPass = 'DineFlowDemo!2026';
const PARALLEL = 3;

type Headers_ = Record<string, string>;
/** The response fields these tests read; each endpoint fills the ones it has. */
type Body = {
  error?: { code?: string };
  csrfToken: string;
  observedSessionId: string;
  credentialId: string;
  correlationRef: string;
  user: { id: string };
  order: { id: string };
};
type Reply = { status: number; body: Body; cookies: string[] };

const cookiePair = (cookies: string[], name: string) =>
  cookies.map((c) => c.split(';')[0] ?? '').find((c) => c.startsWith(`${name}=`)) ?? '';

describe('idempotent mutations under concurrency (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authService: AuthService;
  let sessionsService: SessionsService;
  let baseUrl: string;

  async function cleanDynamicData() {
    await prisma.idempotencyRecord.deleteMany();
    await prisma.eventOutbox.deleteMany();
    await prisma.operationalEvent.deleteMany();
    await prisma.paymentMethodCorrection.deleteMany();
    await prisma.exceptionRecord.deleteMany();
    await prisma.billAdjustment.deleteMany();
    await prisma.receipt.deleteMany();
    await prisma.payment.deleteMany();
    await prisma.bill.updateMany({ data: { currentRevisionId: null } });
    await prisma.billRevision.deleteMany();
    await prisma.billItem.deleteMany();
    await prisma.kitchenTask.deleteMany();
    await prisma.orderItem.deleteMany();
    await prisma.order.deleteMany();
    await prisma.serviceRequest.deleteMany();
    await prisma.bill.deleteMany();
    await prisma.guestCredential.deleteMany();
    await prisma.guestBootstrap.deleteMany();
    await prisma.waiterAssignment.deleteMany();
    await prisma.diningSession.deleteMany();
    await prisma.restaurantTable.updateMany({ data: { operationalStatus: 'AVAILABLE', active: true } });
  }

  beforeAll(async () => {
    if (!process.env.TEST_DATABASE_URL) {
      throw new Error('TEST_DATABASE_URL must be set to a run-owned disposable database');
    }
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    const expressApp = app.getHttpAdapter().getInstance() as { set: (key: string, val: unknown) => void };
    expressApp.set('trust proxy', false);
    app.setGlobalPrefix('api/v1');
    app.use(requestIdMiddleware);
    app.useGlobalFilters(new GlobalHttpExceptionFilter());
    await app.listen(0, '127.0.0.1');
    const addr = app.getHttpServer().address();
    baseUrl = `http://127.0.0.1:${typeof addr === 'string' ? 3000 : addr.port}/api/v1`;
    prisma = moduleRef.get(PrismaService);
    authService = moduleRef.get(AuthService);
    sessionsService = moduleRef.get(SessionsService);

    await assertSafeIntegrationTestDatabase(prisma);
    process.env.DEMO_SEED_ENABLED = 'true';
    process.env.DINEFLOW_DATASET = 'ramanam';
    await runDemoSeed(prisma, demoPass);
    await assertSeededMenu(prisma);
  }, 60000);

  beforeEach(async () => {
    authService.resetRateLimiter();
    sessionsService.resetRateLimiter();
    await cleanDynamicData();
  });

  afterAll(async () => {
    if (prisma) await cleanDynamicData();
    await app?.close();
  });

  async function post(path: string, body: unknown, headers: Headers_, key?: string): Promise<Reply> {
    const res = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers, ...(key ? { 'idempotency-key': key } : {}) },
      body: JSON.stringify(body),
    });
    return { status: res.status, body: (await res.json().catch(() => ({}))) as Body, cookies: res.headers.getSetCookie() };
  }

  async function loginAs(login: string): Promise<Headers_ & { id: string }> {
    const res = await post('/auth/login', { login, password: demoPass }, {});
    expect(res.status).toBe(200);
    return {
      cookie: cookiePair(res.cookies, 'df_staff_session'),
      'x-csrf-token': res.body.csrfToken,
      id: res.body.user.id,
    };
  }
  const as = (actor: Headers_) => ({ cookie: actor.cookie!, 'x-csrf-token': actor['x-csrf-token']! });

  async function counts() {
    const [sessions, orders, orderItems, kitchenTasks, billItems, adjustments, revisions, payments, receipts, corrections, exceptions, requests, credentials] =
      await Promise.all([
        prisma.diningSession.count(), prisma.order.count(), prisma.orderItem.count(), prisma.kitchenTask.count(),
        prisma.billItem.count(), prisma.billAdjustment.count(), prisma.billRevision.count(), prisma.payment.count(),
        prisma.receipt.count(), prisma.paymentMethodCorrection.count(), prisma.exceptionRecord.count(),
        prisma.serviceRequest.count(), prisma.guestCredential.count(),
      ]);
    return { sessions, orders, orderItems, kitchenTasks, billItems, adjustments, revisions, payments, receipts, corrections, exceptions, requests, credentials };
  }
  type Counts = Awaited<ReturnType<typeof counts>>;
  const delta = (before: Counts, after: Counts) =>
    Object.fromEntries(Object.entries(after).map(([k, v]) => [k, v - before[k as keyof Counts]]).filter(([, v]) => v !== 0));

  async function trail() {
    const [audit, outbox] = await Promise.all([
      prisma.auditLog.findMany({ select: { id: true, action: true, targetId: true } }),
      prisma.operationalEvent.findMany({ select: { id: true, eventType: true, aggregateId: true } }),
    ]);
    // Every event has its outbox row; a duplicate of either shows up as a repeated event.
    expect(await prisma.eventOutbox.count()).toBe(await prisma.operationalEvent.count());
    return [
      ...audit.map((a) => ({ id: a.id, what: `audit ${a.action} ${a.targetId}` })),
      ...outbox.map((o) => ({ id: o.id, what: `event ${o.eventType} ${o.aggregateId}` })),
    ];
  }

  /** Volatile fields that legitimately differ between the first answer and a replay. */
  // Key order is ignored: a replayed body has been through a jsonb column.
  const stable = (body: unknown) => JSON.stringify(body, (k, v: unknown) => {
    if (k === 'csrfToken' || k === 'requestId' || k === 'timestamp') return undefined;
    return v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v;
  });

  /**
   * Sends one request PARALLEL times at once, then once more, then with a changed payload.
   * Returns the problems found (collected, so one run shows every defective endpoint).
   */
  async function race(
    problems: string[],
    name: string,
    path: string,
    body: Record<string, unknown>,
    headers: Headers_,
    expected: { status: number; rows: Partial<Counts>; changed: Record<string, unknown> | null },
  ): Promise<Reply[]> {
    const key = `idem-${name.replace(/\W+/g, '-')}-${crypto.randomUUID()}`;
    const before = await counts();
    const trailBefore = new Set((await trail()).map((t) => t.id));
    const replies = await Promise.all(Array.from({ length: PARALLEL }, () => post(path, body, headers, key)));

    const statuses = replies.map((r) => r.status);
    if (statuses.some((s) => s !== expected.status)) problems.push(`${name}: concurrent statuses ${statuses.join(',')}`);
    else if (new Set(replies.map((r) => stable(r.body))).size !== 1) problems.push(`${name}: concurrent answers differ`);
    const rows = delta(before, await counts());
    if (stable(rows) !== stable(delta(before, { ...before, ...Object.fromEntries(Object.entries(expected.rows).map(([k, v]) => [k, before[k as keyof Counts] + v!])) }))) {
      problems.push(`${name}: rows ${JSON.stringify(rows)}, expected ${JSON.stringify(expected.rows)}`);
    }
    const added = (await trail()).filter((t) => !trailBefore.has(t.id));
    const repeated = added.map((t) => t.what).filter((w, i, all) => all.indexOf(w) !== i);
    if (repeated.length) problems.push(`${name}: repeated ${repeated.join('; ')}`);

    const settled = await counts();
    const trailSettled = (await trail()).length;
    const replay = await post(path, body, headers, key);
    const first = replies.find((r) => r.status === expected.status);
    if (replay.status !== expected.status || (first && stable(replay.body) !== stable(first.body))) {
      problems.push(`${name}: replay ${replay.status} ${stable(replay.body)?.slice(0, 120)}`);
    }
    if (expected.changed) {
      const altered = await post(path, expected.changed, headers, key);
      if (altered.status !== 409 || altered.body?.error?.code !== 'IDEMPOTENCY_CONFLICT') {
        problems.push(`${name}: changed payload gave ${altered.status} ${altered.body?.error?.code}`);
      }
    }
    if (Object.keys(delta(settled, await counts())).length || (await trail()).length !== trailSettled) {
      problems.push(`${name}: replay or changed payload wrote rows`);
    }
    return replies;
  }

  async function menu() {
    const items = await prisma.menuItem.findMany({ where: { name: { in: ['Plain Dosa', 'Neer Mor / Butter Milk'] } }, orderBy: { name: 'desc' } });
    expect(items).toHaveLength(2);
    return items.map((i) => ({ menuItemId: i.id, quantity: 1, expectedPricingVersion: i.pricingVersion }));
  }
  const table = (tableNumber: string) => prisma.restaurantTable.findFirstOrThrow({ where: { tableNumber } });

  async function bootstrap(qrId: string) {
    const res = await post('/guest/sessions/bootstrap', { qrId }, { origin: GUEST_ORIGIN });
    expect(res.status).toBe(200);
    return {
      observedSessionId: res.body.observedSessionId,
      headers: { origin: GUEST_ORIGIN, cookie: cookiePair(res.cookies, 'df_guest_bootstrap'), 'x-csrf-token': res.body.csrfToken },
    };
  }
  type Boot = Awaited<ReturnType<typeof bootstrap>>;
  /** Start Ordering. */
  async function claim(qrId: string, boot: Boot) {
    const guest = await claimTable(baseUrl, { qrId, observedSessionId: boot.observedSessionId }, { cookie: boot.headers.cookie, csrf: boot.headers['x-csrf-token'] }, GUEST_ORIGIN);
    return { origin: GUEST_ORIGIN, cookie: guest.cookie, 'x-csrf-token': guest.csrf };
  }
  async function serveAll(sessionId: string, kitchen: Headers_, waiter: Headers_) {
    const tasks = await prisma.kitchenTask.findMany({ where: { orderItem: { order: { sessionId } }, status: { not: 'CANCELLED' } } });
    for (const t of tasks) {
      expect([200, 201]).toContain((await post(`/kitchen/tasks/${t.id}/start`, { expectedVersion: t.version }, as(kitchen))).status);
      expect([200, 201]).toContain((await post(`/kitchen/tasks/${t.id}/ready`, { expectedVersion: t.version + 1 }, as(kitchen))).status);
      expect([200, 201]).toContain((await post(`/service/ready-items/${t.id}/serve`, { expectedVersion: t.version + 2 }, as(waiter))).status);
    }
  }

  it('treats concurrent same-key requests as one request across the whole visit', async () => {
    const problems: string[] = [];
    const waiter = await loginAs('waiter@ramanam.demo');
    const cashier = await loginAs('cashier@ramanam.demo');
    const manager = await loginAs('manager@ramanam.demo');
    const kitchen = await loginAs('kitchen@ramanam.demo');
    const items = await menu();
    const t1 = await table('T1');

    const openBody = { tableId: t1.id, guestCount: 2, primaryWaiterId: waiter.id };
    const [opened] = await race(problems, 'open session', '/staff/sessions', openBody, as(waiter), {
      status: 201, rows: { sessions: 1 }, changed: { ...openBody, guestCount: 3 },
    });
    const session = await prisma.diningSession.findFirstOrThrow({ where: { tableId: t1.id }, include: { bill: true } });
    expect(opened).toBeDefined();
    const billId = session.bill!.id;
    const bill = () => prisma.bill.findUniqueOrThrow({ where: { id: billId } });

    const boot = await bootstrap(t1.qrIdentifier);
    const guest = await claim(t1.qrIdentifier, boot);
    expect(await prisma.guestCredential.count()).toBe(1);
    const initialBody = { qrId: t1.qrIdentifier, observedSessionId: boot.observedSessionId, items };
    const [initial] = await race(problems, 'first order', '/guest/orders', initialBody, guest, {
      status: 201, rows: { orders: 1, orderItems: 2 }, changed: { ...initialBody, items: [items[0]] },
    });
    const firstOrder = initial!.body as unknown as { id: string };
    await race(problems, 'accept order', `/staff/orders/${firstOrder.id}/accept`, { expectedVersion: 1 }, as(waiter), {
      status: 200, rows: { kitchenTasks: 2, billItems: 2 }, changed: { expectedVersion: 9 },
    });

    const addBody = { qrId: t1.qrIdentifier, observedSessionId: session.id, items };
    const [extra] = await race(problems, 'additional order', '/guest/orders', addBody, guest, {
      status: 201, rows: { orders: 1, orderItems: 2 }, changed: { ...addBody, items: [items[0]] },
    });
    const pending = () => prisma.order.findFirstOrThrow({ where: { sessionId: session.id, decisionStatus: 'PENDING' } });
    const first = await pending();
    await race(problems, 'withdraw order', `/guest/orders/${first.id}/withdraw`, { expectedVersion: first.version }, guest, {
      status: 200, rows: {}, changed: { expectedVersion: first.version + 5 },
    });
    expect((await post('/guest/orders', addBody, guest, `idem-reject-${crypto.randomUUID()}`)).status).toBe(201);
    const second = await pending();
    await race(problems, 'reject order', `/staff/orders/${second.id}/reject`, { expectedVersion: second.version, reason: 'Sold out' }, as(waiter), {
      status: 200, rows: {}, changed: { expectedVersion: second.version, reason: 'Other reason' },
    });

    await race(problems, 'staff order', `/staff/sessions/${session.id}/pos-orders`, { items }, as(waiter), {
      status: 201, rows: { orders: 1, orderItems: 2, kitchenTasks: 2, billItems: 2 }, changed: { items: [items[0]] },
    });
    const queued = await prisma.orderItem.findFirstOrThrow({
      where: { order: { sessionId: session.id, source: { not: 'QR' } }, kitchenTask: { status: 'QUEUED' } },
      include: { kitchenTask: true },
    });
    const cancelBody = { reason: 'Guest changed their mind', expectedVersion: queued.kitchenTask!.version };
    await race(problems, 'cancel item', `/staff/order-items/${queued.id}/cancel`, cancelBody, as(waiter), {
      status: 200, rows: { adjustments: 1 }, changed: { ...cancelBody, reason: 'Different reason' },
    });
    await serveAll(session.id, kitchen, waiter);

    const visit = () => prisma.diningSession.findUniqueOrThrow({ where: { id: session.id } });
    const checkout = { expectedVersion: (await visit()).version };
    await race(problems, 'begin checkout', `/billing/sessions/${session.id}/begin-checkout`, checkout, as(cashier), {
      status: 201, rows: {}, changed: { expectedVersion: checkout.expectedVersion + 5 },
    });
    const finalize = { expectedVersion: (await bill()).version };
    await race(problems, 'finalize', `/billing/bills/${billId}/finalize`, finalize, as(cashier), {
      status: 201, rows: { revisions: 1 }, changed: { expectedVersion: finalize.expectedVersion + 5 },
    });
    const reopen = { reason: 'Waiver to apply', expectedVersion: (await bill()).version };
    await race(problems, 'reopen', `/billing/bills/${billId}/reopen`, reopen, as(manager), {
      status: 201, rows: {}, changed: { ...reopen, reason: 'Another reason' },
    });
    const served = await prisma.billItem.findFirstOrThrow({ where: { billId, orderItem: { kitchenTask: { servedAt: { not: null } } } } });
    const waiver = { billItemId: served.id, adjustmentType: 'SERVED_WAIVER', reason: 'Cold dish', expectedVersion: (await bill()).version };
    await race(problems, 'adjust', `/billing/bills/${billId}/adjustments`, waiver, as(manager), {
      status: 201, rows: { adjustments: 1, exceptions: 1 }, changed: { ...waiver, reason: 'Another reason' },
    });
    // Reopening returns the visit to ordering, so checkout starts again.
    expect((await post(`/billing/sessions/${session.id}/begin-checkout`, { expectedVersion: (await visit()).version }, as(cashier), `idem-recheckout-${crypto.randomUUID()}`)).status).toBe(201);
    const refinalized = await post(`/billing/bills/${billId}/finalize`, { expectedVersion: (await bill()).version }, as(cashier), `idem-refinalize-${crypto.randomUUID()}`);
    expect([refinalized.status, refinalized.body?.error, problems]).toEqual([201, undefined, expect.anything()]);

    const settleBody = async (outcome: 'CONFIRMED' | 'UNCERTAIN') => {
      const b = await bill();
      return { billRevisionId: b.currentRevisionId!, method: 'UPI_EXTERNAL', amountMinor: b.totalMinor.toString(), externalReference: 'UPI-1', outcome };
    };
    const uncertain = await settleBody('UNCERTAIN');
    await race(problems, 'settle uncertain', `/billing/bills/${billId}/settle`, uncertain, as(cashier), {
      status: 201, rows: { payments: 1, exceptions: 1 }, changed: { ...uncertain, externalReference: 'UPI-2' },
    });
    const payment = (status: 'UNCERTAIN' | 'EFFECTIVE') => prisma.payment.findFirstOrThrow({ where: { billId, status } });
    const resolve = { paymentId: (await payment('UNCERTAIN')).id, resolution: 'CONFIRMED', expectedVersion: (await bill()).version };
    await race(problems, 'resolve uncertainty', `/billing/bills/${billId}/resolve-uncertainty`, resolve, as(cashier), {
      status: 201, rows: { receipts: 1 }, changed: { ...resolve, resolution: 'FAILED' },
    });
    const reverse = { paymentId: (await payment('EFFECTIVE')).id, reason: 'Charged twice', expectedVersion: (await bill()).version };
    await race(problems, 'reverse settlement', `/billing/bills/${billId}/reverse-settlement`, reverse, as(manager), {
      status: 201, rows: { exceptions: 1 }, changed: { ...reverse, reason: 'Another reason' },
    });
    const settle = await settleBody('CONFIRMED');
    await race(problems, 'settle', `/billing/bills/${billId}/settle`, settle, as(cashier), {
      status: 201, rows: { payments: 1, receipts: 1 }, changed: { ...settle, externalReference: 'UPI-3' },
    });
    const correct = {
      paymentId: (await payment('EFFECTIVE')).id, correctedMethod: 'CARD_EXTERNAL', reason: 'Card was used',
      externalReference: 'CARD-1', expectedVersion: (await bill()).version,
    };
    await race(problems, 'correct method', `/billing/bills/${billId}/correct-payment-method`, correct, as(manager), {
      status: 201, rows: { corrections: 1, exceptions: 1 }, changed: { ...correct, reason: 'Another reason' },
    });

    const open = await prisma.diningSession.findUniqueOrThrow({ where: { id: session.id } });
    const close = { departureConfirmed: true, expectedVersion: open.version };
    await race(problems, 'close session', `/staff/sessions/${session.id}/close`, close, as(waiter), {
      status: 200, rows: {}, changed: { ...close, expectedVersion: close.expectedVersion + 5 },
    });
    const clean = { expectedVersion: (await table('T1')).version };
    await race(problems, 'mark clean', `/staff/tables/${t1.id}/mark-clean`, clean, as(waiter), {
      status: 200, rows: {}, changed: { expectedVersion: clean.expectedVersion + 5 },
    });

    // Turnover: a replay does not outlive the visit it belonged to.
    expect((await post('/guest/orders', addBody, guest, `idem-after-close-${crypto.randomUUID()}`)).status).toBe(401);
    expect((await post('/guest/sessions/claim', { qrId: t1.qrIdentifier, observedSessionId: boot.observedSessionId }, boot.headers)).status).toBeGreaterThanOrEqual(400);
    expect(extra).toBeDefined();
    expect(problems).toEqual([]);
  }, 120000);

  it('records one replacement request and one service request for concurrent same-key submissions', async () => {
    const problems: string[] = [];
    const waiter = await loginAs('waiter@ramanam.demo');
    const items = await menu();
    const t2 = await table('T2');
    expect((await post('/staff/sessions', { tableId: t2.id, guestCount: 2, primaryWaiterId: waiter.id }, as(waiter), `idem-open-${crypto.randomUUID()}`)).status).toBe(201);
    const boot = await bootstrap(t2.qrIdentifier);
    const guest = await claim(t2.qrIdentifier, boot);
    const initial = await post('/guest/orders', { qrId: t2.qrIdentifier, observedSessionId: boot.observedSessionId, items }, guest, `idem-t2-${crypto.randomUUID()}`);
    expect(initial.status).toBe(201);
    expect((await post(`/staff/orders/${(initial.body as unknown as { id: string }).id}/accept`, { expectedVersion: 1 }, as(waiter), `idem-acc-${crypto.randomUUID()}`)).status).toBe(200);

    const water = { requestType: 'WATER' };
    await race(problems, 'service request', '/guest/service-requests', water, guest, {
      status: 201, rows: { requests: 1 }, changed: { requestType: 'NAPKINS' },
    });

    // The replacement contract answers a repeat with USE_RECOVERY_ENDPOINT, never a second credential.
    const second = await bootstrap(t2.qrIdentifier);
    const key = `idem-replace-${crypto.randomUUID()}`;
    const body = { qrId: t2.qrIdentifier, observedSessionId: second.observedSessionId };
    const before = await counts();
    const replies = await Promise.all(Array.from({ length: PARALLEL }, () => post('/guest/sessions/replacement-request', body, second.headers, key)));
    const statuses = replies.map((r) => r.status).sort();
    const codes = replies.filter((r) => r.status !== 201).map((r) => r.body?.error?.code);
    if (statuses.join() !== '201,409,409' || codes.some((c) => c !== 'USE_RECOVERY_ENDPOINT')) {
      problems.push(`replacement request: statuses ${statuses.join(',')} codes ${codes.join(',')}`);
    }
    const rows = delta(before, await counts());
    if (JSON.stringify(rows) !== '{"credentials":1}') problems.push(`replacement request: rows ${JSON.stringify(rows)}`);
    expect(problems).toEqual([]);
  }, 60000);

  // The guest app relies on this: repeat the same claim under its bootstrap, then the same order under its key.
  it('lets a browser that lost both first answers repeat them and keep its access, with one order', async () => {
    const waiter = await loginAs('waiter@ramanam.demo');
    const items = await menu();
    const t3 = await table('T3');
    expect((await post('/staff/sessions', { tableId: t3.id, guestCount: 2, primaryWaiterId: waiter.id }, as(waiter), `idem-open-${crypto.randomUUID()}`)).status).toBe(201);
    const boot = await bootstrap(t3.qrIdentifier);
    const lostClaim = await claim(t3.qrIdentifier, boot);
    const guest = await claim(t3.qrIdentifier, boot);
    expect(guest.cookie).not.toBe(lostClaim.cookie);
    expect(await prisma.guestCredential.count()).toBe(1);

    const body = { qrId: t3.qrIdentifier, observedSessionId: boot.observedSessionId, items };
    const key = `idem-lost-${crypto.randomUUID()}`;
    const lost = await post('/guest/orders', body, guest, key);
    expect(lost.status).toBe(201);

    const before = await counts();
    const repeat = await post('/guest/orders', body, guest, key);
    expect(repeat.status).toBe(201);
    expect((repeat.body as unknown as { id: string }).id).toBe((lost.body as unknown as { id: string }).id);
    expect(repeat.cookies).toHaveLength(0);

    // Losing the order's answer costs the browser nothing: asking for access again keeps the credential and the order.
    const again = await claim(t3.qrIdentifier, boot);
    const orders = await fetch(`${baseUrl}/guest/orders`, { headers: { cookie: again.cookie } });
    expect(orders.status).toBe(200);
    expect(((await orders.json()) as { orders: unknown[] }).orders).toHaveLength(1);
    expect(delta(before, await counts())).toEqual({});

    // A repeat of the retired first-order check still signs an unverified browser back in (separate visit).
    const t4 = await table('T4');
    expect((await post('/staff/sessions', { tableId: t4.id, guestCount: 2, primaryWaiterId: waiter.id }, as(waiter), `idem-open-${crypto.randomUUID()}`)).status).toBe(201);
    const bootOld = await bootstrap(t4.qrIdentifier);
    const old = await historicalFirstOrder(prisma, sessionsService, { bootstrapCookie: bootOld.headers.cookie, dishes: items });
    const recovered = await post('/guest/session/recover', { observedSessionId: bootOld.observedSessionId }, bootOld.headers);
    expect(recovered.status).toBe(200);
    const oldOrders = await fetch(`${baseUrl}/guest/orders`, { headers: { cookie: cookiePair(recovered.cookies, 'df_guest_session') } });
    expect(((await oldOrders.json()) as { orders: unknown[] }).orders).toHaveLength(1);
    expect((await fetch(`${baseUrl}/guest/orders`, { headers: { cookie: old.cookie } })).status).toBe(401);

    // The credential from the lost answer is rotated out.
    const stale = await fetch(`${baseUrl}/guest/orders`, { headers: { cookie: lostClaim.cookie } });
    expect(stale.status).toBe(401);
  }, 60000);
});
