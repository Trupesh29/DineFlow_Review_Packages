import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type {
  BillingBillDetailDto,
  CloseSessionResponseDto,
  MarkTableCleanResponseDto,
  SettleBillResponseDto,
} from '@dineflow/contracts';
import { AppModule } from '../../../app.module.js';
import { GlobalHttpExceptionFilter } from '../../../common/filters/http-exception.filter.js';
import { requestIdMiddleware } from '../../../common/middleware/request-id.middleware.js';
import { PrismaService } from '../../../database/prisma.service.js';
import { runDemoSeed } from '../../../database/seed.js';
import { assertSafeIntegrationTestDatabase } from '../../../database/test-db-guard.js';
import { AuthService } from '../../auth/auth.service.js';
import { SessionsService } from '../../sessions/sessions.service.js';
import { BillingService } from '../billing.service.js';

// R04-H L01: an active guest BILL request must be resolved through begin-checkout before a bill can be
// finalized, so a settled visit can never be stranded behind an uncompletable BILL request.
// R04-FIN-01: zero-value NO_CHARGE closure equivalent of the audit T2 visit (fixture only).

function getSetCookies(res: Response): string[] {
  return typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
}
function cookiePair(setCookies: string[], name: string): string {
  for (const c of setCookies) {
    const first = c.split(';')[0] ?? '';
    if (first.startsWith(`${name}=`)) return first;
  }
  return '';
}
function cookieVal(setCookies: string[], name: string): string {
  const pair = cookiePair(setCookies, name);
  return pair ? pair.slice(name.length + 1) : '';
}

type Actor = { cookie: string; csrf: string; user: { id: string } };
type ApiError = { error?: { code?: string; message?: string; details?: { blockers?: Array<{ code: string; count?: number; byType?: Record<string, number> }> } } };

const GUEST_ORIGIN = 'http://127.0.0.1:5175';

