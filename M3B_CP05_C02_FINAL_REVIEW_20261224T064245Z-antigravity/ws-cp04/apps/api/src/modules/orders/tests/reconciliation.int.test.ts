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
import { AuthService } from '../../auth/auth.service.js';
import { SessionsService } from '../../sessions/sessions.service.js';

// R04-I-01: after a lost answer the client asks what became of that exact key. A committed order is
// reported as it now stands; an unused key is voided, so the late original can never add an order.

const GUEST_ORIGIN = 'http://127.0.0.1:5175';
const demoPass = 'DineFlowDemo!2026';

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
const cookieValue = (cookies: string[], name: string) => cookiePair(cookies, name).slice(name.length + 1);

describe('unanswered order submissions are settled before anything else (PostgreSQL integration)', () => {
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
  async function promote(bootCookie: string, sessionCookies: string[]) {
    const res = await post('/guest/session/promote', {}, {
      origin: GUEST_ORIGIN,
      cookie: `${bootCookie}; ${cookiePair(sessionCookies, 'df_guest_session')}`,
      'x-csrf-token': cookieValue(sessionCookies, 'df_guest_csrf'),
    });
    expect(res.status).toBe(200);
    return { origin: GUEST_ORIGIN, cookie: cookiePair(res.cookies, 'df_guest_session'), 'x-csrf-token': cookieValue(res.cookies, 'df_guest_csrf') };
  }
  /** Everything an order submission can write. */
  async function ledger() {
    const [orders, orderItems, kitchenTasks, billItems, credentials, audit, events, outbox] = await Promise.all([
      prisma.order.count(), prisma.orderItem.count(), prisma.kitchenTask.count(), prisma.billItem.count(),
      prisma.guestCredential.count(), prisma.auditLog.count({ where: { action: { not: { startsWith: 'auth.' } } } }),
      prisma.operationalEvent.count(), prisma.eventOutbox.count(),
    ]);
    const subtotal = await prisma.bill.aggregate({ _sum: { subtotalMinor: true } });
    return { orders, orderItems, kitchenTasks, billItems, credentials, audit, events, outbox, subtotal: Number(subtotal._sum.subtotalMinor ?? 0n) };
  }
  type Outcome = { outcome?: string; order?: { id: string; decisionStatus: string; items: Array<{ quantity: number }> } };
  const outcomeOf = (r: Reply) => r.body as unknown as Outcome;
  const newKey = () => `rec-${crypto.randomUUID()}`;

  /** A visit on T1 with an accepted first order and a promoted (approved) guest browser. */
  async function approvedVisit() {
    const waiter = await loginAs('waiter@ramanam.demo');
    const items = [(await menu())[0]!];
    const t1 = await table('T1');
    const opened = await post('/staff/sessions', { tableId: t1.id, guestCount: 2, primaryWaiterId: waiter.id }, as(waiter), newKey());
    expect(opened.status).toBe(201);
    const session = await prisma.diningSession.findFirstOrThrow({ where: { tableId: t1.id } });
    const boot = await bootstrap(t1.qrIdentifier);
    const order = { qrId: t1.qrIdentifier, observedSessionId: session.id, items };
    const initial = await post('/guest/orders/initial', order, boot.headers, newKey());
    expect(initial.status).toBe(201);
    const accepted = await post(`/staff/orders/${initial.body.order.id}/accept`, {
      expectedVersion: 1, verifyGuestCredentialId: initial.body.credentialId, correlationRef: initial.body.correlationRef,
    }, as(waiter));
    expect(accepted.status).toBe(200);
    const guest = await promote(boot.headers.cookie, initial.cookies);
    return { waiter, session, table: t1, items, order, guest };
  }
  const reconcile = (headers: Headers_, observedSessionId: string, key: string) =>
    post('/guest/orders/reconcile', { observedSessionId }, headers, key);
  const reconcileInitial = (headers: Headers_, observedSessionId: string, key: string) =>
    post('/guest/orders/initial/reconcile', { observedSessionId }, headers, key);

  it('reports a committed additional order as it now stands and writes nothing', async () => {
    const v = await approvedVisit();
    const key = newKey();
    const sent = await post('/guest/orders', v.order, v.guest, key);
    expect(sent.status).toBe(201);
    const sentId = (sent.body as unknown as { id: string }).id;
    expect((await post(`/staff/orders/${sentId}/accept`, { expectedVersion: 1 }, as(v.waiter))).status).toBe(200);
    const before = await ledger();

    for (let i = 0; i < 2; i += 1) {
      const answer = await reconcile(v.guest, v.session.id, key);
      expect(answer.status).toBe(200);
      expect(outcomeOf(answer).outcome).toBe('COMMITTED');
      expect(outcomeOf(answer).order).toMatchObject({ id: sentId, decisionStatus: 'ACCEPTED', items: [{ quantity: 1 }] });
    }
    expect(await ledger()).toEqual(before);
    expect(before).toMatchObject({ orders: 2, billItems: 2, subtotal: 26000 });
  });

  it('voids an unused key so the late original can never create an order', async () => {
    const v = await approvedVisit();
    const key = newKey();
    const before = await ledger();
    const answer = await reconcile(v.guest, v.session.id, key);
    expect([answer.status, outcomeOf(answer).outcome]).toEqual([200, 'NOT_COMMITTED']);
    const late = await post('/guest/orders', v.order, v.guest, key);
    expect([late.status, late.body.error?.code]).toEqual([409, 'SUBMISSION_VOIDED']);
    expect(outcomeOf(await reconcile(v.guest, v.session.id, key)).outcome).toBe('NOT_COMMITTED');
    expect(await ledger()).toEqual(before);
    expect(await prisma.idempotencyRecord.count({ where: { idempotencyKey: key } })).toBe(1);
    // An intentional further order is unaffected.
    expect((await post('/guest/orders', v.order, v.guest, newKey())).status).toBe(201);
    expect((await ledger()).orders).toBe(before.orders + 1);
  });

  it('settles a submit and a check that arrive together one way only', async () => {
    const v = await approvedVisit();
    for (let round = 0; round < 8; round += 1) {
      const key = newKey();
      const before = (await ledger()).orders;
      const [sent, asked] = await Promise.all([
        post('/guest/orders', v.order, v.guest, key),
        reconcile(v.guest, v.session.id, key),
      ]);
      const added = (await ledger()).orders - before;
      const outcome = outcomeOf(asked).outcome;
      expect([200, outcome === 'COMMITTED' ? 201 : 409, outcome === 'COMMITTED' ? 1 : 0]).toEqual([asked.status, sent.status, added]);
      // Stay under the pending-order cap for the next round.
      for (const o of await prisma.order.findMany({ where: { decisionStatus: 'PENDING' } })) {
        await post(`/staff/orders/${o.id}/reject`, { expectedVersion: o.version, reason: 'Test round' }, as(v.waiter));
      }
    }
  });

  it('does the same for the first order, on the browser bootstrap, without issuing a credential', async () => {
    const waiter = await loginAs('waiter@ramanam.demo');
    const items = [(await menu())[0]!];
    const t2 = await table('T2');
    expect((await post('/staff/sessions', { tableId: t2.id, guestCount: 2, primaryWaiterId: waiter.id }, as(waiter), newKey())).status).toBe(201);
    const boot = await bootstrap(t2.qrIdentifier);
    const order = { qrId: t2.qrIdentifier, observedSessionId: boot.observedSessionId, items };

    const voided = newKey();
    expect(outcomeOf(await reconcileInitial(boot.headers, boot.observedSessionId, voided)).outcome).toBe('NOT_COMMITTED');
    const late = await post('/guest/orders/initial', order, boot.headers, voided);
    expect([late.status, late.body.error?.code]).toEqual([409, 'SUBMISSION_VOIDED']);
    expect(await ledger()).toMatchObject({ orders: 0, credentials: 0, events: (await ledger()).outbox });

    const key = newKey();
    const sent = await post('/guest/orders/initial', order, boot.headers, key);
    expect(sent.status).toBe(201);
    const before = await ledger();
    const answer = await reconcileInitial(boot.headers, boot.observedSessionId, key);
    expect([answer.status, outcomeOf(answer).outcome, outcomeOf(answer).order?.id]).toEqual([200, 'COMMITTED', sent.body.order.id]);
    expect(answer.cookies).toEqual([]);
    expect(await ledger()).toEqual(before);
  });

  it('answers only the credential that sent it, and nothing after the table turns over', async () => {
    const v = await approvedVisit();
    const key = newKey();
    expect((await post('/guest/orders', v.order, v.guest, key)).status).toBe(201);

    // A second browser at the same table learns nothing and cannot void the first one's key.
    const other = await bootstrap(v.table.qrIdentifier);
    expect(outcomeOf(await reconcileInitial(other.headers, v.session.id, key)).outcome).toBe('NOT_COMMITTED');
    expect(outcomeOf(await reconcile(v.guest, v.session.id, key)).outcome).toBe('COMMITTED');

    expect((await reconcile({ ...v.guest, 'x-csrf-token': 'wrong' }, v.session.id, key)).status).toBe(403);
    expect((await reconcile({ origin: GUEST_ORIGIN }, v.session.id, key)).status).toBe(401);
    expect((await reconcile(v.guest, crypto.randomUUID(), key)).status).toBe(409);
    expect((await post('/guest/orders/reconcile', { observedSessionId: v.session.id }, v.guest)).status).toBe(400);

    await prisma.diningSession.update({ where: { id: v.session.id }, data: { status: 'CLOSED' } });
    const stale = await reconcileInitial(other.headers, v.session.id, key);
    expect([stale.status, stale.body.error?.code]).toEqual([409, 'STALE_VISIT_CONTEXT']);
    await prisma.guestCredential.updateMany({ where: { sessionId: v.session.id }, data: { revokedAt: new Date(), status: 'REVOKED' } });
    expect((await reconcile(v.guest, v.session.id, key)).status).toBe(401);
  });

  it('settles a staff POS order the same way, per staff member', async () => {
    const v = await approvedVisit();
    const path = `/staff/sessions/${v.session.id}/pos-orders`;
    const check = (actor: Headers_, key: string) => post(`${path}/reconcile`, {}, as(actor), key);
    const key = newKey();
    const sent = await post(path, { items: v.items }, as(v.waiter), key);
    expect(sent.status).toBe(201);
    const before = await ledger();
    const answer = await check(v.waiter, key);
    expect([answer.status, outcomeOf(answer).outcome, outcomeOf(answer).order?.decisionStatus]).toEqual([200, 'COMMITTED', 'ACCEPTED']);
    expect(await ledger()).toEqual(before);

    const unused = newKey();
    expect(outcomeOf(await check(v.waiter, unused)).outcome).toBe('NOT_COMMITTED');
    const late = await post(path, { items: v.items }, as(v.waiter), unused);
    expect([late.status, late.body.error?.code]).toEqual([409, 'SUBMISSION_VOIDED']);
    expect(await ledger()).toEqual(before);

    const manager = await loginAs('manager@ramanam.demo');
    expect(outcomeOf(await check(manager, key)).outcome).toBe('NOT_COMMITTED');
    expect(outcomeOf(await check(v.waiter, key)).outcome).toBe('COMMITTED');
    const kitchen = await loginAs('kitchen@ramanam.demo');
    expect((await check(kitchen, key)).status).toBe(403);
  });
});
