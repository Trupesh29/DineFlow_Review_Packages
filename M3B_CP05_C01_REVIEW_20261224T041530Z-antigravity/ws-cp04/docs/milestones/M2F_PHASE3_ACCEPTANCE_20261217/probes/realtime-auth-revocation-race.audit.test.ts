import 'reflect-metadata';
import { writeFileSync } from 'node:fs';
import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { io as createSocketClient, type Socket } from 'socket.io-client';
import type { Server } from 'socket.io';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { AppModule } from '../../../../apps/api/src/app.module.js';
import { GlobalHttpExceptionFilter } from '../../../../apps/api/src/common/filters/http-exception.filter.js';
import { requestIdMiddleware } from '../../../../apps/api/src/common/middleware/request-id.middleware.js';
import { assertSafeIntegrationTestDatabase } from '../../../../apps/api/src/database/test-db-guard.js';
import { runDemoSeed } from '../../../../apps/api/src/database/seed.js';
import { PrismaService } from '../../../../apps/api/src/database/prisma.service.js';
import { AuthService } from '../../../../apps/api/src/modules/auth/auth.service.js';
import { RealtimeGateway } from '../../../../apps/api/src/realtime/realtime.gateway.js';
import { RealtimeRevocationService } from '../../../../apps/api/src/realtime/realtime-revocation.service.js';

const DEMO_PASSWORD = 'DineFlowDemo!2026';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function getCookiePair(headers: Headers, name: string): string {
  const setCookies = typeof headers.getSetCookie === 'function' ? headers.getSetCookie() : [];
  const pair = setCookies.map((value) => value.split(';')[0] ?? '').find((value) => value.startsWith(`${name}=`));
  if (!pair) throw new Error(`Login response did not set ${name}`);
  return pair;
}

function waitForSocketEvent<T = unknown>(socket: Socket, eventName: string, timeoutMs = 12_000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(eventName, onEvent);
      reject(new Error(`Timed out waiting for Socket.IO ${eventName}`));
    }, timeoutMs);
    const onEvent = (value: T) => {
      clearTimeout(timer);
      resolve(value);
    };
    socket.once(eventName, onEvent);
  });
}

let app: INestApplication | undefined;
let moduleRef: TestingModule | undefined;
let managerSocket: Socket | undefined;
let controlSocket: Socket | undefined;
let releaseManagerAuth: (() => void) | undefined;
let restoreSpies: (() => void) | undefined;

beforeAll(async () => {
  if (!process.env.TEST_DATABASE_URL) throw new Error('A run-owned TEST_DATABASE_URL is required');
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  process.env.DEMO_SEED_ENABLED = 'true';
  process.env.DINEFLOW_DATASET = 'ramanam';

  moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = moduleRef.createNestApplication();
  const expressApp = app.getHttpAdapter().getInstance() as { set: (key: string, value: unknown) => void };
  expressApp.set('trust proxy', false);
  app.setGlobalPrefix('api/v1');
  app.use(requestIdMiddleware);
  app.useGlobalFilters(new GlobalHttpExceptionFilter());
  await app.listen(0, '127.0.0.1');

  await assertSafeIntegrationTestDatabase(moduleRef.get(PrismaService));
  await runDemoSeed(moduleRef.get(PrismaService), DEMO_PASSWORD);
}, 60_000);

afterAll(async () => {
  releaseManagerAuth?.();
  managerSocket?.disconnect();
  controlSocket?.disconnect();
  restoreSpies?.();
  await app?.close();
});