describe('R04-H billing request lifecycle and zero-value closure (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authService: AuthService;
  let sessionsService: SessionsService;
  let billingService: BillingService;
  let baseUrl: string;
  const demoPass = 'DineFlowDemo!2026';

  async function cleanDynamicData() {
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
    const port = typeof addr === 'string' ? 3000 : addr.port;
    baseUrl = `http://127.0.0.1:${port}/api/v1`;
    prisma = moduleRef.get(PrismaService);
    authService = moduleRef.get(AuthService);
    sessionsService = moduleRef.get(SessionsService);
    billingService = moduleRef.get(BillingService);

    await assertSafeIntegrationTestDatabase(prisma);
    process.env.DEMO_SEED_ENABLED = 'true';
    process.env.DINEFLOW_DATASET = 'ramanam';
    await runDemoSeed(prisma, demoPass);
    await cleanDynamicData();
  }, 60000);

  beforeEach(async () => {
    authService.resetRateLimiter();
    sessionsService.resetRateLimiter();
    billingService.setTestFailureHook(null);
    await cleanDynamicData();
  });

  afterAll(async () => {
    if (prisma) {
      billingService?.setTestFailureHook(null);
      await cleanDynamicData();
    }
    await app?.close();
  });

  async function loginAs(login: string): Promise<Actor> {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ login, password: demoPass }),
    });
    expect(res.status).toBe(200);
    const sc = getSetCookies(res);
    const body = (await res.json()) as { csrfToken: string; user: { id: string } };
    return { cookie: cookiePair(sc, 'df_staff_session'), csrf: body.csrfToken, user: body.user };
  }

  function staffPost(actor: Actor, path: string, body: unknown, idem?: string) {
    return fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: actor.cookie,
        'x-csrf-token': actor.csrf,
        ...(idem ? { 'idempotency-key': idem } : {}),
      },
      body: JSON.stringify(body),
    });
  }

  async function billDetail(actor: Actor, billId: string): Promise<BillingBillDetailDto> {
    const res = await fetch(`${baseUrl}/billing/bills/${billId}`, { headers: { cookie: actor.cookie } });
    expect(res.status).toBe(200);
    return (await res.json()) as BillingBillDetailDto;
  }

  /** Guest-origin visit matching the audit T1/T2 lines: Plain Dosa 13000 + Neer Mor 6000 = 19000 subtotal. */
  async function guestVisit(tableNumber: string, waiter: Actor) {
    const ramanam = await prisma.restaurant.findUniqueOrThrow({ where: { slug: 'ramanam' } });
    const table = await prisma.restaurantTable.findFirstOrThrow({ where: { restaurantId: ramanam.id, tableNumber } });
    const openRes = await staffPost(
      waiter,
      '/staff/sessions',
      { tableId: table.id, guestCount: 2, primaryWaiterId: waiter.user.id },
      `r04h-open-${tableNumber}-${crypto.randomUUID()}`,
    );
    expect(openRes.status).toBe(201);
    const session = (await openRes.json()) as { id: string; billId: string };

    const bootRes = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: GUEST_ORIGIN },
      body: JSON.stringify({ qrId: table.qrIdentifier }),
    });
    expect(bootRes.status).toBe(200);
    const bootCookie = cookiePair(getSetCookies(bootRes), 'df_guest_bootstrap');
    const bootBody = (await bootRes.json()) as { observedSessionId: string; csrfToken: string };

    const dosa = await prisma.menuItem.findFirstOrThrow({ where: { restaurantId: ramanam.id, name: 'Plain Dosa' } });
    const neerMor = await prisma.menuItem.findFirstOrThrow({ where: { restaurantId: ramanam.id, name: 'Neer Mor / Butter Milk' } });
    expect(dosa.basePriceMinor).toBe(13000n);
    expect(neerMor.basePriceMinor).toBe(6000n);

    const initRes = await fetch(`${baseUrl}/guest/orders/initial`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: GUEST_ORIGIN,
        cookie: bootCookie,
        'x-csrf-token': bootBody.csrfToken,
        'idempotency-key': `r04h-init-${tableNumber}-${crypto.randomUUID()}`,
      },
      body: JSON.stringify({
        qrId: table.qrIdentifier,
        observedSessionId: bootBody.observedSessionId,
        items: [
          { menuItemId: dosa.id, quantity: 1, expectedPricingVersion: dosa.pricingVersion },
          { menuItemId: neerMor.id, quantity: 1, expectedPricingVersion: neerMor.pricingVersion },
        ],
      }),
    });
    expect(initRes.status).toBe(201);
    const initSc = getSetCookies(initRes);
    const initBody = (await initRes.json()) as { order: { id: string; version: number }; credentialId: string; correlationRef: string };

    const accRes = await staffPost(waiter, `/staff/orders/${initBody.order.id}/accept`, {
      expectedVersion: initBody.order.version,
      verifyGuestCredentialId: initBody.credentialId,
      correlationRef: initBody.correlationRef,
    });
    expect(accRes.status).toBe(200);

    const promRes = await fetch(`${baseUrl}/guest/session/promote`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: GUEST_ORIGIN,
        cookie: `${bootCookie}; ${cookiePair(initSc, 'df_guest_session')}`,
        'x-csrf-token': cookieVal(initSc, 'df_guest_csrf'),
      },
      body: JSON.stringify({}),
    });
    expect(promRes.status).toBe(200);
    const promSc = getSetCookies(promRes);
    return {
      table,
      session,
      dosaId: dosa.id,
      neerMorId: neerMor.id,
      guest: { cookie: cookiePair(promSc, 'df_guest_session'), csrf: cookieVal(promSc, 'df_guest_csrf') },
    };
  }

  function guestRequest(guest: { cookie: string; csrf: string }, requestType: 'BILL' | 'WATER') {
    return fetch(`${baseUrl}/guest/service-requests`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: GUEST_ORIGIN,
        cookie: guest.cookie,
        'x-csrf-token': guest.csrf,
        'idempotency-key': `r04h-req-${requestType}-${crypto.randomUUID()}`,
      },
      body: JSON.stringify({ requestType }),
    });
  }

  async function serveTasks(sessionId: string, kitchen: Actor, waiter: Actor, onlyMenuItemId?: string) {
    const tasks = await prisma.kitchenTask.findMany({
      where: { orderItem: { order: { sessionId }, ...(onlyMenuItemId ? { menuItemId: onlyMenuItemId } : {}) }, status: { not: 'CANCELLED' } },
    });
    for (const t of tasks) {
      expect([200, 201]).toContain((await staffPost(kitchen, `/kitchen/tasks/${t.id}/start`, { expectedVersion: t.version })).status);
      expect([200, 201]).toContain((await staffPost(kitchen, `/kitchen/tasks/${t.id}/ready`, { expectedVersion: t.version + 1 })).status);
      expect([200, 201]).toContain((await staffPost(waiter, `/service/ready-items/${t.id}/serve`, { expectedVersion: t.version + 2 })).status);
    }
  }

  async function financialSnapshot(sessionId: string, billId: string) {
    const [bill, revisions, payments, receipts, requests, audit, outbox, session] = await Promise.all([
      prisma.bill.findUniqueOrThrow({ where: { id: billId } }),
      prisma.billRevision.count({ where: { billId } }),
      prisma.payment.count({ where: { billId } }),
      prisma.receipt.count({ where: { billId } }),
      prisma.serviceRequest.findMany({ where: { sessionId }, orderBy: { createdAt: 'asc' }, select: { id: true, status: true, version: true } }),
      prisma.auditLog.count(),
      prisma.eventOutbox.count(),
      prisma.diningSession.findUniqueOrThrow({ where: { id: sessionId } }),
    ]);
    return {
      billStatus: bill.status,
      billVersion: bill.version,
      currentRevisionId: bill.currentRevisionId,
      totalMinor: bill.totalMinor.toString(),
      revisions,
      payments,
      receipts,
      requests,
      audit,
      outbox,
      sessionStatus: session.status,
      sessionVersion: session.version,
    };
  }

  it('L01: OPEN and ACKNOWLEDGED BILL requests block direct finalize with zero side effects; checkout resolves the request and the visit turns over', async () => {
    const waiter = await loginAs('waiter@ramanam.demo');
    const kitchen = await loginAs('kitchen@ramanam.demo');
    const cashier = await loginAs('cashier@ramanam.demo');
    const manager = await loginAs('manager@ramanam.demo');

    const v = await guestVisit('T1', waiter);
    // A separate visit with an open WATER request must never leak into T1 blocker detail.
    const other = await guestVisit('T3', waiter);
    expect((await guestRequest(other.guest, 'WATER')).status).toBe(201);

    await serveTasks(v.session.id, kitchen, waiter);

    // Guest requests the bill -> session CLOSING with BILL OPEN
    const billReqRes = await guestRequest(v.guest, 'BILL');
    expect(billReqRes.status).toBe(201);
    const billReq = (await billReqRes.json()) as { id: string; version: number };

    for (const state of ['OPEN', 'ACKNOWLEDGED'] as const) {
      if (state === 'ACKNOWLEDGED') {
        const ack = await staffPost(waiter, `/service/requests/${billReq.id}/acknowledge`, { expectedVersion: billReq.version });
        expect(ack.status).toBe(201);
      }
      const detail = await billDetail(cashier, v.session.billId);
      expect(detail.sessionStatus).toBe('CLOSING');
      expect(detail.billRequestStatus).toBe(state);
      expect(detail.totalMinor).toBe('19950');
      expect(detail.canFinalize).toBe(false);
      expect(detail.canBeginCheckout).toBe(true);
      const blocker = detail.blockers.find((b) => b.code === 'BILL_REQUEST_REQUIRES_CHECKOUT');
      expect(blocker).toBeDefined();
      expect(blocker!.resourceIds).toEqual([billReq.id]);

      const before = await financialSnapshot(v.session.id, v.session.billId);
      const fin = await staffPost(cashier, `/billing/bills/${v.session.billId}/finalize`, { expectedVersion: detail.version }, crypto.randomUUID());
      expect(fin.status).toBe(409);
      const finErr = (await fin.json()) as ApiError;
      expect(finErr.error?.code).toBe('BILL_REQUEST_REQUIRES_CHECKOUT');
      expect(finErr.error?.details?.blockers?.some((b) => b.code === 'BILL_REQUEST_REQUIRES_CHECKOUT')).toBe(true);
      expect(await financialSnapshot(v.session.id, v.session.billId)).toEqual(before);

      // Close is still blocked, and the error now names the exact blocker category and count for this visit only.
      const sess = await prisma.diningSession.findUniqueOrThrow({ where: { id: v.session.id } });
      const close = await staffPost(manager, `/staff/sessions/${v.session.id}/close`, {
        departureConfirmed: true,
        outcome: 'UNPAID_EXCEPTION',
        reason: 'R04-H blocker detail probe',
        expectedVersion: sess.version,
      });
      expect(close.status).toBe(409);
      const closeErr = (await close.json()) as ApiError;
      expect(closeErr.error?.code).toBe('OPEN_OPERATIONS_REMAIN');
      const reqBlocker = closeErr.error?.details?.blockers?.find((b) => b.code === 'ACTIVE_SERVICE_REQUESTS');
      expect(reqBlocker).toEqual({ code: 'ACTIVE_SERVICE_REQUESTS', count: 1, byType: { BILL: 1 } });
      expect(closeErr.error?.details?.blockers?.some((b) => b.code === 'PENDING_ORDERS' || b.code === 'ACTIVE_KITCHEN_TASKS')).toBe(false);
      expect(closeErr.error?.message).toContain('1 open bill request');
      expect(await financialSnapshot(v.session.id, v.session.billId)).toEqual(before);
    }

    // Generic BILL completion remains forbidden.
    const ackedReq = await prisma.serviceRequest.findUniqueOrThrow({ where: { id: billReq.id } });
    const generic = await staffPost(waiter, `/service/requests/${billReq.id}/complete`, { expectedVersion: ackedReq.version });
    expect(generic.status).toBe(409);
    expect(((await generic.json()) as ApiError).error?.code).toBe('BILL_CHECKOUT_REQUIRED');

    // Stale session version on begin-checkout is rejected without completing the request.
    const sessNow = await prisma.diningSession.findUniqueOrThrow({ where: { id: v.session.id } });
    const stale = await staffPost(cashier, `/billing/sessions/${v.session.id}/begin-checkout`, { expectedVersion: sessNow.version - 1 }, crypto.randomUUID());
    expect(stale.status).toBe(409);
    expect((await prisma.serviceRequest.findUniqueOrThrow({ where: { id: billReq.id } })).status).toBe('ACKNOWLEDGED');

    // Valid checkout transition completes the request, with audit + outbox.
    const auditBefore = await prisma.auditLog.count({ where: { action: 'service.completed', targetId: billReq.id } });
    const begin = await staffPost(cashier, `/billing/sessions/${v.session.id}/begin-checkout`, { expectedVersion: sessNow.version }, crypto.randomUUID());
    expect(begin.status).toBe(201);
    const afterBegin = (await begin.json()) as BillingBillDetailDto;
    expect(afterBegin.billRequestStatus).toBe('COMPLETED');
    expect(afterBegin.canFinalize).toBe(true);
    expect(afterBegin.blockers).toEqual([]);
    expect(await prisma.auditLog.count({ where: { action: 'service.completed', targetId: billReq.id } })).toBe(auditBefore + 1);
    expect(await prisma.operationalEvent.count({ where: { eventType: 'service.completed', aggregateId: billReq.id } })).toBe(1);

    // Finalize rollback (failure injection) leaves no partial revision, then succeeds.
    const outboxBeforeFail = await prisma.eventOutbox.count();
    billingService.setTestFailureHook((stage) => {
      if (stage === 'AFTER_FINALIZE_REVISION_INSERT') throw new Error('R04-H injected finalize failure');
    });
    const failedFin = await staffPost(cashier, `/billing/bills/${v.session.billId}/finalize`, { expectedVersion: afterBegin.version }, crypto.randomUUID());
    expect(failedFin.status).toBe(500);
    billingService.setTestFailureHook(null);
    expect(await prisma.billRevision.count({ where: { billId: v.session.billId } })).toBe(0);
    expect((await prisma.bill.findUniqueOrThrow({ where: { id: v.session.billId } })).status).toBe('DRAFT');
    expect(await prisma.eventOutbox.count()).toBe(outboxBeforeFail);

    const fin = await staffPost(cashier, `/billing/bills/${v.session.billId}/finalize`, { expectedVersion: afterBegin.version }, crypto.randomUUID());
    expect(fin.status).toBe(201);
    const finalized = (await fin.json()) as BillingBillDetailDto;
    expect(finalized.status).toBe('FINALIZED');
    expect(finalized.totalMinor).toBe('19950');

    // Settle exact simulated payment 19950; idempotent replay; duplicate settlement denied.
    const settleKey = crypto.randomUUID();
    const settleBody = { billRevisionId: finalized.currentRevisionId, method: 'CASH', amountMinor: '19950', cashTenderMinor: '20000', outcome: 'CONFIRMED' };
    const settle = await staffPost(cashier, `/billing/bills/${v.session.billId}/settle`, settleBody, settleKey);
    expect(settle.status).toBe(201);
    const settled = (await settle.json()) as SettleBillResponseDto;
    const replay = await staffPost(cashier, `/billing/bills/${v.session.billId}/settle`, settleBody, settleKey);
    expect(replay.status).toBe(201);
    expect(((await replay.json()) as SettleBillResponseDto).receipt?.receiptNumber).toBe(settled.receipt?.receiptNumber);
    const dup = await staffPost(cashier, `/billing/bills/${v.session.billId}/settle`, settleBody, crypto.randomUUID());
    expect(dup.status).toBe(409);
    expect(((await dup.json()) as ApiError).error?.code).toBe('BILL_ALREADY_SETTLED');

    const effective = await prisma.payment.findMany({ where: { billId: v.session.billId, status: 'EFFECTIVE' } });
    expect(effective).toHaveLength(1);
    expect(effective[0]!.amountMinor).toBe(19950n);
    const rev = await prisma.billRevision.findFirstOrThrow({ where: { billId: v.session.billId } });
    expect(rev.totalMinor).toBe(19950n);
    expect(await prisma.receipt.count({ where: { billId: v.session.billId } })).toBe(1);

    // Close SETTLED -> CLEANING -> AVAILABLE; old guest credential denied.
    const sessClose = await prisma.diningSession.findUniqueOrThrow({ where: { id: v.session.id } });
    const close = await staffPost(waiter, `/staff/sessions/${v.session.id}/close`, { departureConfirmed: true, outcome: 'SETTLED', expectedVersion: sessClose.version });
    expect(close.status).toBe(200);
    const closed = (await close.json()) as CloseSessionResponseDto;
    expect(closed.closureOutcome).toBe('SETTLED');
    expect(closed.tableOperationalStatus).toBe('CLEANING');
    const tbl = await prisma.restaurantTable.findUniqueOrThrow({ where: { id: v.table.id } });
    const clean = await staffPost(waiter, `/staff/tables/${tbl.id}/mark-clean`, { expectedVersion: tbl.version });
    expect(clean.status).toBe(200);
    expect(((await clean.json()) as MarkTableCleanResponseDto).operationalStatus).toBe('AVAILABLE');
    expect((await fetch(`${baseUrl}/guest/bill`, { headers: { cookie: v.guest.cookie } })).status).toBe(401);
    expect((await guestRequest(v.guest, 'WATER')).status).toBe(401);

    // The other visit's WATER request is untouched.
    expect(await prisma.serviceRequest.count({ where: { sessionId: other.session.id, status: 'OPEN' } })).toBe(1);
  }, 60000);

  it('L01: finalize also reports other pending-work blockers alongside the BILL request, and normal no-request checkout is unchanged', async () => {
    const waiter = await loginAs('waiter@ramanam.demo');
    const kitchen = await loginAs('kitchen@ramanam.demo');
    const cashier = await loginAs('cashier@ramanam.demo');

    // Unserved kitchen task + BILL request -> both blockers reported.
    const v = await guestVisit('T4', waiter);
    expect((await guestRequest(v.guest, 'BILL')).status).toBe(201);
    const d = await billDetail(cashier, v.session.billId);
    const codes = d.blockers.map((b) => b.code).sort();
    expect(codes).toEqual(['BILL_REQUEST_REQUIRES_CHECKOUT', 'KITCHEN_PREPARATION_INCOMPLETE']);
    const fin = await staffPost(cashier, `/billing/bills/${v.session.billId}/finalize`, { expectedVersion: d.version }, crypto.randomUUID());
    expect(fin.status).toBe(409);
    expect(((await fin.json()) as ApiError).error?.code).toBe('BILL_REQUEST_REQUIRES_CHECKOUT');

    // Normal staff-initiated checkout with no guest BILL request: unchanged behaviour.
    const n = await guestVisit('T5', waiter);
    await serveTasks(n.session.id, kitchen, waiter);
    const s0 = await prisma.diningSession.findUniqueOrThrow({ where: { id: n.session.id } });
    const begin = await staffPost(cashier, `/billing/sessions/${n.session.id}/begin-checkout`, { expectedVersion: s0.version }, crypto.randomUUID());
    expect(begin.status).toBe(201);
    const b = (await begin.json()) as BillingBillDetailDto;
    expect(b.billRequestStatus).toBeNull();
    expect(b.canFinalize).toBe(true);
    const f = await staffPost(cashier, `/billing/bills/${n.session.billId}/finalize`, { expectedVersion: b.version }, crypto.randomUUID());
    expect(f.status).toBe(201);
    expect(((await f.json()) as BillingBillDetailDto).status).toBe('FINALIZED');
  }, 60000);

  it('L01: concurrent begin-checkout and finalize never leave a non-draft bill with an active BILL request', async () => {
    const waiter = await loginAs('waiter@ramanam.demo');
    const kitchen = await loginAs('kitchen@ramanam.demo');
    const cashier = await loginAs('cashier@ramanam.demo');
    const manager = await loginAs('manager@ramanam.demo');

    for (const tableNumber of ['T6', 'T7']) {
      const v = await guestVisit(tableNumber, waiter);
      await serveTasks(v.session.id, kitchen, waiter);
      expect((await guestRequest(v.guest, 'BILL')).status).toBe(201);
      const d = await billDetail(cashier, v.session.billId);
      const [beginRes, finRes] = await Promise.all([
        staffPost(cashier, `/billing/sessions/${v.session.id}/begin-checkout`, { expectedVersion: d.sessionVersion }, crypto.randomUUID()),
        staffPost(manager, `/billing/bills/${v.session.billId}/finalize`, { expectedVersion: d.version }, crypto.randomUUID()),
      ]);
      expect(beginRes.status).toBe(201);
      expect([201, 409]).toContain(finRes.status);

      const bill = await prisma.bill.findUniqueOrThrow({ where: { id: v.session.billId } });
      const activeBillReqs = await prisma.serviceRequest.count({
        where: { sessionId: v.session.id, requestType: 'BILL', status: { in: ['OPEN', 'ACKNOWLEDGED'] } },
      });
      expect(activeBillReqs).toBe(0);
      if (finRes.status === 201) expect(bill.status).toBe('FINALIZED');
      else expect(bill.status).toBe('DRAFT');
      expect(await prisma.billRevision.count({ where: { billId: bill.id } })).toBe(bill.status === 'FINALIZED' ? 1 : 0);
    }
  }, 90000);

  it('FIN-01: zero-value visit (13000 cancellation + 6000 waiver) closes as NO_CHARGE with zero tax, no payment, turnover and guest revocation', async () => {
    const waiter = await loginAs('waiter@ramanam.demo');
    const kitchen = await loginAs('kitchen@ramanam.demo');
    const cashier = await loginAs('cashier@ramanam.demo');
    const manager = await loginAs('manager@ramanam.demo');

    const v = await guestVisit('T2', waiter);
    const other = await guestVisit('T8', waiter);

    // Cancel queued Plain Dosa (13000) and waive served Neer Mor (6000).
    const dosaItem = await prisma.orderItem.findFirstOrThrow({ where: { order: { sessionId: v.session.id }, menuItemId: v.dosaId }, include: { kitchenTask: true } });
    const cancel = await staffPost(waiter, `/staff/order-items/${dosaItem.id}/cancel`, { reason: 'Guest changed order', expectedVersion: dosaItem.kitchenTask!.version });
    expect(cancel.status).toBe(200);
    await serveTasks(v.session.id, kitchen, waiter, v.neerMorId);
    const d1 = await billDetail(manager, v.session.billId);
    const neerBillItem = d1.items.find((i) => i.descriptionSnapshot.startsWith('Neer Mor') && !i.voidedAt)!;
    const waive = await staffPost(
      manager,
      `/billing/bills/${v.session.billId}/adjustments`,
      { billItemId: neerBillItem.id, adjustmentType: 'SERVED_WAIVER', reason: 'Service recovery waiver', expectedVersion: d1.version },
      crypto.randomUUID(),
    );
    expect(waive.status).toBe(201);

    const zero = await billDetail(cashier, v.session.billId);
    expect(zero.subtotalMinor).toBe('19000');
    expect(zero.adjustmentMinor).toBe('19000');
    expect(zero.cgstMinor).toBe('0');
    expect(zero.sgstMinor).toBe('0');
    expect(zero.totalMinor).toBe('0');
    expect(zero.canBeginCheckout).toBe(false);
    expect(zero.canFinalize).toBe(false);

    const sess = await prisma.diningSession.findUniqueOrThrow({ where: { id: v.session.id } });
    const begin = await staffPost(cashier, `/billing/sessions/${v.session.id}/begin-checkout`, { expectedVersion: sess.version }, crypto.randomUUID());
    expect(begin.status).toBe(409);
    expect(((await begin.json()) as ApiError).error?.code).toBe('EMPTY_OR_ZERO_TOTAL_BILL');
    const fin = await staffPost(cashier, `/billing/bills/${v.session.billId}/finalize`, { expectedVersion: zero.version }, crypto.randomUUID());
    expect(fin.status).toBe(409);
    expect(((await fin.json()) as ApiError).error?.code).toBe('EMPTY_OR_ZERO_TOTAL_BILL');
    // Guest cannot raise a BILL request on a zero-value bill.
    expect((await guestRequest(v.guest, 'BILL')).status).toBe(409);

    // Payment is denied: no finalized revision exists, and amounts must be positive.
    const pay = await staffPost(
      cashier,
      `/billing/bills/${v.session.billId}/settle`,
      { billRevisionId: crypto.randomUUID(), method: 'CASH', amountMinor: '1', cashTenderMinor: '1', outcome: 'CONFIRMED' },
      crypto.randomUUID(),
    );
    expect(pay.status).toBe(409);
    expect(await prisma.payment.count({ where: { billId: v.session.billId } })).toBe(0);

    // Departure confirmation is mandatory.
    const noDeparture = await staffPost(waiter, `/staff/sessions/${v.session.id}/close`, { departureConfirmed: false, outcome: 'NO_CHARGE', expectedVersion: sess.version });
    expect(noDeparture.status).toBe(400);

    const close = await staffPost(waiter, `/staff/sessions/${v.session.id}/close`, { departureConfirmed: true, outcome: 'NO_CHARGE', expectedVersion: sess.version });
    expect(close.status).toBe(200);
    const closed = (await close.json()) as CloseSessionResponseDto;
    expect(closed.closureOutcome).toBe('NO_CHARGE');
    expect(closed.tableOperationalStatus).toBe('CLEANING');
    const tbl = await prisma.restaurantTable.findUniqueOrThrow({ where: { id: v.table.id } });
    const clean = await staffPost(waiter, `/staff/tables/${tbl.id}/mark-clean`, { expectedVersion: tbl.version });
    expect(((await clean.json()) as MarkTableCleanResponseDto).operationalStatus).toBe('AVAILABLE');

    // Privacy: old guest credential denied; the other visit's guest cannot read this visit.
    expect((await fetch(`${baseUrl}/guest/bill`, { headers: { cookie: v.guest.cookie } })).status).toBe(401);
    const otherBill = await fetch(`${baseUrl}/guest/bill`, { headers: { cookie: other.guest.cookie } });
    expect(otherBill.status).toBe(200);
    expect(((await otherBill.json()) as { sessionId?: string; id?: string }).sessionId ?? null).not.toBe(v.session.id);
    expect(await prisma.payment.count({ where: { billId: v.session.billId } })).toBe(0);
  }, 60000);
});
