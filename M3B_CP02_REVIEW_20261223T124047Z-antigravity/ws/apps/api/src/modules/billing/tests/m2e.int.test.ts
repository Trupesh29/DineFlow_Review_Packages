import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { io as createSocketClient, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type {
  BillingBillDetailDto,
  BillingBillsResponseDto,
  GuestBillResponseDto,
  GuestReceiptResponseDto,
  RealtimeInvalidationEventDto,
  ReceiptDto,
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

async function waitForEvent<T>(
  events: T[],
  predicate: (e: T) => boolean,
  timeoutMs = 5000,
): Promise<T> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const found = events.find(predicate);
    if (found) return found;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`Timed out after ${timeoutMs}ms waiting for event`);
}

describe('M2E Billing, Checkout Blockers, Finalization, Manual Settlement, Receipts & Security (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authService: AuthService;
  let sessionsService: SessionsService;
  let billingService: BillingService;
  let baseUrl: string;
  let wsUrl: string;
  const demoPass = 'DineFlowDemo!2026';

  beforeAll(async () => {
    if (!process.env.TEST_DATABASE_URL) {
      throw new Error('TEST_DATABASE_URL must be set to a run-owned disposable database');
    }
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    const expressApp = app.getHttpAdapter().getInstance() as { set: (key: string, val: unknown) => void };
    expressApp.set('trust proxy', false);
    app.setGlobalPrefix('api/v1');
    app.use(requestIdMiddleware);
    app.useGlobalFilters(new GlobalHttpExceptionFilter());
    await app.listen(0, '127.0.0.1');

    const addr = app.getHttpServer().address();
    const port = typeof addr === 'string' ? 3000 : addr.port;
    wsUrl = `http://127.0.0.1:${port}`;
    baseUrl = `${wsUrl}/api/v1`;
    prisma = moduleRef.get(PrismaService);
    authService = moduleRef.get(AuthService);
    sessionsService = moduleRef.get(SessionsService);
    billingService = moduleRef.get(BillingService);

    await assertSafeIntegrationTestDatabase(prisma);
    process.env.DEMO_SEED_ENABLED = 'true';
    process.env.DINEFLOW_DATASET = 'ramanam';
    await runDemoSeed(prisma, demoPass);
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
  }, 60000);

  beforeEach(async () => {
    authService.resetRateLimiter();
    sessionsService.resetRateLimiter();
    billingService.setTestFailureHook(null);
  });

  afterAll(async () => {
    if (prisma) {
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
    await app?.close();
  });

  async function loginAs(login: string) {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ login, password: demoPass }),
    });
    expect(res.status).toBe(200);
    const sc = getSetCookies(res);
    const body = (await res.json()) as { csrfToken: string; user: { id: string; restaurantId: string } };
    return {
      cookie: cookiePair(sc, 'df_staff_session'),
      csrf: body.csrfToken,
      user: body.user,
    };
  }

  async function setupTableWithSingleDosa(tableNumber: string) {
    const waiter = await loginAs('waiter@ramanam.demo');
    const kitchen = await loginAs('kitchen@ramanam.demo');
    const ramanam = await prisma.restaurant.findUniqueOrThrow({ where: { slug: 'ramanam' } });
    const table = await prisma.restaurantTable.findFirstOrThrow({
      where: { restaurantId: ramanam.id, tableNumber },
    });

    const openRes = await fetch(`${baseUrl}/staff/sessions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: waiter.cookie,
        'x-csrf-token': waiter.csrf,
        'idempotency-key': `m2e-open-${tableNumber}-${Date.now()}`,
      },
      body: JSON.stringify({ tableId: table.id, guestCount: 2, primaryWaiterId: waiter.user.id }),
    });
    expect(openRes.status).toBe(201);
    const session = (await openRes.json()) as { id: string; billId: string };

    const bootRes = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://127.0.0.1:5175' },
      body: JSON.stringify({ qrId: table.qrIdentifier }),
    });
    expect(bootRes.status).toBe(200);
    const bootCookie = cookiePair(getSetCookies(bootRes), 'df_guest_bootstrap');
    const bootBody = (await bootRes.json()) as { observedSessionId: string; csrfToken: string };

    const masalaDosa = await prisma.menuItem.findFirstOrThrow({
      where: { restaurantId: ramanam.id, name: 'Masala Dosa' },
    });

    const initRes = await fetch(`${baseUrl}/guest/orders/initial`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: bootCookie,
        'x-csrf-token': bootBody.csrfToken,
        'idempotency-key': `m2e-init-${tableNumber}-${Date.now()}`,
      },
      body: JSON.stringify({
        qrId: table.qrIdentifier,
        observedSessionId: bootBody.observedSessionId,
        items: [{ menuItemId: masalaDosa.id, quantity: 1, expectedPricingVersion: masalaDosa.pricingVersion }],
      }),
    });
    expect(initRes.status).toBe(201);
    const initSc = getSetCookies(initRes);
    const initBody = (await initRes.json()) as {
      order: { id: string; version: number };
      credentialId: string;
      correlationRef: string;
    };
    const provCookie = cookiePair(initSc, 'df_guest_session');
    const provCsrf = cookieVal(initSc, 'df_guest_csrf');

    const accRes = await fetch(`${baseUrl}/staff/orders/${initBody.order.id}/accept`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: waiter.cookie,
        'x-csrf-token': waiter.csrf,
        'idempotency-key': `m2e-acc-${tableNumber}-${Date.now()}`,
      },
      body: JSON.stringify({
        expectedVersion: initBody.order.version,
        verifyGuestCredentialId: initBody.credentialId,
        correlationRef: initBody.correlationRef,
      }),
    });
    expect(accRes.status).toBe(200);

    const promRes = await fetch(`${baseUrl}/guest/session/promote`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: `${bootCookie}; ${provCookie}`,
        'x-csrf-token': provCsrf,
      },
      body: JSON.stringify({}),
    });
    expect(promRes.status).toBe(200);
    const promSc = getSetCookies(promRes);

    return {
      ramanam,
      waiter,
      kitchen,
      table,
      session,
      bootCookie,
      provCookie,
      approvedCookie: cookiePair(promSc, 'df_guest_session'),
      approvedCsrf: cookieVal(promSc, 'df_guest_csrf'),
    };
  }

  async function fulfillAndServeAllTasks(
    restaurantId: string,
    sessionId: string,
    kitchen: { cookie: string; csrf: string },
    waiter: { cookie: string; csrf: string },
  ) {
    const tasks = await prisma.kitchenTask.findMany({
      where: { restaurantId, orderItem: { order: { sessionId } }, status: { not: 'CANCELLED' } },
    });
    for (const task of tasks) {
      let version = task.version;
      if (task.status === 'QUEUED') {
        const s = await fetch(`${baseUrl}/kitchen/tasks/${task.id}/start`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
          body: JSON.stringify({ expectedVersion: version }),
        });
        expect([200, 201]).toContain(s.status);
        version += 1;
      }
      if (task.status === 'QUEUED' || task.status === 'PREPARING') {
        const r = await fetch(`${baseUrl}/kitchen/tasks/${task.id}/ready`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
          body: JSON.stringify({ expectedVersion: version }),
        });
        expect([200, 201]).toContain(r.status);
        version += 1;
      }
      if (!task.servedAt) {
        const sv = await fetch(`${baseUrl}/service/ready-items/${task.id}/serve`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
          body: JSON.stringify({ expectedVersion: version }),
        });
        expect([200, 201]).toContain(sv.status);
      }
    }
  }

  it('executes T1 ₹745.50 (CASH) + T2 ₹178.50 (UPI_EXTERNAL) + T3 (CARD_EXTERNAL), enforces blockers, immutability, and connected Socket.IO room isolation', async () => {
    const waiter = await loginAs('waiter@ramanam.demo');
    const kitchen = await loginAs('kitchen@ramanam.demo');
    const cashier = await loginAs('cashier@ramanam.demo');
    const owner = await loginAs('owner@ramanam.demo');
    const ramanam = await prisma.restaurant.findUniqueOrThrow({ where: { slug: 'ramanam' } });

    const t1 = await prisma.restaurantTable.findFirstOrThrow({ where: { restaurantId: ramanam.id, tableNumber: 'T1' } });
    const t2Setup = await setupTableWithSingleDosa('T2');

    const openT1 = await fetch(`${baseUrl}/staff/sessions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: waiter.cookie,
        'x-csrf-token': waiter.csrf,
        'idempotency-key': `m2e-t1-open-${Date.now()}`,
      },
      body: JSON.stringify({ tableId: t1.id, guestCount: 4, primaryWaiterId: waiter.user.id }),
    });
    expect(openT1.status).toBe(201);
    const t1Session = (await openT1.json()) as { id: string; billId: string };

    const bootT1 = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://127.0.0.1:5175' },
      body: JSON.stringify({ qrId: t1.qrIdentifier }),
    });
    const bootT1Cookie = cookiePair(getSetCookies(bootT1), 'df_guest_bootstrap');
    const bootT1Body = (await bootT1.json()) as { observedSessionId: string; csrfToken: string };

    const masalaDosa = await prisma.menuItem.findFirstOrThrow({
      where: { restaurantId: ramanam.id, name: 'Masala Dosa' },
    });
    const limeSoda = await prisma.menuItem.findFirstOrThrow({
      where: { restaurantId: ramanam.id, name: 'Fresh Lime Soda (Ginger/Sweet/Salty)' },
      include: { modifierGroups: { include: { options: true } } },
    });
    const sweetOpt = limeSoda.modifierGroups[0]!.options.find((o) => o.name === 'Sweet')!;
    const filterCoffee = await prisma.menuItem.findFirstOrThrow({
      where: { restaurantId: ramanam.id, name: 'South Indian Filter Coffee' },
    });
    const thatteIdli = await prisma.menuItem.findFirstOrThrow({
      where: { restaurantId: ramanam.id, name: 'Thatte Idli' },
    });

    const o1Res = await fetch(`${baseUrl}/guest/orders/initial`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: bootT1Cookie,
        'x-csrf-token': bootT1Body.csrfToken,
        'idempotency-key': `m2e-t1-o1-${Date.now()}`,
      },
      body: JSON.stringify({
        qrId: t1.qrIdentifier,
        observedSessionId: bootT1Body.observedSessionId,
        items: [
          { menuItemId: masalaDosa.id, quantity: 2, expectedPricingVersion: masalaDosa.pricingVersion },
          { menuItemId: limeSoda.id, quantity: 1, modifierOptionIds: [sweetOpt.id], expectedPricingVersion: limeSoda.pricingVersion },
        ],
      }),
    });
    expect(o1Res.status).toBe(201);
    const o1Cookies = getSetCookies(o1Res);
    const o1Body = (await o1Res.json()) as { order: { id: string; version: number }; credentialId: string; correlationRef: string };
    const t1ProvCookie = cookiePair(o1Cookies, 'df_guest_session');
    const t1ProvCsrf = cookieVal(o1Cookies, 'df_guest_csrf');

    const acc1 = await fetch(`${baseUrl}/staff/orders/${o1Body.order.id}/accept`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({
        expectedVersion: o1Body.order.version,
        verifyGuestCredentialId: o1Body.credentialId,
        correlationRef: o1Body.correlationRef,
      }),
    });
    expect(acc1.status).toBe(200);

    const promT1 = await fetch(`${baseUrl}/guest/session/promote`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: `${bootT1Cookie}; ${t1ProvCookie}`,
        'x-csrf-token': t1ProvCsrf,
      },
      body: JSON.stringify({}),
    });
    expect(promT1.status).toBe(200);
    const t1ApprovedCookie = cookiePair(getSetCookies(promT1), 'df_guest_session');
    const t1ApprovedCsrf = cookieVal(getSetCookies(promT1), 'df_guest_csrf');

    const posRes = await fetch(`${baseUrl}/staff/sessions/${t1Session.id}/pos-orders`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: waiter.cookie,
        'x-csrf-token': waiter.csrf,
        'idempotency-key': `m2e-t1-pos-${Date.now()}`,
      },
      body: JSON.stringify({
        items: [{ menuItemId: filterCoffee.id, quantity: 1, expectedPricingVersion: filterCoffee.pricingVersion }],
      }),
    });
    expect(posRes.status).toBe(201);

    const o3Res = await fetch(`${baseUrl}/guest/orders`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: t1ApprovedCookie,
        'x-csrf-token': t1ApprovedCsrf,
        'idempotency-key': `m2e-t1-o3-${Date.now()}`,
      },
      body: JSON.stringify({
        qrId: t1.qrIdentifier,
        observedSessionId: t1Session.id,
        items: [{ menuItemId: thatteIdli.id, quantity: 1, expectedPricingVersion: thatteIdli.pricingVersion }],
      }),
    });
    expect(o3Res.status).toBe(201);
    const o3Body = (await o3Res.json()) as { id: string; version: number };

    // Running guest bill BEFORE O3 accepted excludes PENDING O3 (420 + 80 = 500 -> 525)
    const guestBillPending = await fetch(`${baseUrl}/guest/bill`, { headers: { cookie: t1ApprovedCookie } });
    expect(guestBillPending.status).toBe(200);
    const guestBillPendingJson = (await guestBillPending.json()) as GuestBillResponseDto;
    expect(guestBillPendingJson.subtotalMinor).toBe('50000');
    expect(guestBillPendingJson.totalMinor).toBe('52500');

    expect((await fetch(`${baseUrl}/guest/receipt`, { headers: { cookie: t1ApprovedCookie } })).status).toBe(404);

    // Accept O3 -> T1 subtotal 71000, CGST 1775, SGST 1775, total 74550
    const acc3 = await fetch(`${baseUrl}/staff/orders/${o3Body.id}/accept`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ expectedVersion: o3Body.version }),
    });
    expect(acc3.status).toBe(200);

    // Guest submits BILL on T1 -> CLOSING; waiter generic complete rejected; cashier begin-checkout completes BILL
    const billReqRes = await fetch(`${baseUrl}/guest/service-requests`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: t1ApprovedCookie,
        'x-csrf-token': t1ApprovedCsrf,
        'idempotency-key': `m2e-t1-billreq-${Date.now()}`,
      },
      body: JSON.stringify({ requestType: 'BILL' }),
    });
    expect(billReqRes.status).toBe(201);
    const billReq = (await billReqRes.json()) as { id: string; version: number };

    const badWaiterComplete = await fetch(`${baseUrl}/service/requests/${billReq.id}/complete`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ expectedVersion: billReq.version }),
    });
    expect(badWaiterComplete.status).toBe(409);

    const t1SessBeforeBegin = await prisma.diningSession.findUniqueOrThrow({ where: { id: t1Session.id } });
    const beginT1 = await fetch(`${baseUrl}/billing/sessions/${t1Session.id}/begin-checkout`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: cashier.cookie,
        'x-csrf-token': cashier.csrf,
        'idempotency-key': `m2e-t1-begin-${Date.now()}`,
      },
      body: JSON.stringify({ expectedVersion: t1SessBeforeBegin.version }),
    });
    expect([200, 201]).toContain(beginT1.status);
    const beginT1Detail = (await beginT1.json()) as BillingBillDetailDto;
    expect(beginT1Detail.billRequestStatus).toBe('COMPLETED');
    expect(beginT1Detail.blockers.some((b) => b.code === 'KITCHEN_PREPARATION_INCOMPLETE')).toBe(true);

    // Finalize fails while tasks are QUEUED
    expect(
      (
        await fetch(`${baseUrl}/billing/bills/${t1Session.billId}/finalize`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
          body: JSON.stringify({ expectedVersion: beginT1Detail.version }),
        })
      ).status,
    ).toBe(409);

    // Prepare T1 tasks to READY (unserved) -> READY_DISHES_UNSERVED blocker still blocks finalization!
    const t1Tasks = await prisma.kitchenTask.findMany({ where: { restaurantId: ramanam.id, orderItem: { order: { sessionId: t1Session.id } } } });
    expect(t1Tasks).toHaveLength(4);
    for (const task of t1Tasks) {
      await fetch(`${baseUrl}/kitchen/tasks/${task.id}/start`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
        body: JSON.stringify({ expectedVersion: task.version }),
      });
      await fetch(`${baseUrl}/kitchen/tasks/${task.id}/ready`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
        body: JSON.stringify({ expectedVersion: task.version + 1 }),
      });
    }
    const readyUnservedDetail = (await (
      await fetch(`${baseUrl}/billing/bills/${t1Session.billId}`, { headers: { cookie: cashier.cookie } })
    ).json()) as BillingBillDetailDto;
    expect(readyUnservedDetail.blockers.some((b) => b.code === 'READY_DISHES_UNSERVED')).toBe(true);
    expect(readyUnservedDetail.canFinalize).toBe(false);

    // Also test BLOCKED_KITCHEN_TASKS blocker on T2
    const t2Tasks = await prisma.kitchenTask.findMany({ where: { restaurantId: ramanam.id, orderItem: { order: { sessionId: t2Setup.session.id } } } });
    await prisma.kitchenTask.update({
      where: { id: t2Tasks[0]!.id },
      data: { isBlocked: true, blockedReason: 'Out of batter' },
    });
    const t2BlockedDetail = (await (
      await fetch(`${baseUrl}/billing/bills/${t2Setup.session.billId}`, { headers: { cookie: cashier.cookie } })
    ).json()) as BillingBillDetailDto;
    expect(t2BlockedDetail.blockers.some((b) => b.code === 'BLOCKED_KITCHEN_TASKS')).toBe(true);
    await prisma.kitchenTask.update({
      where: { id: t2Tasks[0]!.id },
      data: { isBlocked: false, blockedReason: null },
    });

    // Serve all 4 T1 tasks -> T1 eligible for finalization
    await fulfillAndServeAllTasks(ramanam.id, t1Session.id, kitchen, waiter);

    // Connect Socket.IO clients for Cashier, Kitchen, T1 Guest, and T2 Guest
    const cashierEvents: RealtimeInvalidationEventDto[] = [];
    const kitchenEvents: RealtimeInvalidationEventDto[] = [];
    const t1GuestEvents: RealtimeInvalidationEventDto[] = [];
    const t2GuestEvents: RealtimeInvalidationEventDto[] = [];

    const cashierSocket: Socket = createSocketClient(wsUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      extraHeaders: { origin: 'http://127.0.0.1:5175', cookie: cashier.cookie },
    });
    const kitchenSocket: Socket = createSocketClient(wsUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      extraHeaders: { origin: 'http://127.0.0.1:5175', cookie: kitchen.cookie },
    });
    const t1GuestSocket: Socket = createSocketClient(wsUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      extraHeaders: { origin: 'http://127.0.0.1:5175', cookie: t1ApprovedCookie },
    });
    const t2GuestSocket: Socket = createSocketClient(wsUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      extraHeaders: { origin: 'http://127.0.0.1:5175', cookie: t2Setup.approvedCookie },
    });

    cashierSocket.on('df:invalidation', (ev: RealtimeInvalidationEventDto) => cashierEvents.push(ev));
    kitchenSocket.on('df:invalidation', (ev: RealtimeInvalidationEventDto) => kitchenEvents.push(ev));
    t1GuestSocket.on('df:invalidation', (ev: RealtimeInvalidationEventDto) => t1GuestEvents.push(ev));
    t2GuestSocket.on('df:invalidation', (ev: RealtimeInvalidationEventDto) => t2GuestEvents.push(ev));

    await Promise.all([
      new Promise<void>((r) => cashierSocket.on('connect', () => r())),
      new Promise<void>((r) => kitchenSocket.on('connect', () => r())),
      new Promise<void>((r) => t1GuestSocket.on('connect', () => r())),
      new Promise<void>((r) => t2GuestSocket.on('connect', () => r())),
    ]);

    const preFinT1 = (await (
      await fetch(`${baseUrl}/billing/bills/${t1Session.billId}`, { headers: { cookie: cashier.cookie } })
    ).json()) as BillingBillDetailDto;
    expect(preFinT1.canFinalize).toBe(true);
    expect(preFinT1.totalMinor).toBe('74550');

    const finT1Res = await fetch(`${baseUrl}/billing/bills/${t1Session.billId}/finalize`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: cashier.cookie,
        'x-csrf-token': cashier.csrf,
        'idempotency-key': `m2e-t1-fin-${Date.now()}`,
      },
      body: JSON.stringify({ expectedVersion: preFinT1.version }),
    });
    expect([200, 201]).toContain(finT1Res.status);
    const finT1 = (await finT1Res.json()) as BillingBillDetailDto;
    expect(finT1.status).toBe('FINALIZED');
    expect(finT1.currentRevisionId).toBeTruthy();

    await waitForEvent(cashierEvents, (e) => e.type === 'bill.finalized' && e.resourceId === t1Session.billId);
    await waitForEvent(t1GuestEvents, (e) => e.type === 'bill.finalized' && e.resourceId === t1Session.billId);
    expect(kitchenEvents.some((e) => e.type === 'bill.finalized')).toBe(false);
    expect(t2GuestEvents.some((e) => e.resourceId === t1Session.billId)).toBe(false);

    // Mutate Masala Dosa price in catalog AFTER finalization -> T1 finalized revision remains ₹745.50!
    await fetch(`${baseUrl}/admin/menu/items/${masalaDosa.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: owner.cookie, 'x-csrf-token': owner.csrf },
      body: JSON.stringify({ basePriceMinor: '25000' }),
    });

    const settleT1Res = await fetch(`${baseUrl}/billing/bills/${t1Session.billId}/settle`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: cashier.cookie,
        'x-csrf-token': cashier.csrf,
        'idempotency-key': `m2e-t1-settle-${Date.now()}`,
      },
      body: JSON.stringify({
        billRevisionId: finT1.currentRevisionId,
        method: 'CASH',
        amountMinor: '74550',
        cashTenderMinor: '80000',
        outcome: 'CONFIRMED',
      }),
    });
    expect(settleT1Res.status).toBe(201);
    const settleT1 = (await settleT1Res.json()) as SettleBillResponseDto;
    expect(settleT1.bill.status).toBe('SETTLED');
    expect(settleT1.bill.totalMinor).toBe('74550');
    expect(settleT1.payment.amountMinor).toBe('74550');
    expect(settleT1.payment.cashTenderMinor).toBe('80000');
    expect(settleT1.payment.changeMinor).toBe('5450');
    expect(settleT1.receipt!.snapshot.totalPaidMinor).toBe('74550');
    expect(settleT1.receipt!.snapshot.nonFiscalNotice).toContain('Non-fiscal');

    await waitForEvent(cashierEvents, (e) => e.type === 'bill.settled' && e.resourceId === t1Session.billId);
    await waitForEvent(t1GuestEvents, (e) => e.type === 'bill.settled' && e.resourceId === t1Session.billId);
    expect(kitchenEvents.some((e) => e.type === 'bill.settled')).toBe(false);
    expect(t2GuestEvents.some((e) => e.resourceId === t1Session.billId)).toBe(false);

    // T1 Session stays CLOSING and Table stays OCCUPIED; Guest reads receipt
    const t1SessionAfter = await prisma.diningSession.findUniqueOrThrow({ where: { id: t1Session.id } });
    const t1TableAfter = await prisma.restaurantTable.findUniqueOrThrow({ where: { id: t1.id } });
    expect(t1SessionAfter.status).toBe('CLOSING');
    expect(t1TableAfter.operationalStatus).toBe('OCCUPIED');

    const t1GuestReceiptRes = await fetch(`${baseUrl}/guest/receipt`, { headers: { cookie: t1ApprovedCookie } });
    expect(t1GuestReceiptRes.status).toBe(200);
    const t1GuestReceipt = (await t1GuestReceiptRes.json()) as GuestReceiptResponseDto;
    expect(t1GuestReceipt.receipt.id).toBe(settleT1.receipt!.id);

    // T2 remains DRAFT & unpaid while T1 is settled
    const t2BillStillDraft = (await (
      await fetch(`${baseUrl}/billing/bills/${t2Setup.session.billId}`, { headers: { cookie: cashier.cookie } })
    ).json()) as BillingBillDetailDto;
    expect(t2BillStillDraft.status).toBe('DRAFT');
    expect(t2BillStillDraft.totalMinor).toBe('17850');

    // Fulfill T2 -> Cashier begin-checkout Path B (OPEN -> CLOSING) -> Finalize -> Settle via UPI_EXTERNAL
    await fulfillAndServeAllTasks(ramanam.id, t2Setup.session.id, kitchen, waiter);
    const t2SessRow = await prisma.diningSession.findUniqueOrThrow({ where: { id: t2Setup.session.id } });
    const beginT2 = await fetch(`${baseUrl}/billing/sessions/${t2Setup.session.id}/begin-checkout`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: cashier.cookie,
        'x-csrf-token': cashier.csrf,
        'idempotency-key': `m2e-t2-begin-${Date.now()}`,
      },
      body: JSON.stringify({ expectedVersion: t2SessRow.version }),
    });
    expect([200, 201]).toContain(beginT2.status);
    const beginT2Detail = (await beginT2.json()) as BillingBillDetailDto;

    const finT2Res = await fetch(`${baseUrl}/billing/bills/${t2Setup.session.billId}/finalize`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: cashier.cookie,
        'x-csrf-token': cashier.csrf,
        'idempotency-key': `m2e-t2-fin-${Date.now()}`,
      },
      body: JSON.stringify({ expectedVersion: beginT2Detail.version }),
    });
    expect([200, 201]).toContain(finT2Res.status);
    const finT2 = (await finT2Res.json()) as BillingBillDetailDto;

    const settleT2Res = await fetch(`${baseUrl}/billing/bills/${t2Setup.session.billId}/settle`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: cashier.cookie,
        'x-csrf-token': cashier.csrf,
        'idempotency-key': `m2e-t2-settle-${Date.now()}`,
      },
      body: JSON.stringify({
        billRevisionId: finT2.currentRevisionId,
        method: 'UPI_EXTERNAL',
        amountMinor: '17850',
        externalReference: 'UPI-TXN-9921',
        outcome: 'CONFIRMED',
      }),
    });
    expect(settleT2Res.status).toBe(201);

    // Combined summary: 74550 + 17850 = 92400 (NOT 80000 cash tender!), 2 receipts
    const listRes = await fetch(`${baseUrl}/billing/bills`, { headers: { cookie: cashier.cookie } });
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as BillingBillsResponseDto;
    expect(listBody.summary.collectedAmountMinor).toBe('92400');
    expect(listBody.summary.settledCount).toBe(2);

    // Reprint receipt returns identical snapshot without creating a new payment
    const reprint = (await (
      await fetch(`${baseUrl}/billing/receipts/${settleT1.receipt!.id}`, { headers: { cookie: cashier.cookie } })
    ).json()) as ReceiptDto;
    expect(reprint.id).toBe(settleT1.receipt!.id);
    expect(await prisma.payment.count({ where: { restaurantId: ramanam.id } })).toBe(2);

    // Separate T3 visit settled with CARD_EXTERNAL
    const t3Setup = await setupTableWithSingleDosa('T3');
    await fulfillAndServeAllTasks(ramanam.id, t3Setup.session.id, kitchen, waiter);
    const t3Sess = await prisma.diningSession.findUniqueOrThrow({ where: { id: t3Setup.session.id } });
    const b3 = (await (
      await fetch(`${baseUrl}/billing/sessions/${t3Setup.session.id}/begin-checkout`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
        body: JSON.stringify({ expectedVersion: t3Sess.version }),
      })
    ).json()) as BillingBillDetailDto;
    const f3 = (await (
      await fetch(`${baseUrl}/billing/bills/${t3Setup.session.billId}/finalize`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
        body: JSON.stringify({ expectedVersion: b3.version }),
      })
    ).json()) as BillingBillDetailDto;
    const s3 = await fetch(`${baseUrl}/billing/bills/${t3Setup.session.billId}/settle`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
      body: JSON.stringify({
        billRevisionId: f3.currentRevisionId,
        method: 'CARD_EXTERNAL',
        amountMinor: f3.totalMinor,
        externalReference: 'POS-BATCH-441',
        outcome: 'CONFIRMED',
      }),
    });
    expect(s3.status).toBe(201);

    cashierSocket.close();
    kitchenSocket.close();
    t1GuestSocket.close();
    t2GuestSocket.close();
  }, 90000);

  it('enforces negative financial rules, RBAC, CSRF/Origin, guest isolation, and cross-restaurant denial', async () => {
    const setup = await setupTableWithSingleDosa('T4');
    const cashier = await loginAs('cashier@ramanam.demo');
    const manager = await loginAs('manager@ramanam.demo');

    expect((await fetch(`${baseUrl}/billing/bills`)).status).toBe(401);
    expect((await fetch(`${baseUrl}/billing/bills`, { headers: { cookie: setup.waiter.cookie } })).status).toBe(403);
    expect((await fetch(`${baseUrl}/billing/bills`, { headers: { cookie: setup.kitchen.cookie } })).status).toBe(403);
    expect((await fetch(`${baseUrl}/billing/bills`, { headers: { cookie: setup.approvedCookie } })).status).toBe(401);
    expect((await fetch(`${baseUrl}/guest/bill`)).status).toBe(401);
    expect((await fetch(`${baseUrl}/guest/bill`, { headers: { cookie: setup.provCookie } })).status).toBe(401);

    // Live PROVISIONAL guest on T7 gets 403 GUEST_APPROVAL_REQUIRED
    const t7 = await prisma.restaurantTable.findFirstOrThrow({ where: { restaurantId: setup.ramanam.id, tableNumber: 'T7' } });
    await fetch(`${baseUrl}/staff/sessions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: setup.waiter.cookie, 'x-csrf-token': setup.waiter.csrf },
      body: JSON.stringify({ tableId: t7.id, guestCount: 2, primaryWaiterId: setup.waiter.user.id }),
    });
    const bootT7 = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://127.0.0.1:5175' },
      body: JSON.stringify({ qrId: t7.qrIdentifier }),
    });
    const bootT7Cookie = cookiePair(getSetCookies(bootT7), 'df_guest_bootstrap');
    const bootT7Body = (await bootT7.json()) as { observedSessionId: string; csrfToken: string };
    const dosa = await prisma.menuItem.findFirstOrThrow({ where: { restaurantId: setup.ramanam.id, name: 'Masala Dosa' } });
    const provT7Res = await fetch(`${baseUrl}/guest/orders/initial`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: bootT7Cookie,
        'x-csrf-token': bootT7Body.csrfToken,
      },
      body: JSON.stringify({
        qrId: t7.qrIdentifier,
        observedSessionId: bootT7Body.observedSessionId,
        items: [{ menuItemId: dosa.id, quantity: 1, expectedPricingVersion: dosa.pricingVersion }],
      }),
    });
    expect(provT7Res.status).toBe(201);
    const liveProvCookie = cookiePair(getSetCookies(provT7Res), 'df_guest_session');
    expect((await fetch(`${baseUrl}/guest/bill`, { headers: { cookie: liveProvCookie } })).status).toBe(403);
    expect((await fetch(`${baseUrl}/guest/receipt`, { headers: { cookie: liveProvCookie } })).status).toBe(403);

    const t4Sess = await prisma.diningSession.findUniqueOrThrow({ where: { id: setup.session.id } });
    expect(
      (
        await fetch(`${baseUrl}/billing/sessions/${setup.session.id}/begin-checkout`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': 'bad-csrf' },
          body: JSON.stringify({ expectedVersion: t4Sess.version }),
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await fetch(`${baseUrl}/billing/sessions/${setup.session.id}/begin-checkout`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            origin: 'https://evil.example',
            cookie: cashier.cookie,
            'x-csrf-token': cashier.csrf,
          },
          body: JSON.stringify({ expectedVersion: t4Sess.version }),
        })
      ).status,
    ).toBe(403);

    await fulfillAndServeAllTasks(setup.ramanam.id, setup.session.id, setup.kitchen, setup.waiter);
    const b4 = (await (
      await fetch(`${baseUrl}/billing/sessions/${setup.session.id}/begin-checkout`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
        body: JSON.stringify({ expectedVersion: t4Sess.version }),
      })
    ).json()) as BillingBillDetailDto;

    // Settling DRAFT bill rejected (409)
    expect(
      (
        await fetch(`${baseUrl}/billing/bills/${setup.session.billId}/settle`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
          body: JSON.stringify({
            billRevisionId: '00000000-0000-4000-8000-000000000000',
            method: 'CASH',
            amountMinor: b4.totalMinor,
            cashTenderMinor: b4.totalMinor,
            outcome: 'CONFIRMED',
          }),
        })
      ).status,
    ).toBe(409);

    const f4 = (await (
      await fetch(`${baseUrl}/billing/bills/${setup.session.billId}/finalize`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
        body: JSON.stringify({ expectedVersion: b4.version }),
      })
    ).json()) as BillingBillDetailDto;

    const revId = f4.currentRevisionId!;
    const payable = BigInt(f4.totalMinor);

    const badPayloads = [
      { billRevisionId: revId, method: 'CASH', amountMinor: payable.toString(), cashTenderMinor: (payable - 1n).toString(), outcome: 'CONFIRMED' },
      { billRevisionId: revId, method: 'CASH', amountMinor: (payable + 1n).toString(), cashTenderMinor: (payable + 1n).toString(), outcome: 'CONFIRMED' },
      { billRevisionId: revId, method: 'CASH', amountMinor: '0', cashTenderMinor: '100', outcome: 'CONFIRMED' },
      { billRevisionId: revId, method: 'CASH', amountMinor: '178.50', cashTenderMinor: '200', outcome: 'CONFIRMED' },
      { billRevisionId: revId, method: 'UPI_EXTERNAL', amountMinor: payable.toString(), cashTenderMinor: payable.toString(), outcome: 'CONFIRMED' },
      { billRevisionId: revId, method: 'CASH', amountMinor: payable.toString(), cashTenderMinor: payable.toString(), outcome: 'UNCERTAIN' },
      { billRevisionId: revId, method: 'CASH', amountMinor: payable.toString(), cashTenderMinor: payable.toString(), outcome: 'FAILED' },
      { billRevisionId: '00000000-0000-4000-8000-000000000000', method: 'CASH', amountMinor: payable.toString(), cashTenderMinor: payable.toString(), outcome: 'CONFIRMED' },
    ];
    for (const payload of badPayloads) {
      const r = await fetch(`${baseUrl}/billing/bills/${setup.session.billId}/settle`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
        body: JSON.stringify(payload),
      });
      expect([400, 409, 422]).toContain(r.status);
    }

    // Cross-restaurant synthetic second restaurant access denied (404)
    const otherRest = await prisma.restaurant.create({
      data: { name: 'Synthetic Bistro', slug: `synth-bistro-${Date.now()}` },
    });
    const otherUser = await prisma.user.create({
      data: {
        restaurantId: otherRest.id,
        name: 'Other Cashier',
        login: `other-cashier-${Date.now()}@synth.test`,
        passwordHash: (await prisma.user.findFirstOrThrow({ where: { login: 'cashier@ramanam.demo' } })).passwordHash,
        active: true,
        userRoles: { create: { roleId: (await prisma.role.findUniqueOrThrow({ where: { key: 'CASHIER' } })).id } },
      },
    });
    const otherLogin = await loginAs(otherUser.login);
    expect((await fetch(`${baseUrl}/billing/bills/${setup.session.billId}`, { headers: { cookie: otherLogin.cookie } })).status).toBe(404);
    expect(
      (
        await fetch(`${baseUrl}/billing/bills/${setup.session.billId}/settle`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: otherLogin.cookie, 'x-csrf-token': otherLogin.csrf },
          body: JSON.stringify({ billRevisionId: revId, method: 'CASH', amountMinor: payable.toString(), cashTenderMinor: payable.toString(), outcome: 'CONFIRMED' }),
        })
      ).status,
    ).toBe(404);

    // Manager authorized settlement succeeds
    const mgrSettle = await fetch(`${baseUrl}/billing/bills/${setup.session.billId}/settle`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: manager.cookie, 'x-csrf-token': manager.csrf },
      body: JSON.stringify({ billRevisionId: revId, method: 'CASH', amountMinor: payable.toString(), cashTenderMinor: payable.toString(), outcome: 'CONFIRMED' }),
    });
    expect(mgrSettle.status).toBe(201);

    // Duplicate settlement rejected (409)
    expect(
      (
        await fetch(`${baseUrl}/billing/bills/${setup.session.billId}/settle`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
          body: JSON.stringify({ billRevisionId: revId, method: 'UPI_EXTERNAL', amountMinor: payable.toString(), outcome: 'CONFIRMED' }),
        })
      ).status,
    ).toBe(409);

    // Revoked guest denied /guest/bill and /guest/receipt
    await prisma.guestCredential.updateMany({
      where: { sessionId: setup.session.id, status: 'APPROVED' },
      data: { status: 'REVOKED', revokedAt: new Date() },
    });
    expect((await fetch(`${baseUrl}/guest/bill`, { headers: { cookie: setup.approvedCookie } })).status).toBe(401);
    expect((await fetch(`${baseUrl}/guest/receipt`, { headers: { cookie: setup.approvedCookie } })).status).toBe(401);
  }, 60000);

  it('enforces concurrency races, idempotency replay/conflict, failure-injection rollback, and live PostgreSQL financial constraints', async () => {
    const setup = await setupTableWithSingleDosa('T5');
    const cashier = await loginAs('cashier@ramanam.demo');
    const manager = await loginAs('manager@ramanam.demo');
    await fulfillAndServeAllTasks(setup.ramanam.id, setup.session.id, setup.kitchen, setup.waiter);

    // Checkout vs order acceptance race (T5 is still OPEN)
    const t5Sess = await prisma.diningSession.findUniqueOrThrow({ where: { id: setup.session.id } });
    const thatteIdli = await prisma.menuItem.findFirstOrThrow({
      where: { restaurantId: setup.ramanam.id, name: 'Thatte Idli' },
    });
    const [raceCheckout, raceOrder] = await Promise.all([
      fetch(`${baseUrl}/billing/sessions/${setup.session.id}/begin-checkout`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
        body: JSON.stringify({ expectedVersion: t5Sess.version }),
      }),
      fetch(`${baseUrl}/staff/sessions/${setup.session.id}/pos-orders`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: setup.waiter.cookie, 'x-csrf-token': setup.waiter.csrf },
        body: JSON.stringify({ items: [{ menuItemId: thatteIdli.id, quantity: 1 }] }),
      }),
    ]);
    expect([200, 201]).toContain(raceCheckout.status);
    expect([201, 409]).toContain(raceOrder.status);
    if (raceOrder.status === 201) {
      await fulfillAndServeAllTasks(setup.ramanam.id, setup.session.id, setup.kitchen, setup.waiter);
    }

    const billPreFin = (await (
      await fetch(`${baseUrl}/billing/bills/${setup.session.billId}`, { headers: { cookie: cashier.cookie } })
    ).json()) as BillingBillDetailDto;

    // Dual finalization race -> 1 wins, 1 loses with 409, exactly 1 BillRevision
    const [finA, finB] = await Promise.all([
      fetch(`${baseUrl}/billing/bills/${setup.session.billId}/finalize`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
        body: JSON.stringify({ expectedVersion: billPreFin.version }),
      }),
      fetch(`${baseUrl}/billing/bills/${setup.session.billId}/finalize`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: manager.cookie, 'x-csrf-token': manager.csrf },
        body: JSON.stringify({ expectedVersion: billPreFin.version }),
      }),
    ]);
    expect([finA, finB].filter((r) => r.status === 200 || r.status === 201)).toHaveLength(1);
    expect([finA, finB].filter((r) => r.status === 409)).toHaveLength(1);
    expect(await prisma.billRevision.count({ where: { billId: setup.session.billId } })).toBe(1);

    const finalized = (await (
      await fetch(`${baseUrl}/billing/bills/${setup.session.billId}`, { headers: { cookie: cashier.cookie } })
    ).json()) as BillingBillDetailDto;
    const revId = finalized.currentRevisionId!;

    // Failure injection rollback
    for (const stage of ['AFTER_PAYMENT_INSERT', 'AFTER_RECEIPT_INSERT', 'AFTER_BILL_SETTLE_UPDATE'] as const) {
      billingService.setTestFailureHook((s) => {
        if (s === stage) throw new Error(`Injected failure at ${stage}`);
      });
      const failRes = await fetch(`${baseUrl}/billing/bills/${setup.session.billId}/settle`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: cashier.cookie,
          'x-csrf-token': cashier.csrf,
          'idempotency-key': `fail-probe-${stage}`,
        },
        body: JSON.stringify({
          billRevisionId: revId,
          method: 'CASH',
          amountMinor: finalized.totalMinor,
          cashTenderMinor: finalized.totalMinor,
          outcome: 'CONFIRMED',
        }),
      });
      expect(failRes.status).toBe(500);
      expect(await prisma.payment.count({ where: { billId: setup.session.billId } })).toBe(0);
      expect(await prisma.receipt.count({ where: { billId: setup.session.billId } })).toBe(0);
      expect((await prisma.bill.findUniqueOrThrow({ where: { id: setup.session.billId } })).status).toBe('FINALIZED');
    }
    billingService.setTestFailureHook(null);

    // Dual settlement race -> 1 wins, 1 loses with 409, exactly 1 Payment + 1 Receipt
    const [settleA, settleB] = await Promise.all([
      fetch(`${baseUrl}/billing/bills/${setup.session.billId}/settle`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
        body: JSON.stringify({
          billRevisionId: revId,
          method: 'CASH',
          amountMinor: finalized.totalMinor,
          cashTenderMinor: finalized.totalMinor,
          outcome: 'CONFIRMED',
        }),
      }),
      fetch(`${baseUrl}/billing/bills/${setup.session.billId}/settle`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: manager.cookie, 'x-csrf-token': manager.csrf },
        body: JSON.stringify({
          billRevisionId: revId,
          method: 'UPI_EXTERNAL',
          amountMinor: finalized.totalMinor,
          outcome: 'CONFIRMED',
        }),
      }),
    ]);
    expect([settleA, settleB].filter((r) => r.status === 201)).toHaveLength(1);
    expect([settleA, settleB].filter((r) => r.status === 409)).toHaveLength(1);
    expect(await prisma.payment.count({ where: { billId: setup.session.billId, status: 'EFFECTIVE' } })).toBe(1);
    expect(await prisma.receipt.count({ where: { billId: setup.session.billId } })).toBe(1);

    // Idempotent retry & conflict on T6
    const t6Setup = await setupTableWithSingleDosa('T6');
    await fulfillAndServeAllTasks(t6Setup.ramanam.id, t6Setup.session.id, t6Setup.kitchen, t6Setup.waiter);
    const t6Sess = await prisma.diningSession.findUniqueOrThrow({ where: { id: t6Setup.session.id } });
    const b6 = (await (
      await fetch(`${baseUrl}/billing/sessions/${t6Setup.session.id}/begin-checkout`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
        body: JSON.stringify({ expectedVersion: t6Sess.version }),
      })
    ).json()) as BillingBillDetailDto;
    const f6 = (await (
      await fetch(`${baseUrl}/billing/bills/${t6Setup.session.billId}/finalize`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
        body: JSON.stringify({ expectedVersion: b6.version }),
      })
    ).json()) as BillingBillDetailDto;

    const idemKey = `m2e-idem-${Date.now()}`;
    const [r1, r2] = await Promise.all([
      fetch(`${baseUrl}/billing/bills/${t6Setup.session.billId}/settle`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: cashier.cookie,
          'x-csrf-token': cashier.csrf,
          'idempotency-key': idemKey,
        },
        body: JSON.stringify({
          billRevisionId: f6.currentRevisionId,
          method: 'CASH',
          amountMinor: f6.totalMinor,
          cashTenderMinor: f6.totalMinor,
          outcome: 'CONFIRMED',
        }),
      }),
      fetch(`${baseUrl}/billing/bills/${t6Setup.session.billId}/settle`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: cashier.cookie,
          'x-csrf-token': cashier.csrf,
          'idempotency-key': idemKey,
        },
        body: JSON.stringify({
          billRevisionId: f6.currentRevisionId,
          method: 'CASH',
          amountMinor: f6.totalMinor,
          cashTenderMinor: f6.totalMinor,
          outcome: 'CONFIRMED',
        }),
      }),
    ]);
    expect([r1.status, r2.status].some((s) => s === 201)).toBe(true);
    expect(await prisma.payment.count({ where: { billId: t6Setup.session.billId, status: 'EFFECTIVE' } })).toBe(1);
    expect(await prisma.receipt.count({ where: { billId: t6Setup.session.billId } })).toBe(1);

    const conflictRes = await fetch(`${baseUrl}/billing/bills/${t6Setup.session.billId}/settle`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: cashier.cookie,
        'x-csrf-token': cashier.csrf,
        'idempotency-key': idemKey,
      },
      body: JSON.stringify({
        billRevisionId: f6.currentRevisionId,
        method: 'UPI_EXTERNAL',
        amountMinor: f6.totalMinor,
        outcome: 'CONFIRMED',
      }),
    });
    expect(conflictRes.status).toBe(409);

    // Live PostgreSQL constraint probes
    await expect(
      prisma.payment.create({
        data: {
          restaurantId: t6Setup.ramanam.id,
          billId: t6Setup.session.billId,
          billRevisionId: f6.currentRevisionId!,
          status: 'EFFECTIVE',
          method: 'CASH',
          amountMinor: BigInt(f6.totalMinor),
          cashTenderMinor: BigInt(f6.totalMinor),
          changeMinor: 0n,
          recordedByUserId: cashier.user.id,
        },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.payment.create({
        data: {
          restaurantId: t6Setup.ramanam.id,
          billId: t6Setup.session.billId,
          billRevisionId: f6.currentRevisionId!,
          status: 'FAILED',
          method: 'CASH',
          amountMinor: BigInt(f6.totalMinor),
          cashTenderMinor: BigInt(f6.totalMinor),
          changeMinor: 1n,
          recordedByUserId: cashier.user.id,
        },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.billRevision.create({
        data: {
          restaurantId: t6Setup.ramanam.id,
          billId: t6Setup.session.billId,
          revisionNumber: 2,
          status: 'CURRENT',
          subtotalMinor: 100n,
          cgstMinor: 3n,
          sgstMinor: 3n,
          totalMinor: 106n,
          snapshotJson: {},
          finalizedByUserId: cashier.user.id,
        },
      }),
    ).rejects.toThrow();
  }, 90_000);

  it('M2E-F01 & V04: rejects empty/zero-total begin-checkout and finalization with zero side effects, and clears blockers after finalization/settlement', async () => {
    const waiter = await loginAs('waiter@ramanam.demo');
    const cashier = await loginAs('cashier@ramanam.demo');
    const ramanam = await prisma.restaurant.findFirstOrThrow({ where: { slug: 'ramanam' } });
    const area = await prisma.diningArea.findFirstOrThrow({ where: { restaurantId: ramanam.id } });
    const tEmpty = await prisma.restaurantTable.create({
      data: {
        restaurantId: ramanam.id,
        areaId: area.id,
        tableNumber: 'T99',
        capacity: 2,
        qrIdentifier: `tbl_m2e_empty_${Date.now()}`,
      },
    });

    const openRes = await fetch(`${baseUrl}/staff/sessions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ tableId: tEmpty.id, guestCount: 2, primaryWaiterId: waiter.user.id }),
    });
    expect(openRes.status).toBe(201);
    const openSession = (await openRes.json()) as { id: string; billId: string; version: number };

    // Detail should show EMPTY_BILL blocker and disable beginCheckout/finalize
    const emptyDetailRes = await fetch(`${baseUrl}/billing/bills/${openSession.billId}`, {
      headers: { cookie: cashier.cookie },
    });
    expect(emptyDetailRes.status).toBe(200);
    const emptyDetail = (await emptyDetailRes.json()) as BillingBillDetailDto;
    expect(emptyDetail.canBeginCheckout).toBe(false);
    expect(emptyDetail.canFinalize).toBe(false);
    expect(emptyDetail.blockers.some((b) => b.code === 'EMPTY_BILL')).toBe(true);

    // Reject begin-checkout on empty bill
    const beginEmptyRes = await fetch(`${baseUrl}/billing/sessions/${openSession.id}/begin-checkout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
      body: JSON.stringify({ expectedVersion: openSession.version }),
    });
    expect(beginEmptyRes.status).toBe(409);
    const beginEmptyErr = (await beginEmptyRes.json()) as { error?: { code?: string } };
    expect(beginEmptyErr.error?.code).toBe('EMPTY_OR_ZERO_TOTAL_BILL');

    // Session must remain OPEN (not stranded in CLOSING)
    const afterBeginSess = await prisma.diningSession.findUniqueOrThrow({ where: { id: openSession.id } });
    expect(afterBeginSess.status).toBe('OPEN');
    expect(afterBeginSess.checkoutStartedAt).toBeNull();

    // Even if session is CLOSING without bill items (e.g., guest BILL request), finalize must reject
    await prisma.diningSession.update({
      where: { id: openSession.id },
      data: { status: 'CLOSING', checkoutStartedAt: new Date(), version: { increment: 1 } },
    });
    const finEmptyRes = await fetch(`${baseUrl}/billing/bills/${openSession.billId}/finalize`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
      body: JSON.stringify({ expectedVersion: emptyDetail.version }),
    });
    expect(finEmptyRes.status).toBe(409);
    const finEmptyErr = (await finEmptyRes.json()) as { error?: { code?: string } };
    expect(finEmptyErr.error?.code).toBe('EMPTY_OR_ZERO_TOTAL_BILL');

    // Assert persisted zero-side-effect invariants
    const billAfter = await prisma.bill.findUniqueOrThrow({ where: { id: openSession.billId } });
    expect(billAfter.status).toBe('DRAFT');
    expect(billAfter.currentRevisionId).toBeNull();
    expect(billAfter.totalMinor).toBe(0n);
    expect(await prisma.billRevision.count({ where: { billId: openSession.billId } })).toBe(0);
    expect(await prisma.payment.count({ where: { billId: openSession.billId } })).toBe(0);
    expect(await prisma.receipt.count({ where: { billId: openSession.billId } })).toBe(0);
    expect(
      await prisma.operationalEvent.count({
        where: { aggregateId: openSession.billId, eventType: 'bill.finalized' },
      }),
    ).toBe(0);
    expect(
      await prisma.auditLog.count({
        where: { targetId: openSession.billId, action: 'billing.finalized' },
      }),
    ).toBe(0);

    // Clean up empty T8 session so T8 can be reused for V04 positive finalization/settlement check
    await prisma.waiterAssignment.deleteMany({ where: { sessionId: openSession.id } });
    await prisma.bill.delete({ where: { id: openSession.billId } });
    await prisma.diningSession.delete({ where: { id: openSession.id } });

    // V04: positive bill on a fresh table T98 -> once FINALIZED and SETTLED, blockerCount must be 0
    await prisma.restaurantTable.create({
      data: {
        restaurantId: ramanam.id,
        areaId: area.id,
        tableNumber: 'T98',
        capacity: 4,
        qrIdentifier: `tbl_m2e_v04_${Date.now()}`,
      },
    });
    const t7Setup = await setupTableWithSingleDosa('T98');
    await fulfillAndServeAllTasks(t7Setup.ramanam.id, t7Setup.session.id, t7Setup.kitchen, t7Setup.waiter);
    const s7 = await prisma.diningSession.findUniqueOrThrow({ where: { id: t7Setup.session.id } });
    const bc7Res = await fetch(`${baseUrl}/billing/sessions/${t7Setup.session.id}/begin-checkout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
      body: JSON.stringify({ expectedVersion: s7.version }),
    });
    expect(bc7Res.status).toBe(201);
    const bc7 = (await bc7Res.json()) as BillingBillDetailDto;

    const fin7Res = await fetch(`${baseUrl}/billing/bills/${t7Setup.session.billId}/finalize`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
      body: JSON.stringify({ expectedVersion: bc7.version }),
    });
    expect(fin7Res.status).toBe(201);
    const fin7 = (await fin7Res.json()) as BillingBillDetailDto;
    expect(fin7.blockerCount).toBe(0);
    expect(fin7.blockers).toEqual([]);

    const settle7Res = await fetch(`${baseUrl}/billing/bills/${t7Setup.session.billId}/settle`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
      body: JSON.stringify({
        billRevisionId: fin7.currentRevisionId,
        method: 'UPI_EXTERNAL',
        amountMinor: fin7.totalMinor,
        outcome: 'CONFIRMED',
      }),
    });
    expect(settle7Res.status).toBe(201);

    const listRes = await fetch(`${baseUrl}/billing/bills`, { headers: { cookie: cashier.cookie } });
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as { bills: Array<{ id: string; status: string; blockerCount: number }> };
    const settledSummary = listBody.bills.find((b) => b.id === t7Setup.session.billId);
    expect(settledSummary?.status).toBe('SETTLED');
    expect(settledSummary?.blockerCount).toBe(0);
  }, 45000);

  it('M2E-F01: rejects empty guest BILL requests without side effects and safely continues through positive checkout', async () => {
    const waiter = await loginAs('waiter@ramanam.demo');
    const kitchen = await loginAs('kitchen@ramanam.demo');
    const cashier = await loginAs('cashier@ramanam.demo');
    const restaurant = await prisma.restaurant.findUniqueOrThrow({ where: { slug: 'ramanam' } });
    const area = await prisma.diningArea.findFirstOrThrow({ where: { restaurantId: restaurant.id } });
    const table = await prisma.restaurantTable.create({
      data: {
        restaurantId: restaurant.id,
        areaId: area.id,
        tableNumber: 'T97',
        capacity: 2,
        qrIdentifier: `tbl_m2e_f01_${Date.now()}`,
      },
    });

    const opened = await fetch(`${baseUrl}/staff/sessions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: waiter.cookie,
        'x-csrf-token': waiter.csrf,
        'idempotency-key': `m2e-f01-open-${Date.now()}`,
      },
      body: JSON.stringify({ tableId: table.id, guestCount: 2, primaryWaiterId: waiter.user.id }),
    });
    expect(opened.status).toBe(201);
    const session = (await opened.json()) as { id: string; billId: string };

    const bootstrap = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://127.0.0.1:5175' },
      body: JSON.stringify({ qrId: table.qrIdentifier }),
    });
    expect(bootstrap.status).toBe(200);
    const bootstrapCookies = getSetCookies(bootstrap);
    const bootstrapCookie = cookiePair(bootstrapCookies, 'df_guest_bootstrap');
    const bootstrapBody = (await bootstrap.json()) as { observedSessionId: string; csrfToken: string };

    const masalaDosa = await prisma.menuItem.findFirstOrThrow({
      where: { restaurantId: restaurant.id, name: 'Masala Dosa' },
    });
    const firstOrderResponse = await fetch(`${baseUrl}/guest/orders/initial`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: bootstrapCookie,
        'x-csrf-token': bootstrapBody.csrfToken,
        'idempotency-key': `m2e-f01-first-order-${Date.now()}`,
      },
      body: JSON.stringify({
        qrId: table.qrIdentifier,
        observedSessionId: bootstrapBody.observedSessionId,
        items: [{ menuItemId: masalaDosa.id, quantity: 1, expectedPricingVersion: masalaDosa.pricingVersion }],
      }),
    });
    expect(firstOrderResponse.status).toBe(201);
    const firstOrderCookies = getSetCookies(firstOrderResponse);
    const firstOrderBody = (await firstOrderResponse.json()) as {
      order: { id: string; version: number };
      credentialId: string;
      correlationRef: string;
    };
    const provisionalCookie = cookiePair(firstOrderCookies, 'df_guest_session');
    const provisionalCsrf = cookieVal(firstOrderCookies, 'df_guest_csrf');
    expect((await prisma.order.findUniqueOrThrow({ where: { id: firstOrderBody.order.id } })).decisionStatus).toBe('PENDING');

    // Verify the browser separately from the pending-order decision, then promote that same browser.
    const verified = await fetch(`${baseUrl}/staff/sessions/${session.id}/approve-guest`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({
        credentialId: firstOrderBody.credentialId,
        correlationRef: firstOrderBody.correlationRef,
        expectedVersion: 1,
      }),
    });
    expect(verified.status).toBe(200);

    const promoted = await fetch(`${baseUrl}/guest/session/promote`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: `${bootstrapCookie}; ${provisionalCookie}`,
        'x-csrf-token': provisionalCsrf,
      },
      body: JSON.stringify({}),
    });
    expect(promoted.status).toBe(200);
    const approvedCookies = getSetCookies(promoted);
    const approvedCookie = cookiePair(approvedCookies, 'df_guest_session');
    const approvedCsrf = cookieVal(approvedCookies, 'df_guest_csrf');

    const requestBill = (idempotencyKey: string, notes?: string) =>
      fetch(`${baseUrl}/guest/service-requests`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://127.0.0.1:5175',
          cookie: approvedCookie,
          'x-csrf-token': approvedCsrf,
          'idempotency-key': idempotencyKey,
        },
        body: JSON.stringify({ requestType: 'BILL', ...(notes ? { notes } : {}) }),
      });

    const guestRequestAuditsBefore = await prisma.auditLog.count({
      where: { restaurantId: restaurant.id, actorType: 'GUEST', action: 'service.requested' },
    });
    const guestRequestEventsBefore = await prisma.operationalEvent.findMany({
      where: { restaurantId: restaurant.id, aggregateType: 'ServiceRequest', eventType: 'service.requested' },
      select: { id: true },
    });
    const guestRequestOutboxBefore = await prisma.eventOutbox.count({
      where: { eventId: { in: guestRequestEventsBefore.map((event) => event.id) } },
    });
    const emptyBillKey = `m2e-f01-empty-bill-${Date.now()}`;

    const assertEmptyBillRejectedWithoutSideEffects = async (idempotencyKey: string) => {
      const beforeSession = await prisma.diningSession.findUniqueOrThrow({ where: { id: session.id } });
      const beforeBill = await prisma.bill.findUniqueOrThrow({ where: { id: session.billId } });
      expect(beforeSession.status).toBe('OPEN');
      expect(beforeBill.status).toBe('DRAFT');
      expect(beforeBill.totalMinor).toBe(0n);
      expect(await prisma.billItem.count({ where: { billId: session.billId, voidedAt: null } })).toBe(0);

      const failedBillRequest = await requestBill(idempotencyKey);
      expect(failedBillRequest.status).toBe(409);
      const error = (await failedBillRequest.json()) as { error?: { code?: string; message?: string } };
      expect(error.error?.code).toBe('EMPTY_OR_ZERO_TOTAL_BILL');
      expect(error.error?.message).toBe('Your bill has no accepted items yet. You can continue ordering.');

      const [afterSession, afterBill, guestCredential, currentTable] = await Promise.all([
        prisma.diningSession.findUniqueOrThrow({ where: { id: session.id } }),
        prisma.bill.findUniqueOrThrow({ where: { id: session.billId } }),
        prisma.guestCredential.findUniqueOrThrow({ where: { id: firstOrderBody.credentialId } }),
        prisma.restaurantTable.findUniqueOrThrow({ where: { id: table.id } }),
      ]);
      expect(afterSession.status).toBe('OPEN');
      expect(afterSession.checkoutStartedAt).toBe(beforeSession.checkoutStartedAt);
      expect(afterSession.version).toBe(beforeSession.version);
      expect(afterBill.status).toBe('DRAFT');
      expect(afterBill.totalMinor).toBe(0n);
      expect(afterBill.currentRevisionId).toBeNull();
      expect(afterBill.version).toBe(beforeBill.version);
      expect(guestCredential.status).toBe('APPROVED');
      expect(guestCredential.revokedAt).toBeNull();
      expect(currentTable.operationalStatus).toBe('OCCUPIED');
      expect(await prisma.serviceRequest.count({ where: { sessionId: session.id } })).toBe(0);
      expect(await prisma.billRevision.count({ where: { billId: session.billId } })).toBe(0);
      expect(await prisma.payment.count({ where: { billId: session.billId } })).toBe(0);
      expect(await prisma.receipt.count({ where: { billId: session.billId } })).toBe(0);
      expect(
        await prisma.auditLog.count({ where: { targetType: 'dining_session', targetId: session.id, action: 'session.closing' } }),
      ).toBe(0);
      expect(
        await prisma.auditLog.count({ where: { targetType: 'bill', targetId: session.billId, action: 'billing.finalized' } }),
      ).toBe(0);

      const closingEvents = await prisma.operationalEvent.findMany({
        where: { aggregateId: session.id, eventType: 'session.closing' },
        select: { id: true },
      });
      expect(closingEvents).toHaveLength(0);
      expect(
        await prisma.eventOutbox.count({ where: { eventId: { in: closingEvents.map((event) => event.id) } } }),
      ).toBe(0);
      expect(
        await prisma.auditLog.count({
          where: { restaurantId: restaurant.id, actorType: 'GUEST', action: 'service.requested' },
        }),
      ).toBe(guestRequestAuditsBefore);
      const guestRequestEventsAfter = await prisma.operationalEvent.findMany({
        where: { restaurantId: restaurant.id, aggregateType: 'ServiceRequest', eventType: 'service.requested' },
        select: { id: true },
      });
      expect(guestRequestEventsAfter.map((event) => event.id)).toEqual(guestRequestEventsBefore.map((event) => event.id));
      expect(
        await prisma.eventOutbox.count({ where: { eventId: { in: guestRequestEventsAfter.map((event) => event.id) } } }),
      ).toBe(guestRequestOutboxBefore);
      expect(
        await prisma.idempotencyRecord.findUnique({
          where: {
            actorScope_operation_idempotencyKey: {
              actorScope: `guest:${firstOrderBody.credentialId}`,
              operation: 'guest.service.request',
              idempotencyKey,
            },
          },
        }),
      ).toBeNull();

      const guestSessionResponse = await fetch(`${baseUrl}/guest/session`, { headers: { cookie: approvedCookie } });
      expect(guestSessionResponse.status).toBe(200);
      const guestStatus = (await guestSessionResponse.json()) as { status: string; sessionStatus: string };
      expect(guestStatus.status).toBe('APPROVED');
      expect(guestStatus.sessionStatus).toBe('OPEN');
    };

    // A pending-only order is not an accepted charge and cannot start checkout.
    await assertEmptyBillRejectedWithoutSideEffects(emptyBillKey);

    const rejected = await fetch(`${baseUrl}/staff/orders/${firstOrderBody.order.id}/reject`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ expectedVersion: firstOrderBody.order.version, reason: 'Unavailable for this visit' }),
    });
    expect(rejected.status).toBe(200);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: firstOrderBody.order.id } })).decisionStatus).toBe('REJECTED');
    expect((await prisma.guestCredential.findUniqueOrThrow({ where: { id: firstOrderBody.credentialId } })).status).toBe('APPROVED');

    // Reusing the failed request key re-evaluates the still-invalid operation; no failed key was persisted.
    await assertEmptyBillRejectedWithoutSideEffects(emptyBillKey);

    // Other ordinary service requests remain usable while the visit stays OPEN.
    const water = await fetch(`${baseUrl}/guest/service-requests`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: approvedCookie,
        'x-csrf-token': approvedCsrf,
        'idempotency-key': `m2e-f01-water-${Date.now()}`,
      },
      body: JSON.stringify({ requestType: 'WATER' }),
    });
    expect(water.status).toBe(201);
    const waterRequest = (await water.json()) as { id: string; version: number };
    expect((await prisma.diningSession.findUniqueOrThrow({ where: { id: session.id } })).status).toBe('OPEN');
    const completeWater = await fetch(`${baseUrl}/service/requests/${waterRequest.id}/complete`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ expectedVersion: waterRequest.version }),
    });
    expect([200, 201]).toContain(completeWater.status);

    // The approved guest remains able to submit another real Ramanam order.
    const secondOrderResponse = await fetch(`${baseUrl}/guest/orders`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: approvedCookie,
        'x-csrf-token': approvedCsrf,
        'idempotency-key': `m2e-f01-positive-order-${Date.now()}`,
      },
      body: JSON.stringify({
        qrId: table.qrIdentifier,
        observedSessionId: session.id,
        items: [{ menuItemId: masalaDosa.id, quantity: 1, expectedPricingVersion: masalaDosa.pricingVersion }],
      }),
    });
    expect(secondOrderResponse.status).toBe(201);
    const secondOrder = (await secondOrderResponse.json()) as { id: string; version: number };
    expect((await prisma.bill.findUniqueOrThrow({ where: { id: session.billId } })).totalMinor).toBe(0n);

    // Race guest checkout initiation with acceptance. The session lock permits either a clean empty rejection
    // followed by acceptance/retry, or acceptance followed by a successful positive-value BILL request.
    const raceBillKey = `m2e-f01-race-bill-${Date.now()}`;
    const [acceptedOrder, racedBillRequest] = await Promise.all([
      fetch(`${baseUrl}/staff/orders/${secondOrder.id}/accept`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: waiter.cookie,
          'x-csrf-token': waiter.csrf,
          'idempotency-key': `m2e-f01-accept-${Date.now()}`,
        },
        body: JSON.stringify({ expectedVersion: secondOrder.version }),
      }),
      requestBill(raceBillKey),
    ]);
    expect(acceptedOrder.status).toBe(200);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: secondOrder.id } })).decisionStatus).toBe('ACCEPTED');
    expect([201, 409]).toContain(racedBillRequest.status);

    let billRequestResponse = racedBillRequest;
    if (racedBillRequest.status === 409) {
      const raceError = (await racedBillRequest.json()) as { error?: { code?: string } };
      expect(raceError.error?.code).toBe('EMPTY_OR_ZERO_TOTAL_BILL');
      const [openSession, positiveBill] = await Promise.all([
        prisma.diningSession.findUniqueOrThrow({ where: { id: session.id } }),
        prisma.bill.findUniqueOrThrow({ where: { id: session.billId } }),
      ]);
      expect(openSession.status).toBe('OPEN');
      expect(openSession.checkoutStartedAt).toBeNull();
      expect(positiveBill.status).toBe('DRAFT');
      expect(positiveBill.totalMinor).toBe(17850n);
      expect(await prisma.billItem.count({ where: { billId: session.billId, voidedAt: null } })).toBe(1);
      billRequestResponse = await requestBill(raceBillKey);
    }

    expect(billRequestResponse.status).toBe(201);
    const billRequest = (await billRequestResponse.json()) as { id: string; status: string };
    expect(billRequest.status).toBe('OPEN');
    const billReplay = await requestBill(raceBillKey);
    expect(billReplay.status).toBe(201);
    expect(((await billReplay.json()) as { id: string }).id).toBe(billRequest.id);

    const conflictingReplay = await requestBill(raceBillKey, 'different payload');
    expect(conflictingReplay.status).toBe(409);
    expect(((await conflictingReplay.json()) as { error?: { code?: string } }).error?.code).toBe('IDEMPOTENCY_CONFLICT');

    const duplicateBill = await requestBill(`m2e-f01-duplicate-${Date.now()}`);
    expect(duplicateBill.status).toBe(409);
    expect(((await duplicateBill.json()) as { error?: { code?: string } }).error?.code).toBe('SESSION_NOT_OPEN');
    expect(await prisma.serviceRequest.count({ where: { sessionId: session.id, requestType: 'BILL' } })).toBe(1);

    const closingSession = await prisma.diningSession.findUniqueOrThrow({ where: { id: session.id } });
    expect(closingSession.status).toBe('CLOSING');
    expect(closingSession.checkoutStartedAt).not.toBeNull();
    const positiveBill = await prisma.bill.findUniqueOrThrow({ where: { id: session.billId } });
    expect(positiveBill.status).toBe('DRAFT');
    expect(positiveBill.subtotalMinor).toBe(17000n);
    expect(positiveBill.cgstMinor).toBe(425n);
    expect(positiveBill.sgstMinor).toBe(425n);
    expect(positiveBill.totalMinor).toBe(17850n);
    expect(await prisma.billItem.count({ where: { billId: session.billId, voidedAt: null } })).toBe(1);

    await fulfillAndServeAllTasks(restaurant.id, session.id, kitchen, waiter);
    const checkout = await fetch(`${baseUrl}/billing/sessions/${session.id}/begin-checkout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
      body: JSON.stringify({ expectedVersion: closingSession.version }),
    });
    expect([200, 201]).toContain(checkout.status);
    const checkoutBill = (await checkout.json()) as BillingBillDetailDto;
    expect(checkoutBill.billRequestStatus).toBe('COMPLETED');
    expect(checkoutBill.totalMinor).toBe('17850');

    const finalizedResponse = await fetch(`${baseUrl}/billing/bills/${session.billId}/finalize`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: cashier.cookie,
        'x-csrf-token': cashier.csrf,
        'idempotency-key': `m2e-f01-finalize-${Date.now()}`,
      },
      body: JSON.stringify({ expectedVersion: checkoutBill.version }),
    });
    expect([200, 201]).toContain(finalizedResponse.status);
    const finalizedBill = (await finalizedResponse.json()) as BillingBillDetailDto;
    expect(finalizedBill.currentRevisionId).toBeTruthy();

    const settlementResponse = await fetch(`${baseUrl}/billing/bills/${session.billId}/settle`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: cashier.cookie,
        'x-csrf-token': cashier.csrf,
        'idempotency-key': `m2e-f01-settle-${Date.now()}`,
      },
      body: JSON.stringify({
        billRevisionId: finalizedBill.currentRevisionId,
        method: 'CASH',
        amountMinor: '17850',
        cashTenderMinor: '20000',
        outcome: 'CONFIRMED',
      }),
    });
    expect(settlementResponse.status).toBe(201);
    const settlement = (await settlementResponse.json()) as SettleBillResponseDto;
    expect(settlement.bill.status).toBe('SETTLED');
    expect(settlement.payment.status).toBe('EFFECTIVE');
    expect(settlement.payment.amountMinor).toBe('17850');
    expect(settlement.payment.changeMinor).toBe('2150');
    expect(settlement.receipt!.id).toBeTruthy();
    expect(await prisma.payment.count({ where: { billId: session.billId, status: 'EFFECTIVE' } })).toBe(1);
    expect(await prisma.receipt.count({ where: { billId: session.billId, status: 'EFFECTIVE' } })).toBe(1);
    expect((await prisma.diningSession.findUniqueOrThrow({ where: { id: session.id } })).status).toBe('CLOSING');
    expect((await prisma.restaurantTable.findUniqueOrThrow({ where: { id: table.id } })).operationalStatus).toBe('OCCUPIED');
  }, 60000);
});