it('captures a staff authentication/revocation interleaving and checks private delivery', async () => {
  if (!app || !moduleRef) throw new Error('Probe application did not initialize');
  const prisma = moduleRef.get(PrismaService);
  const authService = moduleRef.get(AuthService);
  const revocation = moduleRef.get(RealtimeRevocationService);
  const gateway = moduleRef.get(RealtimeGateway);
  const server = (gateway as unknown as { server: Server }).server;
  if (!server) throw new Error('Realtime gateway server was not initialized');

  const address = app.getHttpServer().address();
  if (!address || typeof address === 'string') throw new Error('Probe server has no TCP address');
  const baseUrl = `http://127.0.0.1:${address.port}/api/v1`;
  const websocketUrl = `http://127.0.0.1:${address.port}`;

  async function login(login: string) {
    const response = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ login, password: DEMO_PASSWORD }),
    });
    if (response.status !== 200) throw new Error(`Demo login failed for role ${login.split('@')[0]}: ${response.status}`);
    const cookie = getCookiePair(response.headers, 'df_staff_session');
    return { cookie, rawToken: decodeURIComponent(cookie.slice('df_staff_session='.length)) };
  }

  const manager = await login('manager@ramanam.demo');
  const waiter = await login('waiter@ramanam.demo');
  const managerUser = await prisma.user.findFirstOrThrow({ where: { login: 'manager@ramanam.demo' } });
  const restaurant = await prisma.restaurant.findUniqueOrThrow({ where: { id: managerUser.restaurantId } });
  const managerSession = await prisma.staffSession.findFirstOrThrow({ where: { userId: managerUser.id, revokedAt: null } });

  const authResolved = deferred<unknown>();
  const releaseAuth = deferred<void>();
  releaseManagerAuth = () => releaseAuth.resolve(undefined);
  const originalValidate = authService.validateSessionToken.bind(authService);
  const authSpy = vi.spyOn(authService, 'validateSessionToken').mockImplementation(async (rawToken) => {
    const validated = await originalValidate(rawToken);
    if (rawToken === manager.rawToken) {
      authResolved.resolve(validated);
      await releaseAuth.promise;
    }
    return validated;
  });
  const scanCounts: number[] = [];
  const originalScan = revocation.revokeUserStaffSessions.bind(revocation);
  const scanSpy = vi.spyOn(revocation, 'revokeUserStaffSessions').mockImplementation((userId) => {
    const count = originalScan(userId);
    scanCounts.push(count);
    return count;
  });
  restoreSpies = () => {
    authSpy.mockRestore();
    scanSpy.mockRestore();
  };

  const managerReady = deferred<unknown>();
  const controlReady = deferred<unknown>();
  const managerConnect = deferred<void>();
  const controlConnect = deferred<void>();
  const managerRevocations: unknown[] = [];
  managerSocket = createSocketClient(websocketUrl, {
    path: '/socket.io',
    transports: ['websocket'],
    reconnection: false,
    extraHeaders: { cookie: manager.cookie },
  });
  managerSocket.on('df:ready', (event) => managerReady.resolve(event));
  managerSocket.on('staff.revoked', (event) => managerRevocations.push(event));
  managerSocket.on('connect', () => managerConnect.resolve(undefined));
  const controlCookie = waiter.cookie;
  controlSocket = createSocketClient(websocketUrl, {
    path: '/socket.io',
    transports: ['websocket'],
    reconnection: false,
    extraHeaders: { cookie: controlCookie },
  });
  controlSocket.on('df:ready', (event) => controlReady.resolve(event));
  controlSocket.on('connect', () => controlConnect.resolve(undefined));

  const controlConnected = controlConnect.promise;
  controlSocket.connect();
  await Promise.all([controlConnected, controlReady.promise]);

  const managerConnected = managerConnect.promise;
  managerSocket.connect();
  await Promise.all([managerConnected, authResolved.promise]);
  const serverSocketAtBarrier = server.sockets.sockets.get(managerSocket.id!);
  if (!serverSocketAtBarrier) throw new Error('In-flight manager socket was missing from the live Socket.IO registry');
  const barrierState = {
    transportConnected: managerSocket.connected,
    authValidated: true,
    serverDataKeys: Object.keys(serverSocketAtBarrier.data as Record<string, unknown>).sort(),
    protectedRoomsBeforeRelease: Array.from(serverSocketAtBarrier.rooms).filter((room) => room !== managerSocket!.id),
  };

  const dbRevokedCount = await authService.revokeUserSessions(managerUser.id, 'phase3_audit_barrier');
  const sessionAfterRevocation = await prisma.staffSession.findUniqueOrThrow({ where: { id: managerSession.id } });
  const scannerResult = scanCounts.at(-1) ?? null;

  releaseAuth.resolve(undefined);
  releaseManagerAuth = undefined;
  await managerReady.promise;
  const serverSocketAfterAuth = server.sockets.sockets.get(managerSocket.id!);
  if (!serverSocketAfterAuth) throw new Error('Manager socket disconnected before post-revocation room inspection');

  const managerEvent = deferred<unknown>();
  const controlEvent = deferred<unknown>();
  managerSocket.once('df:invalidation', (event) => managerEvent.resolve(event));
  controlSocket.once('df:invalidation', (event) => controlEvent.resolve(event));
  await gateway.dispatchOutboxEvent({
    outboxId: 'audit-only',
    eventId: 'phase3-revocation-barrier-positive-control',
    restaurantId: restaurant.id,
    eventType: 'bill.finalized',
    aggregateType: 'bill',
    aggregateId: 'audit-only',
    aggregateVersion: 1,
    payload: { sessionId: 'audit-only' },
  });
  const [managerDelivery, controlDelivery] = await Promise.all([managerEvent.promise, controlEvent.promise]);

  const result = {
    capturedAt: new Date().toISOString(),
    candidateSha: process.env.PHASE3_CANDIDATE_SHA,
    runId: process.env.DINEFLOW_VERIFY_RUN_ID,
    database: process.env.DINEFLOW_VERIFY_OWNED_DB,
    barrier: barrierState,
    databaseSessionRevokedBeforeAuthReturn: sessionAfterRevocation.revokedAt !== null,
    databaseRevokedSessionCount: dbRevokedCount,
    liveRevocationScannerMatchCount: scannerResult,
    authenticatedReadyAfterRevocation: true,
    connectedAfterRevocation: managerSocket.connected,
    activeStaffIdentityAfterRevocation: serverSocketAfterAuth.data.kind === 'staff' && serverSocketAfterAuth.data.userId === managerUser.id,
    protectedRoleRoomAfterRevocation: serverSocketAfterAuth.rooms.has(`restaurant:${restaurant.id}:role:MANAGER`),
    staffRevokedEventsBeforeProbeCleanup: managerRevocations.length,
    revokedSocketReceivedPrivateFinancialInvalidation: (managerDelivery as { type?: string }).type === 'bill.finalized',
    unaffectedWaiterReceivedPositiveControl: (controlDelivery as { type?: string }).type === 'bill.finalized',
    secretsRecorded: false,
  };
  const evidenceFile = process.env.PHASE3_EVIDENCE_FILE;
  if (!evidenceFile) throw new Error('PHASE3_EVIDENCE_FILE is required');
  writeFileSync(evidenceFile, `${JSON.stringify(result, null, 2)}\n`, { flag: 'wx' });

  expect(barrierState.transportConnected).toBe(true);
  expect(barrierState.authValidated).toBe(true);
  expect(barrierState.protectedRoomsBeforeRelease).toEqual([]);
  expect(sessionAfterRevocation.revokedAt).not.toBeNull();
  expect(dbRevokedCount).toBeGreaterThan(0);
  expect(scannerResult).toBe(0);
  expect(result.authenticatedReadyAfterRevocation).toBe(true);
  expect(result.connectedAfterRevocation).toBe(true);
  expect(result.activeStaffIdentityAfterRevocation).toBe(true);
  expect(result.protectedRoleRoomAfterRevocation).toBe(true);
  expect(result.staffRevokedEventsBeforeProbeCleanup).toBe(0);
  expect(result.revokedSocketReceivedPrivateFinancialInvalidation).toBe(true);
  expect(result.unaffectedWaiterReceivedPositiveControl).toBe(true);
}, 60_000);
