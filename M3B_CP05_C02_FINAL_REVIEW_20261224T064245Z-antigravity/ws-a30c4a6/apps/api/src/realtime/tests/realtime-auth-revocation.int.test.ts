import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server, Socket } from 'socket.io';
import { io as createSocketClient, type Socket as ClientSocket } from 'socket.io-client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RealtimeInvalidationEventDto } from '@dineflow/contracts';
import { AppModule } from '../../app.module.js';
import { GlobalHttpExceptionFilter } from '../../common/filters/http-exception.filter.js';
import { requestIdMiddleware } from '../../common/middleware/request-id.middleware.js';
import { PrismaService } from '../../database/prisma.service.js';
import { runDemoSeed } from '../../database/seed.js';
import { assertSafeIntegrationTestDatabase } from '../../database/test-db-guard.js';
import { AuthService } from '../../modules/auth/auth.service.js';
import { OutboxDispatcherService } from '../../modules/outbox/outbox.dispatcher.js';
import { OutboxService } from '../../modules/outbox/outbox.service.js';
import { SessionsService } from '../../modules/sessions/sessions.service.js';
import { RealtimeGateway } from '../realtime.gateway.js';
import { RealtimeRevocationService } from '../realtime-revocation.service.js';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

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

async function waitFor<T>(predicate: () => T | undefined | null | false, label: string, timeoutMs = 6000): Promise<T> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const val = predicate();
    if (val) return val;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error(`Timed out after ${timeoutMs}ms waiting for ${label}`);
}

