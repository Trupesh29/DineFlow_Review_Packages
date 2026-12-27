import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { io as createSocketClient, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { RealtimeInvalidationEventDto } from '@dineflow/contracts';
import { AppModule } from '../../../app.module.js';
import { GlobalHttpExceptionFilter } from '../../../common/filters/http-exception.filter.js';
import { requestIdMiddleware } from '../../../common/middleware/request-id.middleware.js';
import { PrismaService } from '../../../database/prisma.service.js';
import { runDemoSeed } from '../../../database/seed.js';
import { assertSafeIntegrationTestDatabase } from '../../../database/test-db-guard.js';
import { AuthService } from '../../auth/auth.service.js';
import { OutboxDispatcherService } from '../../outbox/outbox.dispatcher.js';
import { SessionsService } from '../../sessions/sessions.service.js';
import { RealtimeRevocationService } from '../../../realtime/realtime-revocation.service.js';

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

describe('M2D Kitchen Preparation, Serving, ServiceRequests & Realtime Security (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authService: AuthService;
  let sessionsService: SessionsService;
  let revocationService: RealtimeRevocationService;
  let outboxDispatcher: OutboxDispatcherService;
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
    revocationService = moduleRef.get(RealtimeRevocationService);
    outboxDispatcher = moduleRef.get(OutboxDispatcherService);

    await assertSafeIntegrationTestDatabase(prisma);
    process.env.DEMO_SEED_ENABLED = 'true';
    process.env.DINEFLOW_DATASET = 'ramanam';
    await runDemoSeed(prisma, demoPass);
  }, 60000);

  beforeEach(async () => {
    authService.resetRateLimiter();
    sessionsService.resetRateLimiter();
  });

  afterAll(async () => {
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

  async function openTableAndPlaceAcceptedOrders(tableNumber = 'T2') {
    const waiter = await loginAs('waiter@ramanam.demo');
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
        'idempotency-key': `m2d-open-${tableNumber}-${Date.now()}`,
      },
      body: JSON.stringify({ tableId: table.id, guestCount: 2, primaryWaiterId: waiter.user.id }),
    });
    expect(openRes.status).toBe(201);
    const session = (await openRes.json()) as { id: string; tableId: string; qrIdentifier: string };

    // Bootstrap + initial QR order (Masala Dosa -> Dosa station, Fresh Lime Soda -> Beverages station)
    const bootRes = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://127.0.0.1:5175' },
      body: JSON.stringify({ qrId: table.qrIdentifier }),
    });
    expect(bootRes.status).toBe(200);
    const bootSc = getSetCookies(bootRes);
    const bootBody = (await bootRes.json()) as { observedSessionId: string; csrfToken: string };
    const bootCookie = cookiePair(bootSc, 'df_guest_bootstrap');

    const masalaDosa = await prisma.menuItem.findFirstOrThrow({
      where: { restaurantId: ramanam.id, name: 'Masala Dosa' },
    });
    const limeSoda = await prisma.menuItem.findFirstOrThrow({
      where: { restaurantId: ramanam.id, name: 'Fresh Lime Soda (Ginger/Sweet/Salty)' },
      include: { modifierGroups: { include: { options: true } } },
    });
    const sweetOpt = limeSoda.modifierGroups[0]!.options.find((o) => o.name === 'Sweet')!;

    const initRes = await fetch(`${baseUrl}/guest/orders/initial`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: bootCookie,
        'x-csrf-token': bootBody.csrfToken,
        'idempotency-key': `m2d-init-${Date.now()}`,
      },
      body: JSON.stringify({
        qrId: table.qrIdentifier,
        observedSessionId: bootBody.observedSessionId,
        items: [
          { menuItemId: masalaDosa.id, quantity: 2, modifierOptionIds: [], expectedPricingVersion: masalaDosa.pricingVersion },
          {
            menuItemId: limeSoda.id,
            quantity: 1,
            modifierOptionIds: [sweetOpt.id],
            expectedPricingVersion: limeSoda.pricingVersion,
          },
        ],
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

    // Waiter accepts order + verifies guest
    const accRes = await fetch(`${baseUrl}/staff/orders/${initBody.order.id}/accept`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: waiter.cookie,
        'x-csrf-token': waiter.csrf,
        'idempotency-key': `m2d-acc-${Date.now()}`,
      },
      body: JSON.stringify({
        expectedVersion: initBody.order.version,
        verifyGuestCredentialId: initBody.credentialId,
        correlationRef: initBody.correlationRef,
      }),
    });
    expect(accRes.status, await accRes.clone().text()).toBe(200);

    // Guest promotes to APPROVED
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
    const approvedCookie = cookiePair(promSc, 'df_guest_session');
    const approvedCsrf = cookieVal(promSc, 'df_guest_csrf');

    const tasks = await prisma.kitchenTask.findMany({
      where: { restaurantId: ramanam.id, orderItem: { orderId: initBody.order.id } },
      include: { station: true, orderItem: true },
    });

    return {
      ramanam,
      waiter,
      session,
      table,
      bootCookie,
      provCookie,
      approvedCookie,
      approvedCsrf,
      tasks,
    };
  }

  it('enforces station-scoped kitchen authorization, state machine transitions, serving separation, and concurrency locks', async () => {
    const { ramanam, waiter, session, tasks } = await openTableAndPlaceAcceptedOrders('T2');
    const owner = await loginAs('owner@ramanam.demo');
    const kitchen = await loginAs('kitchen@ramanam.demo');

    const dosaStation = await prisma.kitchenStation.findFirstOrThrow({
      where: { restaurantId: ramanam.id, name: 'Dosa' },
    });
    const bevStation = await prisma.kitchenStation.findFirstOrThrow({
      where: { restaurantId: ramanam.id, name: 'Beverages' },
    });

    // Restrict kitchen@ramanam.demo to Dosa only
    const assignRes = await fetch(`${baseUrl}/admin/users/${kitchen.user.id}/stations`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie: owner.cookie, 'x-csrf-token': owner.csrf },
      body: JSON.stringify({ stationIds: [dosaStation.id] }),
    });
    expect(assignRes.status).toBe(200);

    const dosaTask = tasks.find((t) => t.stationId === dosaStation.id)!;
    const bevTask = tasks.find((t) => t.stationId === bevStation.id)!;

    // Station scoping: Dosa allowed, Beverages forbidden (403)
    const stationsRes = await fetch(`${baseUrl}/kitchen/stations`, { headers: { cookie: kitchen.cookie } });
    expect(stationsRes.status).toBe(200);
    const stationsData = (await stationsRes.json()) as { stations: Array<{ id: string }> };
    expect(stationsData.stations.map((s) => s.id)).toEqual([dosaStation.id]);

    const forbiddenRead = await fetch(`${baseUrl}/kitchen/stations/${bevStation.id}/tasks`, {
      headers: { cookie: kitchen.cookie },
    });
    expect(forbiddenRead.status).toBe(403);

    const forbiddenStart = await fetch(`${baseUrl}/kitchen/tasks/${bevTask.id}/start`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
      body: JSON.stringify({ expectedVersion: bevTask.version }),
    });
    expect(forbiddenStart.status).toBe(403);

    // Invalid transition: QUEUED -> READY rejected
    const badReady = await fetch(`${baseUrl}/kitchen/tasks/${dosaTask.id}/ready`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
      body: JSON.stringify({ expectedVersion: dosaTask.version }),
    });
    expect(badReady.status).toBe(409);

    // Premature serve on QUEUED rejected
    const badServe = await fetch(`${baseUrl}/service/ready-items/${dosaTask.id}/serve`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ expectedVersion: dosaTask.version }),
    });
    expect(badServe.status).toBe(409);

    // Concurrent start race: 1 wins, 1 loses with 409
    const [s1, s2] = await Promise.all([
      fetch(`${baseUrl}/kitchen/tasks/${dosaTask.id}/start`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
        body: JSON.stringify({ expectedVersion: dosaTask.version }),
      }),
      fetch(`${baseUrl}/kitchen/tasks/${dosaTask.id}/start`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
        body: JSON.stringify({ expectedVersion: dosaTask.version }),
      }),
    ]);
    expect([s1.status, s2.status].sort()).toEqual([200, 201].includes(s1.status) || [200, 201].includes(s2.status) ? expect.any(Array) : [0, 0]);
    const startSuccesses = [s1, s2].filter((r) => r.status === 200 || r.status === 201);
    const startConflicts = [s1, s2].filter((r) => r.status === 409);
    expect(startSuccesses).toHaveLength(1);
    expect(startConflicts).toHaveLength(1);

    const preparingTask = (await startSuccesses[0]!.json()) as { version: number; status: string };
    expect(preparingTask.status).toBe('PREPARING');

    // Concurrent ready race: 1 wins, 1 loses with 409
    const [r1, r2] = await Promise.all([
      fetch(`${baseUrl}/kitchen/tasks/${dosaTask.id}/ready`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
        body: JSON.stringify({ expectedVersion: preparingTask.version }),
      }),
      fetch(`${baseUrl}/kitchen/tasks/${dosaTask.id}/ready`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
        body: JSON.stringify({ expectedVersion: preparingTask.version }),
      }),
    ]);
    const readySuccesses = [r1, r2].filter((r) => r.status === 200 || r.status === 201);
    expect(readySuccesses).toHaveLength(1);
    expect([r1, r2].filter((r) => r.status === 409)).toHaveLength(1);

    const readyTask = (await readySuccesses[0]!.json()) as { version: number; status: string };
    expect(readyTask.status).toBe('READY');

    // Waiter sees Dosa ready item
    const readyListRes = await fetch(`${baseUrl}/service/ready-items`, { headers: { cookie: waiter.cookie } });
    expect(readyListRes.status).toBe(200);
    const readyList = (await readyListRes.json()) as { items: Array<{ id: string }> };
    expect(readyList.items.some((i) => i.id === dosaTask.id)).toBe(true);

    // Two waiters simultaneously serve one READY task -> 1 wins, 1 gets 409
    const manager = await loginAs('manager@ramanam.demo');
    const [sv1, sv2] = await Promise.all([
      fetch(`${baseUrl}/service/ready-items/${dosaTask.id}/serve`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
        body: JSON.stringify({ expectedVersion: readyTask.version }),
      }),
      fetch(`${baseUrl}/service/ready-items/${dosaTask.id}/serve`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: manager.cookie, 'x-csrf-token': manager.csrf },
        body: JSON.stringify({ expectedVersion: readyTask.version }),
      }),
    ]);
    expect([sv1, sv2].filter((r) => r.status === 200 || r.status === 201)).toHaveLength(1);
    expect([sv1, sv2].filter((r) => r.status === 409)).toHaveLength(1);

    // Bill remains DRAFT and unchanged (42000 + 2100 = 44100)
    const bill = await prisma.bill.findUniqueOrThrow({ where: { sessionId: session.id } });
    expect(bill.status).toBe('DRAFT');
    expect(bill.subtotalMinor).toBe(42000n);
    expect(bill.totalMinor).toBe(44100n);
  }, 60000);

  it('enforces ServiceRequest lifecycle, duplicate prevention, concurrency, and BILL -> CLOSING handoff', async () => {
    const { ramanam, waiter, session, table, approvedCookie, approvedCsrf, tasks } = await openTableAndPlaceAcceptedOrders('T3');
    const manager = await loginAs('manager@ramanam.demo');
    const kitchen = await loginAs('kitchen@ramanam.demo');

    // Approved guest creates WATER request
    const wKey = `water-${Date.now()}`;
    const wRes1 = await fetch(`${baseUrl}/guest/service-requests`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: approvedCookie,
        'x-csrf-token': approvedCsrf,
        'idempotency-key': wKey,
      },
      body: JSON.stringify({ requestType: 'WATER' }),
    });
    expect(wRes1.status).toBe(201);
    const w1 = (await wRes1.json()) as { id: string; version: number; status: string };
    expect(w1.status).toBe('OPEN');

    // Duplicate WATER request with different idempotency key fails 409
    const wDup = await fetch(`${baseUrl}/guest/service-requests`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: approvedCookie,
        'x-csrf-token': approvedCsrf,
        'idempotency-key': `water-dup-${Date.now()}`,
      },
      body: JSON.stringify({ requestType: 'WATER' }),
    });
    expect(wDup.status).toBe(409);

    // Staff acknowledges, then completes
    const ackRes = await fetch(`${baseUrl}/service/requests/${w1.id}/acknowledge`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ expectedVersion: w1.version }),
    });
    expect([200, 201]).toContain(ackRes.status);
    const ackBody = (await ackRes.json()) as { version: number; status: string };
    expect(ackBody.status).toBe('ACKNOWLEDGED');

    // Concurrent complete vs dismiss -> 1 wins, 1 gets 409
    const [cRes, dRes] = await Promise.all([
      fetch(`${baseUrl}/service/requests/${w1.id}/complete`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
        body: JSON.stringify({ expectedVersion: ackBody.version }),
      }),
      fetch(`${baseUrl}/service/requests/${w1.id}/dismiss`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
        body: JSON.stringify({ expectedVersion: ackBody.version, reason: 'No longer needed' }),
      }),
    ]);
    expect([cRes, dRes].filter((r) => r.status === 200 || r.status === 201)).toHaveLength(1);
    expect([cRes, dRes].filter((r) => r.status === 409)).toHaveLength(1);

    // Ordinary NAPKINS request can be created and dismissed with a reason while OPEN
    const napkinsRes = await fetch(`${baseUrl}/guest/service-requests`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: approvedCookie,
        'x-csrf-token': approvedCsrf,
        'idempotency-key': `napkins-${Date.now()}`,
      },
      body: JSON.stringify({ requestType: 'NAPKINS' }),
    });
    expect(napkinsRes.status).toBe(201);
    const napkinsBody = (await napkinsRes.json()) as { id: string; version: number };
    const dismissNapkins = await fetch(`${baseUrl}/service/requests/${napkinsBody.id}/dismiss`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ expectedVersion: napkinsBody.version, reason: 'Delivered at counter' }),
    });
    expect([200, 201]).toContain(dismissNapkins.status);

    // Guest submits BILL request -> session becomes CLOSING, new order blocked
    const billReqRes = await fetch(`${baseUrl}/guest/service-requests`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: approvedCookie,
        'x-csrf-token': approvedCsrf,
        'idempotency-key': `bill-${Date.now()}`,
      },
      body: JSON.stringify({ requestType: 'BILL' }),
    });
    expect(billReqRes.status).toBe(201);
    const billReq = (await billReqRes.json()) as { id: string; status: string; version: number };
    expect(billReq.status).toBe('OPEN');

    const updatedSession = await prisma.diningSession.findUniqueOrThrow({ where: { id: session.id } });
    expect(updatedSession.status).toBe('CLOSING');
    expect(updatedSession.checkoutStartedAt).not.toBeNull();
    const initialCheckoutStartedAt = updatedSession.checkoutStartedAt!.getTime();

    // Repeated BILL request does not create duplicate outstanding checkout requests
    const dupBillReqRes = await fetch(`${baseUrl}/guest/service-requests`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: approvedCookie,
        'x-csrf-token': approvedCsrf,
        'idempotency-key': `bill-dup-${Date.now()}`,
      },
      body: JSON.stringify({ requestType: 'BILL' }),
    });
    expect(dupBillReqRes.status).toBe(409);
    expect(
      await prisma.serviceRequest.count({ where: { sessionId: session.id, requestType: 'BILL' } }),
    ).toBe(1);

    // M2D-A01: Generic waiter & manager complete/dismiss are rejected for BILL (OPEN state)
    const auditBeforeReject = await prisma.auditLog.count({
      where: {
        restaurantId: ramanam.id,
        targetType: 'service_request',
        targetId: billReq.id,
        action: { in: ['service.completed', 'service.dismissed'] },
      },
    });
    const outboxBeforeReject = await prisma.operationalEvent.count({
      where: {
        restaurantId: ramanam.id,
        aggregateType: 'ServiceRequest',
        aggregateId: billReq.id,
        eventType: { in: ['service.completed', 'service.dismissed'] },
      },
    });
    expect(auditBeforeReject).toBe(0);
    expect(outboxBeforeReject).toBe(0);

    for (const actor of [waiter, manager]) {
      const badComplete = await fetch(`${baseUrl}/service/requests/${billReq.id}/complete`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: actor.cookie,
          'x-csrf-token': actor.csrf,
          'idempotency-key': `bill-bad-comp-${actor.user.id}-${Date.now()}`,
        },
        body: JSON.stringify({ expectedVersion: billReq.version }),
      });
      expect(badComplete.status).toBe(409);

      const badDismiss = await fetch(`${baseUrl}/service/requests/${billReq.id}/dismiss`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: actor.cookie,
          'x-csrf-token': actor.csrf,
          'idempotency-key': `bill-bad-dism-${actor.user.id}-${Date.now()}`,
        },
        body: JSON.stringify({ expectedVersion: billReq.version, reason: 'Bypass attempt' }),
      });
      expect(badDismiss.status).toBe(409);
    }

    // Persisted invariants preserved after rejected mutations on OPEN BILL request
    const billReqAfterOpenReject = await prisma.serviceRequest.findUniqueOrThrow({ where: { id: billReq.id } });
    expect(billReqAfterOpenReject.status).toBe('OPEN');
    expect(billReqAfterOpenReject.version).toBe(1);
    expect(billReqAfterOpenReject.completedAt).toBeNull();
    expect(billReqAfterOpenReject.completedByUserId).toBeNull();
    expect(billReqAfterOpenReject.dismissedAt).toBeNull();
    expect(billReqAfterOpenReject.dismissedByUserId).toBeNull();
    expect(billReqAfterOpenReject.dismissReason).toBeNull();

    // Waiter acknowledgement of BILL is permitted (OPEN -> ACKNOWLEDGED) without resolving checkout
    const ackBillRes = await fetch(`${baseUrl}/service/requests/${billReq.id}/acknowledge`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: waiter.cookie,
        'x-csrf-token': waiter.csrf,
        'idempotency-key': `bill-ack-${Date.now()}`,
      },
      body: JSON.stringify({ expectedVersion: 1 }),
    });
    expect([200, 201]).toContain(ackBillRes.status);
    const ackBillBody = (await ackBillRes.json()) as { status: string; version: number };
    expect(ackBillBody.status).toBe('ACKNOWLEDGED');
    expect(ackBillBody.version).toBe(2);

    // M2D-A01: Generic complete/dismiss also rejected against ACKNOWLEDGED BILL request
    for (const actor of [waiter, manager]) {
      const badCompleteAck = await fetch(`${baseUrl}/service/requests/${billReq.id}/complete`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: actor.cookie, 'x-csrf-token': actor.csrf },
        body: JSON.stringify({ expectedVersion: 2 }),
      });
      expect(badCompleteAck.status).toBe(409);

      const badDismissAck = await fetch(`${baseUrl}/service/requests/${billReq.id}/dismiss`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: actor.cookie, 'x-csrf-token': actor.csrf },
        body: JSON.stringify({ expectedVersion: 2, reason: 'Bypass attempt on ack' }),
      });
      expect(badDismissAck.status).toBe(409);
    }

    const billReqAfterAckReject = await prisma.serviceRequest.findUniqueOrThrow({ where: { id: billReq.id } });
    expect(billReqAfterAckReject.status).toBe('ACKNOWLEDGED');
    expect(billReqAfterAckReject.version).toBe(2);
    expect(billReqAfterAckReject.completedAt).toBeNull();
    expect(billReqAfterAckReject.completedByUserId).toBeNull();
    expect(billReqAfterAckReject.dismissedAt).toBeNull();
    expect(billReqAfterAckReject.dismissedByUserId).toBeNull();
    expect(billReqAfterAckReject.dismissReason).toBeNull();

    const sessionAfterRejects = await prisma.diningSession.findUniqueOrThrow({ where: { id: session.id } });
    expect(sessionAfterRejects.status).toBe('CLOSING');
    expect(sessionAfterRejects.checkoutStartedAt?.getTime()).toBe(initialCheckoutStartedAt);

    expect(
      await prisma.auditLog.count({
        where: {
          restaurantId: ramanam.id,
          targetType: 'service_request',
          targetId: billReq.id,
          action: { in: ['service.completed', 'service.dismissed'] },
        },
      }),
    ).toBe(0);
    expect(
      await prisma.operationalEvent.count({
        where: {
          restaurantId: ramanam.id,
          aggregateType: 'ServiceRequest',
          aggregateId: billReq.id,
          eventType: { in: ['service.completed', 'service.dismissed'] },
        },
      }),
    ).toBe(0);

    // Existing accepted kitchen preparation & serving continue legitimately during CLOSING
    const dosaStation = await prisma.kitchenStation.findFirstOrThrow({
      where: { restaurantId: ramanam.id, name: 'Dosa' },
    });
    const dosaTasks = tasks.filter((task) => task.stationId === dosaStation.id);
    expect(dosaTasks).toHaveLength(1);
    const assignment = await prisma.kitchenStaffAssignment.findUnique({
      where: { userId_stationId: { userId: kitchen.user.id, stationId: dosaStation.id } },
    });
    expect(assignment?.restaurantId).toBe(ramanam.id);
    const firstTask = dosaTasks[0]!;
    const kStart = await fetch(`${baseUrl}/kitchen/tasks/${firstTask.id}/start`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
      body: JSON.stringify({ expectedVersion: firstTask.version }),
    });
    expect([200, 201]).toContain(kStart.status);
    const kReady = await fetch(`${baseUrl}/kitchen/tasks/${firstTask.id}/ready`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
      body: JSON.stringify({ expectedVersion: firstTask.version + 1 }),
    });
    expect([200, 201]).toContain(kReady.status);
    const wServe = await fetch(`${baseUrl}/service/ready-items/${firstTask.id}/serve`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ expectedVersion: firstTask.version + 2 }),
    });
    expect([200, 201]).toContain(wServe.status);

    // New food order blocked while CLOSING
    const plainDosa = await prisma.menuItem.findFirstOrThrow({
      where: { restaurantId: ramanam.id, name: 'Plain Dosa' },
    });
    const blockedOrder = await fetch(`${baseUrl}/guest/orders`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: approvedCookie,
        'x-csrf-token': approvedCsrf,
        'idempotency-key': `after-bill-${Date.now()}`,
      },
      body: JSON.stringify({
        qrId: table.qrIdentifier,
        observedSessionId: session.id,
        items: [{ menuItemId: plainDosa.id, quantity: 1, modifierOptionIds: [] }],
      }),
    });
    expect(blockedOrder.status).toBe(409);

    const billAfter = await prisma.bill.findUniqueOrThrow({ where: { sessionId: session.id } });
    expect(billAfter.status).toBe('DRAFT');
    expect(billAfter.totalMinor).toBe(44100n);
  }, 60000);

  it('enforces live Socket.IO authentication, room isolation, and connected-socket revocation', async () => {
    const { ramanam, waiter, session, table, approvedCookie, tasks } = await openTableAndPlaceAcceptedOrders('T4');
    const owner = await loginAs('owner@ramanam.demo');
    const kitchen = await loginAs('kitchen@ramanam.demo');

    const dosaStation = await prisma.kitchenStation.findFirstOrThrow({
      where: { restaurantId: ramanam.id, name: 'Dosa' },
    });
    const bevStation = await prisma.kitchenStation.findFirstOrThrow({
      where: { restaurantId: ramanam.id, name: 'Beverages' },
    });

    // Secondary KITCHEN user assigned to Dosa + Beverages so we can trigger tasks after unassigning `kitchen`
    const kitchenDbUser = await prisma.user.findUniqueOrThrow({ where: { id: kitchen.user.id } });
    const kitchenRole = await prisma.role.findUniqueOrThrow({ where: { key: 'KITCHEN' } });
    const helperLogin = `kitchen-helper-${Date.now()}@ramanam.demo`;
    const helperUser = await prisma.user.create({
      data: {
        restaurantId: ramanam.id,
        name: 'Dosa Helper',
        login: helperLogin,
        passwordHash: kitchenDbUser.passwordHash,
        active: true,
        userRoles: { create: { roleId: kitchenRole.id } },
        stationAssignments: {
          create: [
            { stationId: dosaStation.id },
            { stationId: bevStation.id },
          ],
        },
      },
    });
    const dosaHelper = await loginAs(helperUser.login);

    // Restrict kitchen@ramanam.demo to Dosa only BEFORE socket connect
    await fetch(`${baseUrl}/admin/users/${kitchen.user.id}/stations`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie: owner.cookie, 'x-csrf-token': owner.csrf },
      body: JSON.stringify({ stationIds: [dosaStation.id] }),
    });

    // 1. Unauthenticated socket is disconnected
    const unauthSocket: Socket = createSocketClient(wsUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      extraHeaders: { origin: 'http://127.0.0.1:5175' },
    });
    await new Promise<void>((resolve) => {
      unauthSocket.on('disconnect', () => resolve());
      setTimeout(() => resolve(), 1500);
    });
    expect(unauthSocket.connected).toBe(false);
    unauthSocket.close();

    // 2. Invalid Origin socket is rejected
    const badOriginSocket: Socket = createSocketClient(wsUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      extraHeaders: { origin: 'https://evil.example', cookie: approvedCookie },
    });
    await new Promise<void>((resolve) => {
      badOriginSocket.on('disconnect', () => resolve());
      setTimeout(() => resolve(), 1500);
    });
    expect(badOriginSocket.connected).toBe(false);
    badOriginSocket.close();

    // 3. Connect authorized kitchen (Dosa only), waiter, and approved guest sockets
    const kitchenEvents: RealtimeInvalidationEventDto[] = [];
    const guestEvents: RealtimeInvalidationEventDto[] = [];
    const guestRevoked: unknown[] = [];
    const staffRevoked: unknown[] = [];

    const kitchenSocket = createSocketClient(wsUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      extraHeaders: { origin: 'http://127.0.0.1:5174', cookie: kitchen.cookie },
    });
    const guestSocket = createSocketClient(wsUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      extraHeaders: { origin: 'http://127.0.0.1:5175', cookie: approvedCookie },
    });

    kitchenSocket.on('df:invalidation', (ev: RealtimeInvalidationEventDto) => kitchenEvents.push(ev));
    kitchenSocket.on('staff.revoked', (d) => staffRevoked.push(d));
    guestSocket.on('df:invalidation', (ev: RealtimeInvalidationEventDto) => guestEvents.push(ev));
    guestSocket.on('guest.revoked', (d) => guestRevoked.push(d));

    await Promise.all([
      new Promise<void>((r) => kitchenSocket.on('connect', () => r())),
      new Promise<void>((r) => guestSocket.on('connect', () => r())),
    ]);

    const dosaTask = tasks.find((t) => t.stationId === dosaStation.id)!;
    const bevTask = tasks.find((t) => t.stationId === bevStation.id)!;

    // Start Dosa task -> both kitchen (Dosa) and approved guest receive invalidation
    const startDosaRes = await fetch(`${baseUrl}/kitchen/tasks/${dosaTask.id}/start`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
      body: JSON.stringify({ expectedVersion: dosaTask.version }),
    });
    expect([200, 201]).toContain(startDosaRes.status);

    const kEv = await waitForEvent(kitchenEvents, (e) => e.type === 'kitchen.task.started' && e.resourceId === dosaTask.id);
    const gEv = await waitForEvent(guestEvents, (e) => e.type === 'kitchen.task.started' && e.resourceId === dosaTask.id);
    expect(JSON.stringify(kEv)).not.toContain('df_guest_session');
    expect(JSON.stringify(gEv)).not.toContain('token');

    // Remove Dosa assignment from kitchen -> kitchenSocket leaves station:dosa room and receives NO subsequent Dosa events
    await fetch(`${baseUrl}/admin/users/${kitchen.user.id}/stations`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie: owner.cookie, 'x-csrf-token': owner.csrf },
      body: JSON.stringify({ stationIds: [bevStation.id] }),
    });
    await new Promise((r) => setTimeout(r, 150));

    const dosaReadyRes = await fetch(`${baseUrl}/kitchen/tasks/${dosaTask.id}/ready`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: dosaHelper.cookie, 'x-csrf-token': dosaHelper.csrf },
      body: JSON.stringify({ expectedVersion: dosaTask.version + 1 }),
    });
    expect([200, 201]).toContain(dosaReadyRes.status);
    await waitForEvent(guestEvents, (e) => e.type === 'kitchen.task.ready' && e.resourceId === dosaTask.id);
    expect(kitchenEvents.some((e) => e.type === 'kitchen.task.ready' && e.resourceId === dosaTask.id)).toBe(false);

    // Staff logout -> staff socket receives staff.revoked and disconnects
    await fetch(`${baseUrl}/auth/logout`, {
      method: 'POST',
      headers: { cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
    });
    await waitForEvent(staffRevoked, () => true);
    await waitForEvent([kitchenSocket], (s) => !s.connected);
    expect(kitchenSocket.connected).toBe(false);

    // Explicit guest replacement -> old guestSocket receives guest.revoked and disconnects, receives NO subsequent session events
    const boot2Res = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://127.0.0.1:5175' },
      body: JSON.stringify({ qrId: table.qrIdentifier }),
    });
    const boot2Sc = getSetCookies(boot2Res);
    const boot2Body = (await boot2Res.json()) as { csrfToken: string };
    const boot2Cookie = cookiePair(boot2Sc, 'df_guest_bootstrap');

    const repReqRes = await fetch(`${baseUrl}/guest/sessions/replacement-request`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: boot2Cookie,
        'x-csrf-token': boot2Body.csrfToken,
        'idempotency-key': `rep-req-${Date.now()}`,
      },
      body: JSON.stringify({ qrId: table.qrIdentifier, observedSessionId: session.id }),
    });
    expect(repReqRes.status).toBe(201);
    const repSc = getSetCookies(repReqRes);
    const repBody = (await repReqRes.json()) as {
      credentialId: string;
      correlationRef: string;
      version: number;
    };
    const repProvCookie = cookiePair(repSc, 'df_guest_session');
    const repProvCsrf = cookieVal(repSc, 'df_guest_csrf');

    const repStaffRes = await fetch(`${baseUrl}/staff/sessions/${session.id}/replace-guest`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({
        credentialId: repBody.credentialId,
        correlationRef: repBody.correlationRef,
        expectedVersion: repBody.version ?? 1,
      }),
    });
    expect(repStaffRes.status).toBe(200);

    const repPromRes = await fetch(`${baseUrl}/guest/session/promote`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: `${boot2Cookie}; ${repProvCookie}`,
        'x-csrf-token': repProvCsrf,
      },
      body: JSON.stringify({}),
    });
    expect(repPromRes.status).toBe(200);
    const repPromSc = getSetCookies(repPromRes);
    const newGuestCookie = cookiePair(repPromSc, 'df_guest_session');

    await waitForEvent(guestRevoked, () => true);
    await waitForEvent([guestSocket], (s) => !s.connected);
    expect(guestSocket.connected).toBe(false);

    const newGuestEvents: RealtimeInvalidationEventDto[] = [];
    const newGuestSocket = createSocketClient(wsUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      extraHeaders: { origin: 'http://127.0.0.1:5175', cookie: newGuestCookie },
    });
    newGuestSocket.on('df:invalidation', (ev: RealtimeInvalidationEventDto) => newGuestEvents.push(ev));
    await new Promise<void>((r) => newGuestSocket.on('connect', () => r()));

    const countBefore = guestEvents.length;
    const bevStartRes = await fetch(`${baseUrl}/kitchen/tasks/${bevTask.id}/start`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: dosaHelper.cookie, 'x-csrf-token': dosaHelper.csrf },
      body: JSON.stringify({ expectedVersion: bevTask.version }),
    });
    expect([200, 201]).toContain(bevStartRes.status);
    await waitForEvent(newGuestEvents, (e) => e.type === 'kitchen.task.started' && e.resourceId === bevTask.id);
    expect(guestEvents.length).toBe(countBefore);

    kitchenSocket.close();
    guestSocket.close();
    newGuestSocket.close();
  }, 30000);

  it('enforces guest/staff expiry, provisional isolation, account disablement, and post-revocation queued delivery', async () => {
    const { ramanam, waiter, session, approvedCookie, approvedCsrf } =
      await openTableAndPlaceAcceptedOrders('T5');

    // 1. Provisional guest credential on another table (T6) cannot receive session-wide events
    const t6 = await prisma.restaurantTable.findFirstOrThrow({
      where: { restaurantId: ramanam.id, tableNumber: 'T6' },
    });
    const openT6 = await fetch(`${baseUrl}/staff/sessions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: waiter.cookie,
        'x-csrf-token': waiter.csrf,
        'idempotency-key': `m2d-t6-${Date.now()}`,
      },
      body: JSON.stringify({ tableId: t6.id, guestCount: 2, primaryWaiterId: waiter.user.id }),
    });
    expect(openT6.status).toBe(201);
    const t6Session = (await openT6.json()) as { id: string };
    const bootT6 = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://127.0.0.1:5175' },
      body: JSON.stringify({ qrId: t6.qrIdentifier }),
    });
    const bootT6Cookie = cookiePair(getSetCookies(bootT6), 'df_guest_bootstrap');
    const bootT6Body = (await bootT6.json()) as { csrfToken: string };
    const masalaDosa = await prisma.menuItem.findFirstOrThrow({
      where: { restaurantId: ramanam.id, name: 'Masala Dosa' },
    });
    const provT6Res = await fetch(`${baseUrl}/guest/orders/initial`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: bootT6Cookie,
        'x-csrf-token': bootT6Body.csrfToken,
        'idempotency-key': `m2d-t6-init-${Date.now()}`,
      },
      body: JSON.stringify({
        qrId: t6.qrIdentifier,
        observedSessionId: t6Session.id,
        items: [{ menuItemId: masalaDosa.id, quantity: 1, expectedPricingVersion: masalaDosa.pricingVersion }],
      }),
    });
    expect(provT6Res.status).toBe(201);
    const provT6Cookie = cookiePair(getSetCookies(provT6Res), 'df_guest_session');

    const provSocket = createSocketClient(wsUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      extraHeaders: { origin: 'http://127.0.0.1:5175', cookie: provT6Cookie },
    });
    const provEvents: RealtimeInvalidationEventDto[] = [];
    provSocket.on('df:invalidation', (ev: RealtimeInvalidationEventDto) => provEvents.push(ev));
    await new Promise<void>((r) => provSocket.on('connect', () => r()));

    // Staff creates a WATER request on T5 -> provisional T6 guest must not receive it
    const t5Water = await fetch(`${baseUrl}/guest/service-requests`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: approvedCookie,
        'x-csrf-token': approvedCsrf,
        'idempotency-key': `t5-water-${Date.now()}`,
      },
      body: JSON.stringify({ requestType: 'WATER' }),
    });
    expect(t5Water.status).toBe(201);
    await new Promise((r) => setTimeout(r, 200));
    expect(provEvents.some((e) => e.type === 'service.requested')).toBe(false);
    provSocket.close();

    // 2. Staff disablement + post-revocation queued delivery boundary
    const waiterDbUser = await prisma.user.findUniqueOrThrow({ where: { id: waiter.user.id } });
    const waiterRole = await prisma.role.findUniqueOrThrow({ where: { key: 'WAITER' } });
    const tempLogin = `temp-waiter-${Date.now()}@ramanam.demo`;
    const tempUser = await prisma.user.create({
      data: {
        restaurantId: ramanam.id,
        name: 'Temp Waiter',
        login: tempLogin,
        passwordHash: waiterDbUser.passwordHash,
        active: true,
        userRoles: { create: { roleId: waiterRole.id } },
      },
    });
    const tempWaiter = await loginAs(tempLogin);

    const tempSocket = createSocketClient(wsUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      extraHeaders: { origin: 'http://127.0.0.1:5175', cookie: tempWaiter.cookie },
    });
    const posWaiterSocket = createSocketClient(wsUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      extraHeaders: { origin: 'http://127.0.0.1:5175', cookie: waiter.cookie },
    });
    const tempEvents: RealtimeInvalidationEventDto[] = [];
    const tempRevoked: unknown[] = [];
    const posEvents: RealtimeInvalidationEventDto[] = [];
    tempSocket.on('df:invalidation', (ev: RealtimeInvalidationEventDto) => tempEvents.push(ev));
    tempSocket.on('staff.revoked', (d) => tempRevoked.push(d));
    posWaiterSocket.on('df:invalidation', (ev: RealtimeInvalidationEventDto) => posEvents.push(ev));

    await Promise.all([
      new Promise<void>((r) => tempSocket.on('df:ready', () => r())),
      new Promise<void>((r) => posWaiterSocket.on('df:ready', () => r())),
    ]);

    await outboxDispatcher.setPollingPaused(true);
    try {
      // Queue a private event in EventOutbox while polling is paused (prior to revocation)
      const queuedReqId = crypto.randomUUID();
      await prisma.$transaction(async (tx) => {
        await tx.serviceRequest.create({
          data: {
            id: queuedReqId,
            restaurantId: ramanam.id,
            sessionId: session.id,
            requestType: 'NAPKINS',
            status: 'OPEN',
            requestedByStaffId: waiter.user.id,
          },
        });
        const opEv = await tx.operationalEvent.create({
          data: {
            restaurantId: ramanam.id,
            eventType: 'service.requested',
            aggregateType: 'ServiceRequest',
            aggregateId: queuedReqId,
            aggregateVersion: 1,
            actorType: 'GUEST',
            payload: { requestId: queuedReqId, sessionId: session.id, requestType: 'NAPKINS', version: 1 },
          },
        });
        await tx.eventOutbox.create({
          data: {
            eventId: opEv.id,
            status: 'PENDING',
            attempts: 0,
            nextAttemptAt: new Date(),
          },
        });
      });

      // Disable tempWaiter account & revoke sessions, then IMMEDIATELY dispatch queued event (even before async disconnect completes)
      await prisma.user.update({ where: { id: tempUser.id }, data: { active: false } });
      await authService.revokeUserSessions(tempUser.id, 'account_disabled');
      await outboxDispatcher.dispatchPending(20, { allowWhilePaused: true });
      await waitForEvent(posEvents, (e) => e.type === 'service.requested' && e.resourceId === queuedReqId);
      await waitForEvent(tempRevoked, () => true);
      await waitForEvent(
        [tempSocket],
        (s) => !s.connected,
      );
      expect(tempSocket.connected).toBe(false);
      expect(tempEvents.some((e) => e.resourceId === queuedReqId)).toBe(false);

      // Disabled/revoked staff cannot reconnect
      const reconnectStaff = createSocketClient(wsUrl, {
        path: '/socket.io',
        transports: ['websocket'],
        extraHeaders: { origin: 'http://127.0.0.1:5175', cookie: tempWaiter.cookie },
      });
      await new Promise<void>((resolve) => {
        reconnectStaff.on('disconnect', () => resolve());
        setTimeout(() => resolve(), 1000);
      });
      expect(reconnectStaff.connected).toBe(false);
      reconnectStaff.close();
    } finally {
      await outboxDispatcher.setPollingPaused(false);
    }

    // 3. Approved guest credential expiry while connected -> disconnected & cannot reconnect
    const guestSocket = createSocketClient(wsUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      extraHeaders: { origin: 'http://127.0.0.1:5175', cookie: approvedCookie },
    });
    const guestRevoked: unknown[] = [];
    guestSocket.on('guest.revoked', (d) => guestRevoked.push(d));
    await new Promise<void>((r) => guestSocket.on('connect', () => r()));
    await new Promise((r) => setTimeout(r, 100));

    await prisma.guestCredential.updateMany({
      where: { sessionId: session.id, status: 'APPROVED' },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    revocationService.pruneExpiredSockets(Date.now() + 24 * 60 * 60 * 1000);
    await waitForEvent(guestRevoked, () => true);
    await waitForEvent([guestSocket], (s) => !s.connected);
    expect(guestSocket.connected).toBe(false);

    const reconnectExpiredGuest = createSocketClient(wsUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      extraHeaders: { origin: 'http://127.0.0.1:5175', cookie: approvedCookie },
    });
    await new Promise<void>((resolve) => {
      reconnectExpiredGuest.on('disconnect', () => resolve());
      setTimeout(() => resolve(), 1000);
    });
    expect(reconnectExpiredGuest.connected).toBe(false);
    reconnectExpiredGuest.close();

    tempSocket.close();
    posWaiterSocket.close();
    guestSocket.close();
  }, 30000);
});