describe('RT-01 Realtime Handshake & Revocation Coordination (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authService: AuthService;
  let sessionsService: SessionsService;
  let outboxService: OutboxService;
  let outboxDispatcher: OutboxDispatcherService;
  let gateway: RealtimeGateway;
  let revocationService: RealtimeRevocationService;
  let server: Server;
  let baseUrl: string;
  let wsUrl: string;
  const demoPass = 'DineFlowDemo!2026';

  const openSockets: ClientSocket[] = [];
  const activeRestores: Array<() => void> = [];
  const createdTempUserIds: string[] = [];

  async function cleanDynamicData() {
    if (!prisma) return;
    await prisma.paymentMethodCorrection.deleteMany();
    await prisma.exceptionRecord.deleteMany();
    await prisma.billAdjustment.deleteMany();
    await prisma.receipt.deleteMany();
    await prisma.payment.deleteMany();
    await prisma.bill.updateMany({ data: { currentRevisionId: null } });
    await prisma.billRevision.deleteMany();
    await prisma.billItem.deleteMany();
    await prisma.kitchenTask.deleteMany();
    await prisma.orderItemModifier.deleteMany();
    await prisma.orderItem.deleteMany();
    await prisma.order.deleteMany();
    await prisma.serviceRequest.deleteMany();
    await prisma.bill.deleteMany();
    await prisma.guestCredential.deleteMany();
    await prisma.guestBootstrap.deleteMany();
    await prisma.waiterAssignment.deleteMany();
    await prisma.diningSession.deleteMany();
    await prisma.eventOutbox.deleteMany();
    await prisma.operationalEvent.deleteMany();
    await prisma.idempotencyRecord.deleteMany();
    await prisma.restaurantTable.updateMany({ data: { operationalStatus: 'AVAILABLE', active: true } });
    if (createdTempUserIds.length > 0) {
      await prisma.kitchenStaffAssignment.deleteMany({ where: { userId: { in: createdTempUserIds } } });
      await prisma.staffSession.deleteMany({ where: { userId: { in: createdTempUserIds } } });
      await prisma.userRole.deleteMany({ where: { userId: { in: createdTempUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdTempUserIds } } });
      createdTempUserIds.length = 0;
    }
  }

  function trackSocket(socket: ClientSocket): ClientSocket {
    openSockets.push(socket);
    return socket;
  }

  function connectSocket(cookieHeader: string) {
    const ready: unknown[] = [];
    const revokedStaff: unknown[] = [];
    const revokedGuest: unknown[] = [];
    const stationsUpdated: Array<{ stationIds: string[] }> = [];
    const invalidations: RealtimeInvalidationEventDto[] = [];
    const connected = deferred<void>();
    const disconnected = deferred<void>();

    const socket = trackSocket(
      createSocketClient(wsUrl, {
        path: '/socket.io',
        transports: ['websocket'],
        reconnection: false,
        autoConnect: false,
        extraHeaders: { origin: 'http://127.0.0.1:5175', cookie: cookieHeader },
      }),
    );

    socket.on('df:ready', (ev) => ready.push(ev));
    socket.on('staff.revoked', (ev) => revokedStaff.push(ev));
    socket.on('guest.revoked', (ev) => revokedGuest.push(ev));
    socket.on('staff.stations_updated', (ev: { stationIds: string[] }) => stationsUpdated.push(ev));
    socket.on('df:invalidation', (ev: RealtimeInvalidationEventDto) => invalidations.push(ev));
    socket.on('connect', () => connected.resolve(undefined));
    socket.on('disconnect', () => disconnected.resolve(undefined));
    socket.connect();

    return { socket, ready, revokedStaff, revokedGuest, stationsUpdated, invalidations, connected, disconnected };
  }

  async function loginAs(login: string) {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ login, password: demoPass }),
    });
    expect(res.status).toBe(200);
    const sc = getSetCookies(res);
    const body = (await res.json()) as { csrfToken: string; user: { id: string; restaurantId: string } };
    const pair = cookiePair(sc, 'df_staff_session');
    return {
      cookie: pair,
      rawToken: decodeURIComponent(pair.slice('df_staff_session='.length)),
      csrf: body.csrfToken,
      user: body.user,
    };
  }

  async function dispatchOutboxEventFor(params: {
    restaurantId: string;
    eventType: string;
    aggregateType: string;
    aggregateId: string;
    payload: Record<string, unknown>;
  }): Promise<string> {
    const corrId = params.aggregateId;
    await prisma.$transaction(async (tx) => {
      await outboxService.enqueueInTx(tx, {
        restaurantId: params.restaurantId,
        eventType: params.eventType,
        aggregateType: params.aggregateType,
        aggregateId: corrId,
        aggregateVersion: 1,
        payload: params.payload,
        actorType: 'SYSTEM',
      });
    });
    await outboxDispatcher.dispatchPending(50, { allowWhilePaused: true });
    return corrId;
  }

  beforeAll(async () => {
    if (!process.env.TEST_DATABASE_URL) {
      throw new Error('TEST_DATABASE_URL must be set to a run-owned disposable database');
    }
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    process.env.DEMO_SEED_ENABLED = 'true';
    process.env.DINEFLOW_DATASET = 'ramanam';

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
    outboxService = moduleRef.get(OutboxService);
    outboxDispatcher = moduleRef.get(OutboxDispatcherService);
    gateway = moduleRef.get(RealtimeGateway);
    revocationService = moduleRef.get(RealtimeRevocationService);
    server = (gateway as unknown as { server: Server }).server;

    await assertSafeIntegrationTestDatabase(prisma);
    await runDemoSeed(prisma, demoPass);
    await cleanDynamicData();
  }, 60000);

  beforeEach(async () => {
    authService.resetRateLimiter();
    sessionsService.resetRateLimiter();
    await outboxDispatcher.setPollingPaused(true);
  });

  afterEach(async () => {
    while (activeRestores.length > 0) {
      activeRestores.pop()?.();
    }
    while (openSockets.length > 0) {
      openSockets.pop()?.close();
    }
    await outboxDispatcher.setPollingPaused(false);
    await new Promise((r) => setTimeout(r, 30));
    expect(revocationService.getPendingHandshakeCount()).toBe(0);
  });

  afterAll(async () => {
    await cleanDynamicData();
    await app?.close();
  });

  async function createDisposableStaff(roleKey: 'MANAGER' | 'WAITER' | 'KITCHEN', prefix: string) {
    const restaurant = await prisma.restaurant.findFirstOrThrow({ where: { slug: 'ramanam' } });
    const managerSeed = await prisma.user.findFirstOrThrow({ where: { restaurantId: restaurant.id, login: 'manager@ramanam.demo' } });
    const role = await prisma.role.findUniqueOrThrow({ where: { key: roleKey } });
    const login = `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}@ramanam.demo`;
    const user = await prisma.user.create({
      data: {
        restaurantId: restaurant.id,
        name: `RT01 ${prefix}`,
        login,
        passwordHash: managerSeed.passwordHash,
        active: true,
        userRoles: { create: { roleId: role.id } },
      },
    });
    createdTempUserIds.push(user.id);
    return { restaurant, user, login };
  }

  it('rejects non-in-memory adapters to enforce single-instance boundary fail-closed', () => {
    const fakeServer = {
      of: () => ({ adapter: { constructor: { name: 'RedisAdapter' } } }),
    } as unknown as Server;
    const isolated = new RealtimeRevocationService();
    expect(() => isolated.bindServer(fakeServer)).toThrow(/single-instance in-memory Socket\.IO Adapter/i);
  });

  it('closes RT-01: pauses after validateSessionToken, user-wide revokes multiple pending sockets, allows unaffected user & fresh login', async () => {
    const { restaurant, user: targetMgr } = await createDisposableStaff('MANAGER', 'rt01-after-val');
    const waiter = await loginAs('waiter@ramanam.demo');
    const sess1 = await loginAs(targetMgr.login);
    const sess2 = await loginAs(targetMgr.login);

    const waiterConn = connectSocket(waiter.cookie);
    await waitFor(() => waiterConn.ready.length > 0, 'waiter control df:ready');

    const seenValidations = new Set<string>();
    const bothPaused = deferred<void>();
    const releaseAll = deferred<void>();
    activeRestores.push(() => releaseAll.resolve(undefined));

    const originalValidate = authService.validateSessionToken.bind(authService);
    const valSpy = vi.spyOn(authService, 'validateSessionToken').mockImplementation(async (rawToken) => {
      const validated = await originalValidate(rawToken);
      if (rawToken === sess1.rawToken || rawToken === sess2.rawToken) {
        seenValidations.add(rawToken);
        if (seenValidations.size === 2) {
          bothPaused.resolve(undefined);
        }
        await releaseAll.promise;
      }
      return validated;
    });
    activeRestores.push(() => valSpy.mockRestore());

    const pendingA = connectSocket(sess1.cookie);
    const pendingB = connectSocket(sess2.cookie);
    await Promise.all([pendingA.connected.promise, pendingB.connected.promise, bothPaused.promise]);
    expect(revocationService.getPendingHandshakeCount()).toBe(2);

    const sA = server.sockets.sockets.get(pendingA.socket.id!);
    const sB = server.sockets.sockets.get(pendingB.socket.id!);
    expect(sA?.rooms.has(`restaurant:${restaurant.id}:role:MANAGER`)).toBe(false);
    expect(sB?.rooms.has(`restaurant:${restaurant.id}:role:MANAGER`)).toBe(false);

    const revokedCount = await authService.revokeUserSessions(targetMgr.id, 'rt01_after_validation');
    expect(revokedCount).toBeGreaterThanOrEqual(2);
    const dbSessions = await prisma.staffSession.findMany({ where: { userId: targetMgr.id } });
    expect(dbSessions.every((s) => s.revokedAt !== null)).toBe(true);

    releaseAll.resolve(undefined);
    await Promise.all([pendingA.disconnected.promise, pendingB.disconnected.promise]);

    expect(pendingA.ready).toHaveLength(0);
    expect(pendingB.ready).toHaveLength(0);
    expect(pendingA.revokedStaff.length).toBe(1);
    expect(pendingB.revokedStaff.length).toBe(1);
    expect(server.sockets.sockets.get(pendingA.socket.id!)).toBeUndefined();
    expect(server.sockets.sockets.get(pendingB.socket.id!)).toBeUndefined();

    const corr1 = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'bill.finalized',
      aggregateType: 'bill',
      aggregateId: `rt01-bill-1-${randomUUID()}`,
      payload: { sessionId: 'rt01-test' },
    });
    await waitFor(() => waiterConn.invalidations.find((e) => e.resourceId === corr1), 'waiter positive control 1');
    expect(pendingA.invalidations.some((e) => e.resourceId === corr1)).toBe(false);
    expect(pendingB.invalidations.some((e) => e.resourceId === corr1)).toBe(false);

    // Old revoked token cannot reconnect
    const reconnectOld = connectSocket(sess1.cookie);
    await reconnectOld.disconnected.promise;
    expect(reconnectOld.ready).toHaveLength(0);
    expect(reconnectOld.socket.connected).toBe(false);

    // Policy allows valid fresh session login after session revocation while user remains active
    valSpy.mockRestore();
    const freshLogin = await loginAs(targetMgr.login);
    const freshConn = connectSocket(freshLogin.cookie);
    await waitFor(() => freshConn.ready.length > 0, 'fresh manager session df:ready');
    const corr2 = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'bill.finalized',
      aggregateType: 'bill',
      aggregateId: `rt01-bill-2-${randomUUID()}`,
      payload: { sessionId: 'rt01-test' },
    });
    await waitFor(() => waiterConn.invalidations.find((e) => e.resourceId === corr2), 'waiter positive control 2');
    await waitFor(() => freshConn.invalidations.find((e) => e.resourceId === corr2), 'fresh session positive delivery');
    expect(revocationService.getPendingHandshakeCount()).toBe(0);
  }, 30000);

  it('rejects revocation before validation, during pending joinClientRooms, immediately after admission, session-specific logout & account disablement', async () => {
    const { restaurant, user: targetMgr } = await createDisposableStaff('MANAGER', 'rt01-barriers');
    const waiter = await loginAs('waiter@ramanam.demo');
    const waiterConn = connectSocket(waiter.cookie);
    await waitFor(() => waiterConn.ready.length > 0, 'waiter control');

    // A. Revocation BEFORE validation starts
    const preRevoked = await loginAs(targetMgr.login);
    await authService.revokeUserSessions(targetMgr.id, 'rt01_pre_validation');
    const preConn = connectSocket(preRevoked.cookie);
    await preConn.disconnected.promise;
    expect(preConn.ready).toHaveLength(0);
    expect(preConn.socket.connected).toBe(false);

    // B. Session-specific logout while ANOTHER session of SAME user is also connecting!
    const sessKeep = await loginAs(targetMgr.login);
    const sessLogout = await loginAs(targetMgr.login);
    const sessLogoutRow = await prisma.staffSession.findFirstOrThrow({
      where: { userId: targetMgr.id, revokedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    const joinPaused = deferred<void>();
    const joinReleased = deferred<void>();
    activeRestores.push(() => joinReleased.resolve(undefined));

    const gwInternal = gateway as unknown as {
      joinClientRooms(client: Socket, rooms: string[]): Promise<void>;
    };
    const origJoin = gwInternal.joinClientRooms.bind(gateway);
    let pausedSocketId: string | null = null;
    const joinSpy = vi.spyOn(gwInternal, 'joinClientRooms').mockImplementation(async (client, rooms) => {
      const dataTarget = (client as unknown as { handshake: { headers: { cookie?: string } } }).handshake.headers.cookie;
      // Pause after actual client.join(rooms) executes to prove even in-room unadmitted socket cannot receive delivery!
      await origJoin(client, rooms);
      if (dataTarget === sessLogout.cookie && !pausedSocketId) {
        pausedSocketId = client.id;
        joinPaused.resolve(undefined);
        await joinReleased.promise;
      }
    });
    activeRestores.push(() => joinSpy.mockRestore());

    const connKeep = connectSocket(sessKeep.cookie);
    await waitFor(() => connKeep.ready.length > 0, 'sibling session df:ready');
    const connLogout = connectSocket(sessLogout.cookie);
    await Promise.all([connLogout.connected.promise, joinPaused.promise]);

    // While paused mid-join (rooms technically added by origJoin, pending flag still active, admitted !== true):
    // 1. Revoke ONLY sessLogout via logout
    await authService.logout(sessLogoutRow.id, targetMgr.id, restaurant.id);
    // 2. Dispatch private event BEFORE releasing join barrier: neither in-barrier revoked socket nor post-barrier may receive it
    const corrMidJoin = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'bill.finalized',
      aggregateType: 'bill',
      aggregateId: `rt01-midjoin-${randomUUID()}`,
      payload: { sessionId: 'rt01-test' },
    });
    await waitFor(() => waiterConn.invalidations.find((e) => e.resourceId === corrMidJoin), 'waiter receives mid-join');
    await waitFor(() => connKeep.invalidations.find((e) => e.resourceId === corrMidJoin), 'sibling session receives mid-join');

    joinReleased.resolve(undefined);
    await connLogout.disconnected.promise;
    joinSpy.mockRestore();

    expect(connLogout.ready).toHaveLength(0);
    expect(connLogout.revokedStaff.length).toBe(1);
    expect(connLogout.invalidations.some((e) => e.resourceId === corrMidJoin)).toBe(false);
    expect(connKeep.socket.connected).toBe(true);

    // C. Account disablement directly in DB during post-validation barrier (even before revokeUserSessions runs)
    const disSess = await loginAs(targetMgr.login);
    const revPaused = deferred<void>();
    const revRelease = deferred<void>();
    activeRestores.push(() => revRelease.resolve(undefined));
    const gwAuth = gateway as unknown as {
      reverifyStaffSocket(staff: unknown): Promise<unknown>;
    };
    const origReverify = gwAuth.reverifyStaffSocket.bind(gateway);
    let hit = 0;
    const revSpy = vi.spyOn(gwAuth, 'reverifyStaffSocket').mockImplementation(async (staff) => {
      if (hit === 0) {
        hit += 1;
        revPaused.resolve(undefined);
        await revRelease.promise;
      }
      return origReverify(staff);
    });
    activeRestores.push(() => revSpy.mockRestore());

    const disConn = connectSocket(disSess.cookie);
    await Promise.all([disConn.connected.promise, revPaused.promise]);
    await prisma.user.update({ where: { id: targetMgr.id }, data: { active: false } });
    revRelease.resolve(undefined);
    await disConn.disconnected.promise;
    revSpy.mockRestore();
    expect(disConn.ready).toHaveLength(0);
    expect(disConn.socket.connected).toBe(false);

    // Re-enable user and test revocation IMMEDIATELY AFTER admission (dispatch 0ms before 20ms disconnect)
    await prisma.user.update({ where: { id: targetMgr.id }, data: { active: true } });
    const postAdmitSess = await loginAs(targetMgr.login);
    const postConn = connectSocket(postAdmitSess.cookie);
    await waitFor(() => postConn.ready.length > 0, 'post-admit manager ready');

    await authService.revokeUserSessions(targetMgr.id, 'rt01_immediate_post_admit');
    const corrPost = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'bill.finalized',
      aggregateType: 'bill',
      aggregateId: `rt01-postadmit-${randomUUID()}`,
      payload: { sessionId: 'rt01-test' },
    });
    await waitFor(() => waiterConn.invalidations.find((e) => e.resourceId === corrPost), 'waiter control post-admit');
    await postConn.disconnected.promise;
    expect(postConn.revokedStaff.length).toBe(1);
    expect(postConn.invalidations.some((e) => e.resourceId === corrPost)).toBe(false);
  }, 30000);

  it('closes guest RT-01 paths: session closure mid-handshake, credential expiry mid-handshake, and promotion/replacement mid-handshake', async () => {
    const waiter = await loginAs('waiter@ramanam.demo');
    const waiterConn = connectSocket(waiter.cookie);
    await waitFor(() => waiterConn.ready.length > 0, 'waiter control');

    const restaurant = await prisma.restaurant.findFirstOrThrow({ where: { slug: 'ramanam' } });
    const t6 = await prisma.restaurantTable.findFirstOrThrow({ where: { restaurantId: restaurant.id, tableNumber: 'T6' } });
    const t7 = await prisma.restaurantTable.findFirstOrThrow({ where: { restaurantId: restaurant.id, tableNumber: 'T7' } });
    const dosa = await prisma.menuItem.findFirstOrThrow({
      where: {
        restaurantId: restaurant.id,
        pricingStatus: 'FIXED',
        available: true,
        archivedAt: null,
        variants: { none: {} },
        modifierGroups: { none: {} },
      },
      orderBy: { id: 'asc' },
    });

    async function createApprovedGuestForTable(table: typeof t6) {
      await prisma.diningSession.updateMany({
        where: { tableId: table.id, status: { in: ['OPEN', 'CLOSING'] } },
        data: { status: 'CLOSED', closedAt: new Date(), closureOutcome: 'NO_CHARGE' },
      });
      await prisma.restaurantTable.update({
        where: { id: table.id },
        data: { operationalStatus: 'AVAILABLE' },
      });

      const openRes = await fetch(`${baseUrl}/staff/sessions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
        body: JSON.stringify({ tableId: table.id, guestCount: 2, primaryWaiterId: waiter.user.id }),
      });
      expect(openRes.status).toBe(201);
      const openedSession = (await openRes.json()) as { id: string; version: number };

      const bootRes = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://127.0.0.1:5175' },
        body: JSON.stringify({ qrId: table.qrIdentifier }),
      });
      expect([200, 201]).toContain(bootRes.status);
      const bootSc = getSetCookies(bootRes);
      const bootBody = (await bootRes.json()) as { observedSessionId: string; csrfToken: string };
      const bootCookie = cookiePair(bootSc, 'df_guest_bootstrap');

      const ordRes = await fetch(`${baseUrl}/guest/orders/initial`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://127.0.0.1:5175',
          cookie: bootCookie,
          'x-csrf-token': bootBody.csrfToken,
          'idempotency-key': `rt01-ord-${randomUUID()}`,
        },
        body: JSON.stringify({
          qrId: table.qrIdentifier,
          observedSessionId: bootBody.observedSessionId,
          items: [{ menuItemId: dosa.id, quantity: 1, expectedPricingVersion: dosa.pricingVersion }],
        }),
      });
      expect(ordRes.status).toBe(201);
      const ordSc = getSetCookies(ordRes);
      const ordBody = (await ordRes.json()) as {
        order: { id: string; version: number };
        credentialId: string;
        correlationRef: string;
      };
      const provCookie = cookiePair(ordSc, 'df_guest_session');
      const provCsrf = cookieVal(ordSc, 'df_guest_csrf');

      const accRes = await fetch(`${baseUrl}/staff/orders/${ordBody.order.id}/accept`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: waiter.cookie,
          'x-csrf-token': waiter.csrf,
          'idempotency-key': `rt01-acc-${randomUUID()}`,
        },
        body: JSON.stringify({
          expectedVersion: ordBody.order.version,
          verifyGuestCredentialId: ordBody.credentialId,
          correlationRef: ordBody.correlationRef,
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
      const approvedCookie = cookiePair(promSc, 'df_guest_session');

      // Cancel queued item so session has zero open tasks/bill and can cleanly close as NO_CHARGE
      const itemWithTask = await prisma.orderItem.findFirstOrThrow({
        where: { orderId: ordBody.order.id },
        include: { kitchenTask: true },
      });
      const cancelRes = await fetch(`${baseUrl}/staff/order-items/${itemWithTask.id}/cancel`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
        body: JSON.stringify({
          reason: 'RT-01 clean closure setup',
          expectedVersion: itemWithTask.kitchenTask!.version,
        }),
      });
      expect(cancelRes.status).toBe(200);

      return { sessionId: openedSession.id, credentialId: ordBody.credentialId, bootCookie, approvedCookie };
    }

    const g6 = await createApprovedGuestForTable(t6);
    const g7 = await createApprovedGuestForTable(t7);

    // Control guest on T7 stays connected cleanly
    const g7Conn = connectSocket(g7.approvedCookie);
    await waitFor(() => g7Conn.ready.length > 0, 'T7 control guest df:ready');

    // Case 1: Two T6 guest sockets paused — one after authenticateGuestHandshake, one during joinClientRooms — while session closes
    const gwGuest = gateway as unknown as {
      authenticateGuestHandshake(cookieHeader: string | undefined): Promise<unknown>;
      joinClientRooms(client: Socket, rooms: string[]): Promise<void>;
    };
    const origGuestAuth = gwGuest.authenticateGuestHandshake.bind(gateway);
    const origGuestJoin = gwGuest.joinClientRooms.bind(gateway);
    const g6Paused = deferred<void>();
    const g6JoinPaused = deferred<void>();
    const g6Release = deferred<void>();
    const g6JoinRelease = deferred<void>();
    activeRestores.push(() => {
      g6Release.resolve(undefined);
      g6JoinRelease.resolve(undefined);
    });

    let g6AuthCount = 0;
    const gAuthSpy = vi.spyOn(gwGuest, 'authenticateGuestHandshake').mockImplementation(async (ch) => {
      const res = await origGuestAuth(ch);
      if (ch === g6.approvedCookie && res) {
        g6AuthCount += 1;
        if (g6AuthCount === 1) {
          g6Paused.resolve(undefined);
          await g6Release.promise;
        }
      }
      return res;
    });
    const gJoinSpy = vi.spyOn(gwGuest, 'joinClientRooms').mockImplementation(async (client, rooms) => {
      await origGuestJoin(client, rooms);
      if (rooms.includes(`guest:session:${g6.sessionId}`)) {
        g6JoinPaused.resolve(undefined);
        await g6JoinRelease.promise;
      }
    });
    activeRestores.push(() => {
      gAuthSpy.mockRestore();
      gJoinSpy.mockRestore();
    });

    const g6Conn = connectSocket(g6.approvedCookie);
    const g6JoinConn = connectSocket(g6.approvedCookie);
    await Promise.all([
      g6Conn.connected.promise,
      g6JoinConn.connected.promise,
      g6Paused.promise,
      g6JoinPaused.promise,
    ]);

    const closeG6Res = await fetch(`${baseUrl}/staff/sessions/${g6.sessionId}/close`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({
        expectedVersion: 1,
        outcome: 'NO_CHARGE',
        reason: 'RT-01 session closure race check',
        departureConfirmed: true,
      }),
    });
    expect(closeG6Res.status).toBe(200);

    // Even before g6JoinRelease releases, private event dispatched must NOT reach g6JoinConn (rooms joined, unadmitted)
    const corrMidGuestJoin = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'order.accepted',
      aggregateType: 'order',
      aggregateId: `rt01-g6-midjoin-${randomUUID()}`,
      payload: { sessionId: g6.sessionId, stationIds: [] },
    });
    await waitFor(() => waiterConn.invalidations.find((e) => e.resourceId === corrMidGuestJoin), 'waiter sees mid-join guest close event');

    g6Release.resolve(undefined);
    g6JoinRelease.resolve(undefined);
    await Promise.all([g6Conn.disconnected.promise, g6JoinConn.disconnected.promise]);
    gAuthSpy.mockRestore();
    gJoinSpy.mockRestore();

    expect(g6Conn.ready).toHaveLength(0);
    expect(g6Conn.revokedGuest.length).toBe(1);
    expect(g6JoinConn.ready).toHaveLength(0);
    expect(g6JoinConn.revokedGuest.length).toBe(1);
    expect(g6JoinConn.invalidations.some((e) => e.resourceId === corrMidGuestJoin)).toBe(false);

    const corrClose = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'order.accepted',
      aggregateType: 'order',
      aggregateId: `rt01-g6-closed-${randomUUID()}`,
      payload: { sessionId: g6.sessionId, stationIds: [] },
    });
    await waitFor(() => waiterConn.invalidations.find((e) => e.resourceId === corrClose), 'waiter control after g6 close');
    expect(g6Conn.invalidations.some((e) => e.resourceId === corrClose)).toBe(false);
    expect(g6JoinConn.invalidations.some((e) => e.resourceId === corrClose)).toBe(false);

    // Also test positive control on g7 still works
    const corrG7 = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'service.acknowledged',
      aggregateType: 'serviceRequest',
      aggregateId: `rt01-g7-pos-${randomUUID()}`,
      payload: { sessionId: g7.sessionId, requestType: 'WATER' },
    });
    await waitFor(() => g7Conn.invalidations.find((e) => e.resourceId === corrG7), 'T7 guest positive delivery');

    // Case 2: Guest replacement & old approved / provisional handshake race on T7
    const bootRepRes = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://127.0.0.1:5175' },
      body: JSON.stringify({ qrId: t7.qrIdentifier }),
    });
    expect([200, 201]).toContain(bootRepRes.status);
    const bootRepSc = getSetCookies(bootRepRes);
    const bootRepBody = (await bootRepRes.json()) as { csrfToken: string };
    const bootRepCookie = cookiePair(bootRepSc, 'df_guest_bootstrap');

    const repReqRes = await fetch(`${baseUrl}/guest/sessions/replacement-request`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: bootRepCookie,
        'x-csrf-token': bootRepBody.csrfToken,
        'idempotency-key': `rt01-repreq-${randomUUID()}`,
      },
      body: JSON.stringify({ qrId: t7.qrIdentifier, observedSessionId: g7.sessionId }),
    });
    expect(repReqRes.status).toBe(201);
    const repSc = getSetCookies(repReqRes);
    const repBody = (await repReqRes.json()) as { credentialId: string; correlationRef: string; version: number };
    const repProvCookie = cookiePair(repSc, 'df_guest_session');
    const repProvCsrf = cookieVal(repSc, 'df_guest_csrf');

    const repStaffRes = await fetch(`${baseUrl}/staff/sessions/${g7.sessionId}/replace-guest`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({
        credentialId: repBody.credentialId,
        correlationRef: repBody.correlationRef,
        expectedVersion: repBody.version ?? 1,
      }),
    });
    expect(repStaffRes.status).toBe(200);

    // Pause BOTH the prior approved g7 socket handshake AND the stale provisional repProvCookie handshake
    // right as promoteGuestCredential commits!
    const oldPaused = deferred<void>();
    const provPaused = deferred<void>();
    const releasePromRace = deferred<void>();
    activeRestores.push(() => releasePromRace.resolve(undefined));
    const origGuestAuth2 = gwGuest.authenticateGuestHandshake.bind(gateway);
    const promRaceSpy = vi.spyOn(gwGuest, 'authenticateGuestHandshake').mockImplementation(async (ch) => {
      const res = await origGuestAuth2(ch);
      if (ch === g7.approvedCookie && res) {
        oldPaused.resolve(undefined);
        await releasePromRace.promise;
      } else if (ch === repProvCookie && res) {
        provPaused.resolve(undefined);
        await releasePromRace.promise;
      }
      return res;
    });
    activeRestores.push(() => promRaceSpy.mockRestore());

    const g7OldPending = connectSocket(g7.approvedCookie);
    const repProvPending = connectSocket(repProvCookie);
    await Promise.all([
      g7OldPending.connected.promise,
      repProvPending.connected.promise,
      oldPaused.promise,
      provPaused.promise,
    ]);

    const repPromRes = await fetch(`${baseUrl}/guest/session/promote`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:5175',
        cookie: `${bootRepCookie}; ${repProvCookie}`,
        'x-csrf-token': repProvCsrf,
      },
      body: JSON.stringify({}),
    });
    expect(repPromRes.status).toBe(200);
    const repPromSc = getSetCookies(repPromRes);
    const repApprovedCookie = cookiePair(repPromSc, 'df_guest_session');

    releasePromRace.resolve(undefined);
    await Promise.all([g7OldPending.disconnected.promise, repProvPending.disconnected.promise]);
    promRaceSpy.mockRestore();

    expect(g7OldPending.ready).toHaveLength(0);
    expect(g7OldPending.revokedGuest.length).toBe(1);
    expect(repProvPending.ready).toHaveLength(0); // old provisional cookie rejected cleanly!

    // New approved device works as positive control while g7OldPending & repProvPending receive nothing
    const newG7Conn = connectSocket(repApprovedCookie);
    await waitFor(() => newG7Conn.ready.length > 0, 'replacement approved guest df:ready');

    const corrRepl = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'service.acknowledged',
      aggregateType: 'serviceRequest',
      aggregateId: `rt01-g7-repl-${randomUUID()}`,
      payload: { sessionId: g7.sessionId, requestType: 'WATER' },
    });
    await waitFor(() => newG7Conn.invalidations.find((e) => e.resourceId === corrRepl), 'replacement guest receives event');
    expect(g7OldPending.invalidations.some((e) => e.resourceId === corrRepl)).toBe(false);
    expect(repProvPending.invalidations.some((e) => e.resourceId === corrRepl)).toBe(false);

    // Case 3: Guest credential expiry mid-handshake
    const expPaused = deferred<void>();
    const expRelease = deferred<void>();
    activeRestores.push(() => expRelease.resolve(undefined));
    const origGuestAuth3 = gwGuest.authenticateGuestHandshake.bind(gateway);
    const expSpy = vi.spyOn(gwGuest, 'authenticateGuestHandshake').mockImplementation(async (ch) => {
      const res = await origGuestAuth3(ch);
      if (ch === repApprovedCookie && res) {
        expPaused.resolve(undefined);
        await expRelease.promise;
      }
      return res;
    });
    activeRestores.push(() => expSpy.mockRestore());

    const expConn = connectSocket(repApprovedCookie);
    await Promise.all([expConn.connected.promise, expPaused.promise]);
    await prisma.guestCredential.update({
      where: { id: repBody.credentialId },
      data: { expiresAt: new Date(Date.now() - 5000) },
    });
    expRelease.resolve(undefined);
    await expConn.disconnected.promise;
    expSpy.mockRestore();
    expect(expConn.ready).toHaveLength(0);

    // Close T7 session cleanly via manager endpoint and restore T6/T7 AVAILABLE so subsequent test files stay clean
    const mgrClose = await loginAs('manager@ramanam.demo');
    const closeG7Res = await fetch(`${baseUrl}/staff/sessions/${g7.sessionId}/close`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: mgrClose.cookie, 'x-csrf-token': mgrClose.csrf },
      body: JSON.stringify({
        expectedVersion: 1,
        outcome: 'NO_CHARGE',
        reason: 'RT-01 cleanup T7',
        departureConfirmed: true,
      }),
    });
    expect([200, 201]).toContain(closeG7Res.status);
    await prisma.restaurantTable.updateMany({
      where: { id: { in: [t6.id, t7.id] } },
      data: { operationalStatus: 'AVAILABLE' },
    });
  }, 45000);

  async function assignStaffStationsViaHttp(
    ownerSession: { cookie: string; csrf: string },
    userId: string,
    stationIds: string[],
  ) {
    const res = await fetch(`${baseUrl}/admin/users/${userId}/stations`, {
      method: 'PUT',
      headers: {
        'content-type': 'application/json',
        cookie: ownerSession.cookie,
        'x-csrf-token': ownerSession.csrf,
      },
      body: JSON.stringify({ stationIds }),
    });
    expect(res.status).toBe(200);
    return res.json();
  }

  it('closes station-scope race: reconciles A->B after paused joinClientRooms before df:ready, blocks transient and A deliveries', async () => {
    const { restaurant, user: kitchenUser } = await createDisposableStaff('KITCHEN', 'rt01-st-race');
    const stations = await prisma.kitchenStation.findMany({
      where: { restaurantId: restaurant.id, active: true },
      orderBy: { name: 'asc' },
    });
    expect(stations.length).toBeGreaterThanOrEqual(2);
    const stationA = stations[0]!;
    const stationB = stations[1]!;

    const owner = await loginAs('owner@ramanam.demo');
    await assignStaffStationsViaHttp(owner, kitchenUser.id, [stationA.id]);
    const kitchenSess = await loginAs(kitchenUser.login);

    const ownerConn = connectSocket(owner.cookie);
    await waitFor(() => ownerConn.ready.length > 0, 'owner control df:ready');

    const joinPaused = deferred<void>();
    const releaseJoin = deferred<void>();
    activeRestores.push(() => releaseJoin.resolve(undefined));

    const gwInternal = gateway as unknown as {
      joinClientRooms: (client: Socket, rooms: string[]) => Promise<void>;
    };
    const origJoin = gwInternal.joinClientRooms.bind(gateway);
    const joinSpy = vi.spyOn(gwInternal, 'joinClientRooms').mockImplementation(async (client, rooms) => {
      if (rooms.includes(`station:${stationA.id}`)) {
        joinPaused.resolve(undefined);
        await releaseJoin.promise;
      }
      await origJoin(client, rooms);
    });
    activeRestores.push(() => joinSpy.mockRestore());

    const kitchenConn = connectSocket(kitchenSess.cookie);
    await Promise.all([kitchenConn.connected.promise, joinPaused.promise]);
    expect(kitchenConn.ready).toHaveLength(0);
    expect(revocationService.getPendingHandshakeCount()).toBe(1);

    await assignStaffStationsViaHttp(owner, kitchenUser.id, [stationB.id]);

    const dbAssignments = await prisma.kitchenStaffAssignment.findMany({
      where: { userId: kitchenUser.id },
      select: { stationId: true },
    });
    expect(dbAssignments.map((a) => a.stationId)).toEqual([stationB.id]);

    const pendingServerSocket = server.sockets.sockets.get(kitchenConn.socket.id!);
    expect(pendingServerSocket?.rooms.has(`station:${stationB.id}`)).toBe(true);
    expect(kitchenConn.ready).toHaveLength(0);

    // No transient delivery while pending/paused
    const transientA = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'kitchen.task.created',
      aggregateType: 'kitchenTask',
      aggregateId: `st-transient-a-${randomUUID()}`,
      payload: { stationId: stationA.id },
    });
    const transientB = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'kitchen.task.created',
      aggregateType: 'kitchenTask',
      aggregateId: `st-transient-b-${randomUUID()}`,
      payload: { stationId: stationB.id },
    });
    await waitFor(
      () =>
        ownerConn.invalidations.some((e) => e.resourceId === transientA) &&
        ownerConn.invalidations.some((e) => e.resourceId === transientB),
      'owner receives transient control events',
    );
    expect(kitchenConn.invalidations.some((e) => e.resourceId === transientA || e.resourceId === transientB)).toBe(
      false,
    );

    releaseJoin.resolve(undefined);
    await waitFor(() => kitchenConn.ready.length > 0, 'kitchen df:ready after reconciliation');
    joinSpy.mockRestore();

    const admittedSocket = server.sockets.sockets.get(kitchenConn.socket.id!);
    expect(admittedSocket).toBeDefined();
    expect(admittedSocket?.rooms.has(`station:${stationA.id}`)).toBe(false);
    expect(admittedSocket?.rooms.has(`station:${stationB.id}`)).toBe(true);
    expect(admittedSocket?.rooms.has(`restaurant:${restaurant.id}:staff`)).toBe(true);
    expect(admittedSocket?.rooms.has(`staff:${kitchenUser.id}`)).toBe(true);
    expect(admittedSocket?.rooms.has(`restaurant:${restaurant.id}:role:KITCHEN`)).toBe(true);

    const corrA = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'kitchen.task.created',
      aggregateType: 'kitchenTask',
      aggregateId: `st-post-a-${randomUUID()}`,
      payload: { stationId: stationA.id },
    });
    const corrB = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'kitchen.task.created',
      aggregateType: 'kitchenTask',
      aggregateId: `st-post-b-${randomUUID()}`,
      payload: { stationId: stationB.id },
    });

    await waitFor(
      () =>
        ownerConn.invalidations.some((e) => e.resourceId === corrA) &&
        ownerConn.invalidations.some((e) => e.resourceId === corrB) &&
        kitchenConn.invalidations.some((e) => e.resourceId === corrB),
      'positive controls receive station A and B events',
    );
    expect(kitchenConn.invalidations.some((e) => e.resourceId === corrA)).toBe(false);
  }, 30000);

  it('closes station-scope race: handles reassignment during reconciliation (A->B->C) and repeated oscillation fail-closed', async () => {
    const { restaurant, user: kitchenUser } = await createDisposableStaff('KITCHEN', 'rt01-st-reconcile');
    const stations = await prisma.kitchenStation.findMany({
      where: { restaurantId: restaurant.id, active: true },
      orderBy: { name: 'asc' },
    });
    expect(stations.length).toBeGreaterThanOrEqual(3);
    const stationA = stations[0]!;
    const stationB = stations[1]!;
    const stationC = stations[2]!;

    const owner = await loginAs('owner@ramanam.demo');
    await assignStaffStationsViaHttp(owner, kitchenUser.id, [stationA.id]);
    const kitchenSess = await loginAs(kitchenUser.login);

    const ownerConn = connectSocket(owner.cookie);
    await waitFor(() => ownerConn.ready.length > 0, 'owner df:ready');

    const gwInternal = gateway as unknown as {
      joinClientRooms: (client: Socket, rooms: string[]) => Promise<void>;
      reconcileClientStationRooms: (client: Socket, addRooms: string[], removeRooms: string[]) => Promise<void>;
    };

    const joinPaused = deferred<void>();
    const releaseJoin = deferred<void>();
    activeRestores.push(() => releaseJoin.resolve(undefined));
    const origJoin = gwInternal.joinClientRooms.bind(gateway);
    const joinSpy = vi.spyOn(gwInternal, 'joinClientRooms').mockImplementation(async (client, rooms) => {
      if (rooms.includes(`station:${stationA.id}`)) {
        joinPaused.resolve(undefined);
        await releaseJoin.promise;
      }
      await origJoin(client, rooms);
    });
    activeRestores.push(() => joinSpy.mockRestore());

    const reconcilePaused = deferred<void>();
    const releaseReconcile = deferred<void>();
    activeRestores.push(() => releaseReconcile.resolve(undefined));
    expect(typeof gwInternal.reconcileClientStationRooms).toBe('function');
    const origReconcile = gwInternal.reconcileClientStationRooms.bind(gateway);
    let reconcileHit = false;
    const reconcileSpy = vi
      .spyOn(gwInternal, 'reconcileClientStationRooms')
      .mockImplementation(async (client, addRooms, removeRooms) => {
        if (!reconcileHit && removeRooms.includes(`station:${stationA.id}`)) {
          reconcileHit = true;
          await origReconcile(client, addRooms, removeRooms);
          reconcilePaused.resolve(undefined);
          await releaseReconcile.promise;
          return;
        }
        await origReconcile(client, addRooms, removeRooms);
      });
    activeRestores.push(() => reconcileSpy.mockRestore());

    const kitchenConn = connectSocket(kitchenSess.cookie);
    await Promise.all([kitchenConn.connected.promise, joinPaused.promise]);

    await assignStaffStationsViaHttp(owner, kitchenUser.id, [stationB.id]);
    releaseJoin.resolve(undefined);

    await reconcilePaused.promise;
    expect(kitchenConn.ready).toHaveLength(0);

    // Reassign B -> C while reconciliation is in flight
    await assignStaffStationsViaHttp(owner, kitchenUser.id, [stationC.id]);

    // Ensure no transient delivery before reconciliation completes
    const midCorrB = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'kitchen.task.created',
      aggregateType: 'kitchenTask',
      aggregateId: `st-mid-b-${randomUUID()}`,
      payload: { stationId: stationB.id },
    });
    await waitFor(() => ownerConn.invalidations.some((e) => e.resourceId === midCorrB), 'owner receives mid B event');
    expect(kitchenConn.invalidations.some((e) => e.resourceId === midCorrB)).toBe(false);

    releaseReconcile.resolve(undefined);
    await waitFor(() => kitchenConn.ready.length > 0, 'kitchen df:ready after A->B->C');
    joinSpy.mockRestore();
    reconcileSpy.mockRestore();

    const admittedSocket = server.sockets.sockets.get(kitchenConn.socket.id!);
    expect(admittedSocket?.rooms.has(`station:${stationA.id}`)).toBe(false);
    expect(admittedSocket?.rooms.has(`station:${stationB.id}`)).toBe(false);
    expect(admittedSocket?.rooms.has(`station:${stationC.id}`)).toBe(true);

    const corrA = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'kitchen.task.created',
      aggregateType: 'kitchenTask',
      aggregateId: `st-abc-a-${randomUUID()}`,
      payload: { stationId: stationA.id },
    });
    const corrB = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'kitchen.task.created',
      aggregateType: 'kitchenTask',
      aggregateId: `st-abc-b-${randomUUID()}`,
      payload: { stationId: stationB.id },
    });
    const corrC = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'kitchen.task.created',
      aggregateType: 'kitchenTask',
      aggregateId: `st-abc-c-${randomUUID()}`,
      payload: { stationId: stationC.id },
    });

    await waitFor(
      () =>
        ownerConn.invalidations.some((e) => e.resourceId === corrA) &&
        ownerConn.invalidations.some((e) => e.resourceId === corrB) &&
        ownerConn.invalidations.some((e) => e.resourceId === corrC) &&
        kitchenConn.invalidations.some((e) => e.resourceId === corrC),
      'owner gets A/B/C and kitchen gets C',
    );
    expect(kitchenConn.invalidations.some((e) => e.resourceId === corrA)).toBe(false);
    expect(kitchenConn.invalidations.some((e) => e.resourceId === corrB)).toBe(false);

    // Exhaust MAX_STATION_RECONCILE_ATTEMPTS via continuous oscillation -> must abort fail-closed without df:ready
    const gwReverify = gateway as unknown as {
      reverifyStaffSocket: (staff: unknown) => Promise<{ expiresAt: Date; userVersion: number; stationIds: string[] } | null>;
    };
    const origReverify = gwReverify.reverifyStaffSocket.bind(gateway);
    let revAttempt = 0;
    const oscSpy = vi.spyOn(gwReverify, 'reverifyStaffSocket').mockImplementation(async (staffArg) => {
      const res = await origReverify(staffArg);
      const sObj = staffArg as { identity?: { id?: string } };
      if (sObj?.identity?.id === kitchenUser.id) {
        if (revAttempt > 0 && revAttempt <= 5) {
          const nextId = revAttempt % 2 === 1 ? stationA.id : stationB.id;
          await assignStaffStationsViaHttp(owner, kitchenUser.id, [nextId]);
        }
        revAttempt += 1;
      }
      return res;
    });
    activeRestores.push(() => oscSpy.mockRestore());

    const failClosedConn = connectSocket(kitchenSess.cookie);
    await failClosedConn.disconnected.promise;
    oscSpy.mockRestore();
    expect(failClosedConn.ready).toHaveLength(0);
    expect(revocationService.getPendingHandshakeCount()).toBe(0);
  }, 30000);

  it('closes station-scope race: handles removal of all assignments ([A]->[]) during pending handshake and on admitted sockets', async () => {
    const { restaurant, user: kitchenUser } = await createDisposableStaff('KITCHEN', 'rt01-st-clear');
    const stations = await prisma.kitchenStation.findMany({
      where: { restaurantId: restaurant.id, active: true },
      orderBy: { name: 'asc' },
    });
    expect(stations.length).toBeGreaterThanOrEqual(2);
    const stationA = stations[0]!;
    const stationB = stations[1]!;

    const owner = await loginAs('owner@ramanam.demo');
    await assignStaffStationsViaHttp(owner, kitchenUser.id, [stationA.id]);
    const kitchenSess = await loginAs(kitchenUser.login);

    const ownerConn = connectSocket(owner.cookie);
    await waitFor(() => ownerConn.ready.length > 0, 'owner df:ready');

    const gwInternal = gateway as unknown as {
      joinClientRooms: (client: Socket, rooms: string[]) => Promise<void>;
    };
    const joinPaused = deferred<void>();
    const releaseJoin = deferred<void>();
    activeRestores.push(() => releaseJoin.resolve(undefined));
    const origJoin = gwInternal.joinClientRooms.bind(gateway);
    const joinSpy = vi.spyOn(gwInternal, 'joinClientRooms').mockImplementation(async (client, rooms) => {
      if (rooms.includes(`station:${stationA.id}`)) {
        joinPaused.resolve(undefined);
        await releaseJoin.promise;
      }
      await origJoin(client, rooms);
    });
    activeRestores.push(() => joinSpy.mockRestore());

    const pendingClearConn = connectSocket(kitchenSess.cookie);
    await Promise.all([pendingClearConn.connected.promise, joinPaused.promise]);

    await assignStaffStationsViaHttp(owner, kitchenUser.id, []);
    const dbEmpty = await prisma.kitchenStaffAssignment.findMany({ where: { userId: kitchenUser.id } });
    expect(dbEmpty).toHaveLength(0);

    releaseJoin.resolve(undefined);
    await waitFor(() => pendingClearConn.ready.length > 0, 'kitchen df:ready after [] assignment');
    joinSpy.mockRestore();

    const admittedEmptySocket = server.sockets.sockets.get(pendingClearConn.socket.id!);
    expect(admittedEmptySocket).toBeDefined();
    const emptySocketStationRooms = Array.from(admittedEmptySocket?.rooms ?? []).filter((r) => r.startsWith('station:'));
    expect(emptySocketStationRooms).toEqual([]);
    expect(admittedEmptySocket?.rooms.has(`restaurant:${restaurant.id}:staff`)).toBe(true);
    expect(admittedEmptySocket?.rooms.has(`staff:${kitchenUser.id}`)).toBe(true);
    expect(admittedEmptySocket?.rooms.has(`restaurant:${restaurant.id}:role:KITCHEN`)).toBe(true);

    const corrClearA = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'kitchen.task.created',
      aggregateType: 'kitchenTask',
      aggregateId: `st-clear-a-${randomUUID()}`,
      payload: { stationId: stationA.id },
    });
    const corrStaffCtrl = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'table.status_changed',
      aggregateType: 'table',
      aggregateId: `st-clear-ctrl-${randomUUID()}`,
      payload: { operationalStatus: 'OCCUPIED' },
    });
    await waitFor(
      () =>
        ownerConn.invalidations.some((e) => e.resourceId === corrClearA) &&
        pendingClearConn.invalidations.some((e) => e.resourceId === corrStaffCtrl),
      'staff control event arrives on zero-station socket while owner receives A',
    );
    expect(pendingClearConn.invalidations.some((e) => e.resourceId === corrClearA)).toBe(false);

    // Now test already-admitted transitions: [] -> [B] -> []
    await assignStaffStationsViaHttp(owner, kitchenUser.id, [stationB.id]);
    await waitFor(
      () => pendingClearConn.stationsUpdated.some((u) => u.stationIds.length === 1 && u.stationIds[0] === stationB.id),
      'admitted socket receives staff.stations_updated [B]',
    );
    expect(admittedEmptySocket?.rooms.has(`station:${stationB.id}`)).toBe(true);

    const corrAdmittedB = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'kitchen.task.created',
      aggregateType: 'kitchenTask',
      aggregateId: `st-adm-b-${randomUUID()}`,
      payload: { stationId: stationB.id },
    });
    await waitFor(() => pendingClearConn.invalidations.some((e) => e.resourceId === corrAdmittedB), 'admitted gets B');

    await assignStaffStationsViaHttp(owner, kitchenUser.id, []);
    await waitFor(
      () => pendingClearConn.stationsUpdated.some((u) => u.stationIds.length === 0),
      'admitted socket receives staff.stations_updated []',
    );
    const roomsAfterAdmittedClear = Array.from(admittedEmptySocket?.rooms ?? []).filter((r) =>
      r.startsWith('station:'),
    );
    expect(roomsAfterAdmittedClear).toEqual([]);

    const corrAdmittedBPostClear = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'kitchen.task.created',
      aggregateType: 'kitchenTask',
      aggregateId: `st-adm-b-cleared-${randomUUID()}`,
      payload: { stationId: stationB.id },
    });
    const corrStaffCtrl2 = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'table.status_changed',
      aggregateType: 'table',
      aggregateId: `st-adm-ctrl2-${randomUUID()}`,
      payload: { operationalStatus: 'AVAILABLE' },
    });
    await waitFor(
      () =>
        ownerConn.invalidations.some((e) => e.resourceId === corrAdmittedBPostClear) &&
        pendingClearConn.invalidations.some((e) => e.resourceId === corrStaffCtrl2),
      'post-clear staff control delivered while owner gets B',
    );
    expect(pendingClearConn.invalidations.some((e) => e.resourceId === corrAdmittedBPostClear)).toBe(false);
  }, 30000);

  it('blocks old-station delivery after database commit while station notification is delayed', async () => {
    const { restaurant, user: kitchenUser } = await createDisposableStaff('KITCHEN', 'rt01-st-commit');
    const stations = await prisma.kitchenStation.findMany({
      where: { restaurantId: restaurant.id, active: true },
      orderBy: { name: 'asc' },
    });
    expect(stations.length).toBeGreaterThanOrEqual(2);
    const stationA = stations[0]!;
    const stationB = stations[1]!;
    const owner = await loginAs('owner@ramanam.demo');
    await assignStaffStationsViaHttp(owner, kitchenUser.id, [stationA.id]);
    const kitchenSession = await loginAs(kitchenUser.login);
    const kitchen = connectSocket(kitchenSession.cookie);
    const kitchenSibling = connectSocket(kitchenSession.cookie);
    const ownerSocket = connectSocket(owner.cookie);
    await waitFor(() => kitchen.ready.length > 0 && kitchenSibling.ready.length > 0 && ownerSocket.ready.length > 0, 'admitted control sockets');
    const revisionA = (await prisma.user.findUniqueOrThrow({ where: { id: kitchenUser.id } })).version;

    const oldRead = deferred<void>();
    const releaseOldRead = deferred<void>();
    activeRestores.push(() => releaseOldRead.resolve(undefined));
    const gatewayVerifier = gateway as unknown as {
      reverifyStaffSocket: (staff: unknown) => Promise<{ expiresAt: Date; userVersion: number; stationIds: string[] } | null>;
    };
    const originalReverify = gatewayVerifier.reverifyStaffSocket.bind(gateway);
    let pendingReads = 0;
    const reverifySpy = vi.spyOn(gatewayVerifier, 'reverifyStaffSocket').mockImplementation(async (staffArg) => {
      const result = await originalReverify(staffArg);
      const context = staffArg as { identity?: { id?: string } };
      if (context.identity?.id === kitchenUser.id && ++pendingReads === 2) {
        oldRead.resolve(undefined);
        await releaseOldRead.promise;
      }
      return result;
    });
    activeRestores.push(() => reverifySpy.mockRestore());
    const pending = connectSocket(kitchenSession.cookie);
    await oldRead.promise;
    expect(pending.ready).toHaveLength(0);

    const committed = deferred<void>();
    const release = deferred<void>();
    activeRestores.push(() => release.resolve(undefined));
    const originalTransaction = prisma.$transaction.bind(prisma) as (...args: unknown[]) => Promise<unknown>;
    let pauseNext = true;
    const transactionSpy = vi.spyOn(prisma, '$transaction').mockImplementation((async (...args: unknown[]) => {
      const result = await originalTransaction(...args);
      if (pauseNext && typeof args[0] === 'function') {
        pauseNext = false;
        committed.resolve(undefined);
        await release.promise;
      }
      return result;
    }) as typeof prisma.$transaction);
    activeRestores.push(() => transactionSpy.mockRestore());

    const updatePromise = assignStaffStationsViaHttp(owner, kitchenUser.id, [stationB.id]);
    await committed.promise;
    expect((await prisma.kitchenStaffAssignment.findMany({ where: { userId: kitchenUser.id } })).map((a) => a.stationId)).toEqual([stationB.id]);

    const oldEvent = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'kitchen.task.created',
      aggregateType: 'kitchenTask',
      aggregateId: `st-committed-old-${randomUUID()}`,
      payload: { stationId: stationA.id },
    });
    await waitFor(() => ownerSocket.invalidations.some((e) => e.resourceId === oldEvent), 'owner receives old-station control');
    expect(kitchen.invalidations.some((e) => e.resourceId === oldEvent)).toBe(false);
    expect(kitchenSibling.invalidations.some((e) => e.resourceId === oldEvent)).toBe(false);

    releaseOldRead.resolve(undefined);
    await pending.disconnected.promise;
    expect(pending.ready).toHaveLength(0);
    reverifySpy.mockRestore();

    release.resolve(undefined);
    await updatePromise;
    transactionSpy.mockRestore();
    const admitted = server.sockets.sockets.get(kitchen.socket.id!);
    expect(admitted?.rooms.has(`station:${stationA.id}`)).toBe(false);
    expect(admitted?.rooms.has(`station:${stationB.id}`)).toBe(true);
    const siblingSocket = server.sockets.sockets.get(kitchenSibling.socket.id!);
    expect(siblingSocket?.rooms.has(`station:${stationA.id}`)).toBe(false);
    expect(siblingSocket?.rooms.has(`station:${stationB.id}`)).toBe(true);
    const revisionB = (await prisma.user.findUniqueOrThrow({ where: { id: kitchenUser.id } })).version;
    expect(revisionB).toBeGreaterThan(revisionA);
    await revocationService.syncStaffStationAssignments(kitchenUser.id, restaurant.id, [stationA.id], false, revisionA);
    expect(admitted?.rooms.has(`station:${stationA.id}`)).toBe(false);
    expect(admitted?.rooms.has(`station:${stationB.id}`)).toBe(true);

    const newEvent = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'kitchen.task.created',
      aggregateType: 'kitchenTask',
      aggregateId: `st-committed-new-${randomUUID()}`,
      payload: { stationId: stationB.id },
    });
    await waitFor(() => kitchen.invalidations.some((e) => e.resourceId === newEvent) && kitchenSibling.invalidations.some((e) => e.resourceId === newEvent), 'both kitchen sockets receive new station');
    const reconnected = connectSocket(kitchenSession.cookie);
    await waitFor(() => reconnected.ready.length > 0, 'fresh handshake with committed station B');
    const reconnectedSocket = server.sockets.sockets.get(reconnected.socket.id!);
    expect(reconnectedSocket?.rooms.has(`station:${stationA.id}`)).toBe(false);
    expect(reconnectedSocket?.rooms.has(`station:${stationB.id}`)).toBe(true);
  }, 30000);

  it('prunes a deactivated station from admitted kitchen and all-station owner sockets', async () => {
    const { restaurant, user: kitchenUser } = await createDisposableStaff('KITCHEN', 'rt01-st-deactivate');
    const station = await prisma.kitchenStation.create({
      data: { restaurantId: restaurant.id, name: `RT01 temporary ${randomUUID()}` },
    });
    const owner = await loginAs('owner@ramanam.demo');
    // Seed a disposable assignment directly so no earlier in-memory user revision
    // can accidentally hide a delayed notification after deactivation.
    await prisma.kitchenStaffAssignment.create({
      data: { userId: kitchenUser.id, restaurantId: restaurant.id, stationId: station.id },
    });
    const kitchenSession = await loginAs(kitchenUser.login);
    const kitchen = connectSocket(kitchenSession.cookie);
    const ownerSocket = connectSocket(owner.cookie);
    await waitFor(() => kitchen.ready.length > 0 && ownerSocket.ready.length > 0, 'station sockets admitted');
    expect(server.sockets.sockets.get(kitchen.socket.id!)?.rooms.has(`station:${station.id}`)).toBe(true);
    expect(server.sockets.sockets.get(ownerSocket.socket.id!)?.rooms.has(`station:${station.id}`)).toBe(true);

    const response = await fetch(`${baseUrl}/admin/stations/${station.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: owner.cookie, 'x-csrf-token': owner.csrf },
      body: JSON.stringify({ active: false, expectedVersion: station.version }),
    });
    expect(response.status).toBe(200);
    expect(server.sockets.sockets.get(kitchen.socket.id!)?.rooms.has(`station:${station.id}`)).toBe(false);
    expect(server.sockets.sockets.get(ownerSocket.socket.id!)?.rooms.has(`station:${station.id}`)).toBe(false);
    const assignmentRevision = (await prisma.user.findUniqueOrThrow({ where: { id: kitchenUser.id } })).version;
    await revocationService.syncStaffStationAssignments(kitchenUser.id, restaurant.id, [station.id], false, assignmentRevision);
    expect(server.sockets.sockets.get(kitchen.socket.id!)?.rooms.has(`station:${station.id}`)).toBe(false);

    const eventId = await dispatchOutboxEventFor({
      restaurantId: restaurant.id,
      eventType: 'kitchen.task.created',
      aggregateType: 'kitchenTask',
      aggregateId: `st-deactivated-${randomUUID()}`,
      payload: { stationId: station.id },
    });
    await waitFor(() => ownerSocket.invalidations.some((e) => e.resourceId === eventId), 'owner role control');
    expect(kitchen.invalidations.some((e) => e.resourceId === eventId)).toBe(false);

    const reconnect = connectSocket(kitchenSession.cookie);
    await waitFor(() => reconnect.ready.length > 0, 'kitchen reconnect after station deactivation');
    expect(server.sockets.sockets.get(reconnect.socket.id!)?.rooms.has(`station:${station.id}`)).toBe(false);

    const reactivate = await fetch(`${baseUrl}/admin/stations/${station.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: owner.cookie, 'x-csrf-token': owner.csrf },
      body: JSON.stringify({ active: true, expectedVersion: station.version + 1 }),
    });
    expect(reactivate.status).toBe(200);
    const activeReconnect = connectSocket(kitchenSession.cookie);
    await waitFor(() => activeReconnect.ready.length > 0, 'kitchen reconnect after reactivation');
    const activeSocket = server.sockets.sockets.get(activeReconnect.socket.id!);
    expect(activeSocket?.rooms.has(`station:${station.id}`)).toBe(true);
    await revocationService.pruneInactiveStationRoom(restaurant.id, station.id, station.version + 1);
    expect(activeSocket?.rooms.has(`station:${station.id}`)).toBe(true);
  }, 30000);

  it('disconnects old station sockets if post-commit room synchronization fails', async () => {
    const { restaurant, user: kitchenUser } = await createDisposableStaff('KITCHEN', 'rt01-st-fail');
    const stations = await prisma.kitchenStation.findMany({
      where: { restaurantId: restaurant.id, active: true },
      orderBy: { name: 'asc' },
    });
    const stationA = stations[0]!;
    const stationB = stations[1]!;
    const owner = await loginAs('owner@ramanam.demo');
    await assignStaffStationsViaHttp(owner, kitchenUser.id, [stationA.id]);
    const kitchenSession = await loginAs(kitchenUser.login);
    const kitchen = connectSocket(kitchenSession.cookie);
    await waitFor(() => kitchen.ready.length > 0, 'kitchen admitted before notification failure');

    const syncSpy = vi.spyOn(revocationService, 'syncStaffStationAssignments').mockRejectedValueOnce(new Error('injected room sync failure'));
    activeRestores.push(() => syncSpy.mockRestore());
    const response = await fetch(`${baseUrl}/admin/users/${kitchenUser.id}/stations`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie: owner.cookie, 'x-csrf-token': owner.csrf },
      body: JSON.stringify({ stationIds: [stationB.id] }),
    });
    expect(response.status).toBe(500);
    await kitchen.disconnected.promise;
    expect(kitchen.revokedStaff).toContainEqual({ reason: 'station_sync_failed' });
    expect((await prisma.kitchenStaffAssignment.findMany({ where: { userId: kitchenUser.id } })).map((a) => a.stationId)).toEqual([stationB.id]);
    syncSpy.mockRestore();

    const reconnect = connectSocket(kitchenSession.cookie);
    await waitFor(() => reconnect.ready.length > 0, 'fresh B-only handshake after failure');
    const socket = server.sockets.sockets.get(reconnect.socket.id!);
    expect(socket?.rooms.has(`station:${stationA.id}`)).toBe(false);
    expect(socket?.rooms.has(`station:${stationB.id}`)).toBe(true);
  }, 30000);
});
