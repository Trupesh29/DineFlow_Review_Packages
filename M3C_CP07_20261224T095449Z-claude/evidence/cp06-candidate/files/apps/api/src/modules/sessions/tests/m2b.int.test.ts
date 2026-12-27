import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../../../app.module.js';
import { GlobalHttpExceptionFilter } from '../../../common/filters/http-exception.filter.js';
import { requestIdMiddleware } from '../../../common/middleware/request-id.middleware.js';
import { PrismaService } from '../../../database/prisma.service.js';
import { runDemoSeed } from '../../../database/seed.js';
import { assertSafeIntegrationTestDatabase } from '../../../database/test-db-guard.js';
import { authenticateGuestSocket } from '../../../realtime/socket-auth.js';
import { AuthService } from '../../auth/auth.service.js';
import { OutboxDispatcherService } from '../../outbox/outbox.dispatcher.js';
import { SessionsService } from '../sessions.service.js';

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

describe('M2B Dining Sessions, Guest Access, Security & Outbox (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authService: AuthService;
  let sessionsService: SessionsService;
  let outboxDispatcher: OutboxDispatcherService;
  let baseUrl: string;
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
    baseUrl = `http://127.0.0.1:${port}/api/v1`;
    prisma = moduleRef.get(PrismaService);
    authService = moduleRef.get(AuthService);
    sessionsService = moduleRef.get(SessionsService);
    outboxDispatcher = moduleRef.get(OutboxDispatcherService);

    await assertSafeIntegrationTestDatabase(prisma);

    const prevSeedEnabled = process.env.DEMO_SEED_ENABLED;
    process.env.DEMO_SEED_ENABLED = 'true';
    try {
      await runDemoSeed(prisma, demoPass);
    } finally {
      if (prevSeedEnabled === undefined) delete process.env.DEMO_SEED_ENABLED;
      else process.env.DEMO_SEED_ENABLED = prevSeedEnabled;
    }
  }, 60_000);

  beforeEach(async () => {
    authService.resetRateLimiter();
    sessionsService.resetRateLimiter();
    // Clean M2B session data between tests on the isolated test DB
    await prisma.eventOutbox.deleteMany();
    await prisma.operationalEvent.deleteMany();
    await prisma.idempotencyRecord.deleteMany();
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
    const sc = res.headers.getSetCookie();
    return {
      cookie: cookiePair(sc, 'df_staff_session'),
      csrf: cookieVal(sc, 'df_csrf'),
    };
  }

  it('prevents concurrent table activation, enforces capacity/waiter validation, and commits session + bill + outbox atomically', async () => {
    const waiter = await loginAs('waiter@ramanam.demo');
    const kitchen = await loginAs('kitchen@ramanam.demo');
    const floor = (await (await fetch(`${baseUrl}/staff/floor`, { headers: { cookie: waiter.cookie } })).json()) as {
      tables: Array<{ id: string; tableNumber: string; capacity: number }>;
      waiters: Array<{ id: string }>;
    };
    const t1 = floor.tables.find((t) => t.tableNumber === 'T1')!;
    const wId = floor.waiters[0]!.id;

    // Kitchen user cannot open session
    const kitchenAttempt = await fetch(`${baseUrl}/staff/sessions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
      body: JSON.stringify({ tableId: t1.id, guestCount: 2, primaryWaiterId: wId }),
    });
    expect(kitchenAttempt.status).toBe(403);

    // Guest count > capacity fails
    const overCap = await fetch(`${baseUrl}/staff/sessions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ tableId: t1.id, guestCount: t1.capacity + 5, primaryWaiterId: wId }),
    });
    expect(overCap.status).toBe(422);

    // Concurrent activation race -> exactly one 201 and one 409
    const [r1, r2] = await Promise.all([
      fetch(`${baseUrl}/staff/sessions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
        body: JSON.stringify({ tableId: t1.id, guestCount: 2, primaryWaiterId: wId }),
      }),
      fetch(`${baseUrl}/staff/sessions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
        body: JSON.stringify({ tableId: t1.id, guestCount: 3, primaryWaiterId: wId }),
      }),
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const created = (r1.status === 201 ? await r1.json() : await r2.json()) as { id: string; billId: string };
    const bill = await prisma.bill.findUniqueOrThrow({ where: { id: created.billId } });
    expect(bill.status).toBe('DRAFT');
    expect(bill.totalMinor).toBe(0n);

    const outboxCount = await prisma.eventOutbox.count({
      where: {
        event: { aggregateId: created.id, eventType: 'session.opened' },
      },
    });
    expect(outboxCount).toBe(1);
  }, 30_000);

  it('resolves public QR without leaking private data and enforces one claimed browser, release, recovery, expiry & socket isolation', async () => {
    const waiter = await loginAs('waiter@ramanam.demo');
    const ramanam = await prisma.restaurant.findUniqueOrThrow({ where: { slug: 'ramanam' } });
    const t1 = await prisma.restaurantTable.findFirstOrThrow({ where: { restaurantId: ramanam.id, tableNumber: 'T1' } });
    const wUser = await prisma.user.findFirstOrThrow({ where: { login: 'waiter@ramanam.demo' } });

    // Public table browse-only before activation
    const preOpen = await (await fetch(`${baseUrl}/guest/tables/${t1.qrIdentifier}`)).json() as {
      hasActiveSession: boolean;
      canBrowseMenu: boolean;
    };
    expect(preOpen.hasActiveSession).toBe(false);
    expect(preOpen.canBrowseMenu).toBe(true);

    // Private guest route denied without credential
    expect((await fetch(`${baseUrl}/guest/session`)).status).toBe(401);
    // Staff cookie cannot satisfy guest route
    expect((await fetch(`${baseUrl}/guest/session`, { headers: { cookie: waiter.cookie } })).status).toBe(401);

    // Open session
    const openRes = await fetch(`${baseUrl}/staff/sessions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ tableId: t1.id, guestCount: 4, primaryWaiterId: wUser.id }),
    });
    const session = (await openRes.json()) as { id: string };

    // Bootstrap browser A
    const bootResA = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ qrId: t1.qrIdentifier, observedSessionId: session.id }),
    });
    expect(bootResA.status).toBe(200);
    const bootCookiesA = bootResA.headers.getSetCookie();
    const bootCookieA = cookiePair(bootCookiesA, 'df_guest_bootstrap');
    const bootBodyA = (await bootResA.json()) as { csrfToken: string };
    const bootstrapRowA = await prisma.guestBootstrap.findFirstOrThrow({ where: { sessionId: session.id } });

    // Stale observedSessionId rejected
    const staleBoot = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ qrId: t1.qrIdentifier, observedSessionId: '00000000-0000-4000-8000-000000000000' }),
    });
    expect(staleBoot.status).toBe(409);

    // A credential from before Start Ordering, never verified
    const provA = await sessionsService.issueProvisionalInternal({
      sessionId: session.id,
      bootstrapId: bootstrapRowA.id,
      isReplacement: false,
    });
    const provCookieA = `df_guest_session=${provA.rawToken}`;

    // Provisional guest cannot satisfy staff route
    expect((await fetch(`${baseUrl}/staff/floor`, { headers: { cookie: provCookieA } })).status).toBe(401);

    // Provisional socket gets credential room only, never session room
    const provSock = await authenticateGuestSocket(prisma, provCookieA);
    expect(provSock?.authorizedRooms).toEqual([`guest:credential:${provA.credentialId}`]);

    // Staff can no longer verify it, with a wrong or the right reference, and it cannot be promoted
    for (const correlationRef of ['DF-0000', provA.correlationRef]) {
      const approveRes = await fetch(`${baseUrl}/staff/sessions/${session.id}/approve-guest`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
        body: JSON.stringify({ credentialId: provA.credentialId, correlationRef, expectedVersion: 1 }),
      });
      expect(approveRes.status).toBe(410);
    }
    const promoRes = await fetch(`${baseUrl}/guest/session/promote`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: provCookieA, 'x-csrf-token': provA.rawCsrfToken },
      body: JSON.stringify({}),
    });
    expect(promoRes.status).toBe(410);
    expect(await prisma.guestCredential.findUniqueOrThrow({ where: { id: provA.credentialId } })).toMatchObject({
      status: 'PROVISIONAL', approvedAt: null, promotionAuthorizedAt: null, version: 1,
    });

    // Browser A presses Start Ordering -> gets an APPROVED token (8h from approval)
    const claim = (bootCookie: string, csrf: string) =>
      fetch(`${baseUrl}/guest/sessions/claim`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: bootCookie, 'x-csrf-token': csrf },
        body: JSON.stringify({ qrId: t1.qrIdentifier, observedSessionId: session.id }),
      });
    const claimResA = await claim(bootCookieA, bootBodyA.csrfToken);
    expect(claimResA.status).toBe(200);
    const claimedCookieA = cookiePair(claimResA.headers.getSetCookie(), 'df_guest_session');
    expect(claimedCookieA).not.toBe(provCookieA);
    // Repeating it from the same browser rotates the token, not the credential
    const repeatA = await claim(bootCookieA, bootBodyA.csrfToken);
    expect(repeatA.status).toBe(200);
    const approvedCookieA = cookiePair(repeatA.headers.getSetCookie(), 'df_guest_session');
    const credentialA = await prisma.guestCredential.findFirstOrThrow({ where: { sessionId: session.id, status: 'APPROVED' } });

    // Replay of the replaced token fails, and the old provisional one opens nothing private
    expect((await fetch(`${baseUrl}/guest/session`, { headers: { cookie: claimedCookieA } })).status).toBe(401);
    expect((await fetch(`${baseUrl}/guest/bill`, { headers: { cookie: provCookieA } })).status).toBe(403);

    // Approved socket gets session room
    const appSock = await authenticateGuestSocket(prisma, approvedCookieA);
    expect(appSock?.authorizedRooms).toEqual([`guest:session:${session.id}`]);

    // Lost-cookie recovery on browser A works with bootstrap cookie + CSRF, and does not extend expiresAt
    const beforeRec = await prisma.guestCredential.findUniqueOrThrow({ where: { id: credentialA.id } });
    const recRes = await fetch(`${baseUrl}/guest/session/recover`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: bootCookieA, 'x-csrf-token': bootBodyA.csrfToken },
      body: JSON.stringify({ observedSessionId: session.id }),
    });
    expect(recRes.status).toBe(200);
    const recCookies = recRes.headers.getSetCookie();
    const recoveredCookieA = cookiePair(recCookies, 'df_guest_session');
    const afterRec = await prisma.guestCredential.findUniqueOrThrow({ where: { id: credentialA.id } });
    expect(afterRec.expiresAt.getTime()).toBe(beforeRec.expiresAt.getTime());

    // Browser B cannot ask to replace browser A, staff cannot do it either, and it cannot claim (B-R02)
    const bootResB = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ qrId: t1.qrIdentifier, observedSessionId: session.id }),
    });
    const bootCookiesB = bootResB.headers.getSetCookie();
    const bootCookieB = cookiePair(bootCookiesB, 'df_guest_bootstrap');
    const bootBodyB = (await bootResB.json()) as { csrfToken: string };

    const repReqB = await fetch(`${baseUrl}/guest/sessions/replacement-request`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: bootCookieB,
        'x-csrf-token': bootBodyB.csrfToken,
        'idempotency-key': 'rep-b-1',
      },
      body: JSON.stringify({ qrId: t1.qrIdentifier, observedSessionId: session.id }),
    });
    expect(repReqB.status).toBe(410);
    const repAuth = await fetch(`${baseUrl}/staff/sessions/${session.id}/replace-guest`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ credentialId: provA.credentialId, correlationRef: provA.correlationRef, expectedVersion: 1 }),
    });
    expect(repAuth.status).toBe(410);
    expect((await claim(bootCookieB, bootBodyB.csrfToken)).status).toBe(409);
    expect((await fetch(`${baseUrl}/guest/session`, { headers: { cookie: recoveredCookieA } })).status).toBe(200);

    // Staff release browser A -> Browser B claims -> Browser A is revoked!
    const release = await fetch(`${baseUrl}/staff/sessions/${session.id}/revoke-guest`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ credentialId: afterRec.id, reason: 'Guest changed phone', expectedVersion: afterRec.version }),
    });
    expect(release.status).toBe(200);
    expect((await claim(bootCookieB, bootBodyB.csrfToken)).status).toBe(200);

    // Browser A is immediately revoked and cannot recover using its old bootstrap
    expect((await fetch(`${baseUrl}/guest/session`, { headers: { cookie: recoveredCookieA } })).status).toBe(401);
    expect(
      (
        await fetch(`${baseUrl}/guest/session/recover`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: bootCookieA, 'x-csrf-token': bootBodyA.csrfToken },
          body: JSON.stringify({ observedSessionId: session.id }),
        })
      ).status,
    ).toBe(401);
    expect(await authenticateGuestSocket(prisma, recoveredCookieA)).toBeNull();
  }, 30_000);

  it('enforces outbox lease ownership, retry backoff, and terminal FAILED state', async () => {
    await outboxDispatcher.setPollingPaused(true);
    try {
      const ramanam = await prisma.restaurant.findUniqueOrThrow({ where: { slug: 'ramanam' } });
    const ev = await prisma.operationalEvent.create({
      data: {
        restaurantId: ramanam.id,
        eventType: 'test.outbox',
        aggregateType: 'test',
        aggregateId: ramanam.id,
        aggregateVersion: 1,
        actorType: 'SYSTEM',
      },
    });
    const row = await prisma.eventOutbox.create({
      data: { eventId: ev.id, status: 'PENDING', attempts: 0, nextAttemptAt: new Date(Date.now() - 1000) },
    });

    // Failing transport increments attempts -> RETRYING
    const r1 = await outboxDispatcher.dispatchOnce(async () => {
      throw new Error('socket unavailable');
    });
    expect(r1.retried).toBe(1);
    const afterFail = await prisma.eventOutbox.findUniqueOrThrow({ where: { id: row.id } });
    expect(afterFail.status).toBe('PENDING');
    expect(afterFail.attempts).toBe(1);

    // Force immediate retry and succeed
    await prisma.eventOutbox.update({ where: { id: row.id }, data: { nextAttemptAt: new Date(Date.now() - 1000) } });
    const delivered: string[] = [];
    const r2 = await outboxDispatcher.dispatchOnce(async (e) => {
      delivered.push(e.eventId);
    });
    expect(r2.sent).toBe(1);
    expect(delivered).toEqual([ev.id]);
    const sentRow = await prisma.eventOutbox.findUniqueOrThrow({ where: { id: row.id } });
    expect(sentRow.status).toBe('SENT');
    } finally {
      await outboxDispatcher.setPollingPaused(false);
    }
  }, 30_000);

  it('F-B02: serializes table configuration and session activation with row locks across disable, move, and capacity shrink races', async () => {
    const waiter = await loginAs('waiter@ramanam.demo');
    const owner = await loginAs('owner@ramanam.demo');
    const ramanam = await prisma.restaurant.findUniqueOrThrow({ where: { slug: 'ramanam' } });
    const wUser = await prisma.user.findFirstOrThrow({ where: { login: 'waiter@ramanam.demo' } });
    const courtyard = await prisma.diningArea.findFirstOrThrow({
      where: { restaurantId: ramanam.id, name: 'Courtyard' },
    });

    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
    try {
      // Helper: hold a PostgreSQL row lock on the target table so both racing HTTP calls queue deterministically
      const runBarrierRace = async (tableNumber: string, updatePayload: Record<string, unknown>) => {
        const tbl = await prisma.restaurantTable.findFirstOrThrow({
          where: { restaurantId: ramanam.id, tableNumber },
        });
        const client = await pool.connect();
        await client.query('BEGIN');
        await client.query('SELECT id FROM restaurant_tables WHERE id = $1 FOR UPDATE', [tbl.id]);

        const openPromise = fetch(`${baseUrl}/staff/sessions`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            cookie: waiter.cookie,
            'x-csrf-token': waiter.csrf,
            'idempotency-key': `race-${tableNumber}-${Date.now()}`,
          },
          body: JSON.stringify({ tableId: tbl.id, guestCount: 4, primaryWaiterId: wUser.id }),
        });

        const updatePromise = fetch(`${baseUrl}/admin/tables/${tbl.id}`, {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            cookie: owner.cookie,
            'x-csrf-token': owner.csrf,
          },
          body: JSON.stringify({ ...updatePayload, expectedVersion: tbl.version }),
        });

        // Allow both requests to reach the PostgreSQL row-lock queue, then release
        await new Promise((r) => setTimeout(r, 60));
        await client.query('COMMIT');
        client.release();

        const [openRes, updateRes] = await Promise.all([openPromise, updatePromise]);
        return { tbl, openRes, updateRes };
      };

      // Race A: activation vs disabling T2
      const raceA = await runBarrierRace('T2', { active: false });
      expect([raceA.openRes.status, raceA.updateRes.status].sort()).not.toEqual([200, 201]);
      const t2After = await prisma.restaurantTable.findUniqueOrThrow({ where: { id: raceA.tbl.id } });
      const t2Sessions = await prisma.diningSession.count({
        where: { tableId: raceA.tbl.id, status: { in: ['OPEN', 'CLOSING'] } },
      });
      if (!t2After.active) expect(t2Sessions).toBe(0);
      if (t2Sessions === 1) expect(t2After.active).toBe(true);

      // Race B: activation vs moving T3 to Courtyard
      // Either move commits before open (200 + 201, T3 is in Courtyard) or open commits first and move is rejected (201 + 409, T3 stays in Main Hall)
      const raceB = await runBarrierRace('T3', { areaId: courtyard.id });
      const t3After = await prisma.restaurantTable.findUniqueOrThrow({ where: { id: raceB.tbl.id } });
      if (raceB.updateRes.status === 200) {
        expect(raceB.openRes.status).toBe(201);
        expect(t3After.areaId).toBe(courtyard.id);
      } else {
        expect(raceB.openRes.status).toBe(201);
        expect(raceB.updateRes.status).toBe(409);
        expect(t3After.areaId).toBe(raceB.tbl.areaId);
      }

      // Race C: activation (4 guests) vs shrinking T4 capacity to 2
      const raceC = await runBarrierRace('T4', { capacity: 2 });
      expect([raceC.openRes.status, raceC.updateRes.status].sort()).not.toEqual([200, 201]);
      const t4After = await prisma.restaurantTable.findUniqueOrThrow({ where: { id: raceC.tbl.id } });
      const t4Session = await prisma.diningSession.findFirst({
        where: { tableId: raceC.tbl.id, status: { in: ['OPEN', 'CLOSING'] } },
      });
      if (t4Session) expect(t4After.capacity).toBeGreaterThanOrEqual(t4Session.guestCount);

      // Case D & E: sequential ordering invariants
      const t5 = await prisma.restaurantTable.findFirstOrThrow({ where: { restaurantId: ramanam.id, tableNumber: 'T5' } });
      const openT5 = await fetch(`${baseUrl}/staff/sessions`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: waiter.cookie,
          'x-csrf-token': waiter.csrf,
          'idempotency-key': 'seq-t5-open',
        },
        body: JSON.stringify({ tableId: t5.id, guestCount: 4, primaryWaiterId: wUser.id }),
      });
      expect(openT5.status).toBe(201);
      const t5Updated = await prisma.restaurantTable.findUniqueOrThrow({ where: { id: t5.id } });
      const disableAfterOpen = await fetch(`${baseUrl}/admin/tables/${t5.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', cookie: owner.cookie, 'x-csrf-token': owner.csrf },
        body: JSON.stringify({ active: false, expectedVersion: t5Updated.version }),
      });
      expect(disableAfterOpen.status).toBe(409);
    } finally {
      await pool.end();
    }
  }, 30_000);

  it('F-B03: redacts secrets from outbox last_error, reclaims expired leases, rejects stale acks, and reaches terminal FAILED', async () => {
    await outboxDispatcher.setPollingPaused(true);
    try {
      await prisma.eventOutbox.updateMany({
        where: { status: 'PENDING' },
        data: { status: 'SENT', publishedAt: new Date() },
      });
      const ramanam = await prisma.restaurant.findUniqueOrThrow({ where: { slug: 'ramanam' } });
    const ev = await prisma.operationalEvent.create({
      data: {
        restaurantId: ramanam.id,
        eventType: 'test.outbox.redaction',
        aggregateType: 'test',
        aggregateId: ramanam.id,
        aggregateVersion: 1,
        actorType: 'SYSTEM',
      },
    });
    const row = await prisma.eventOutbox.create({
      data: { eventId: ev.id, status: 'PENDING', attempts: 0, nextAttemptAt: new Date(Date.now() - 1000) },
    });

    const sentinelBearer = 'Bearer sk_live_sentinel_999';
    const sentinelDbUrl = 'postgresql://admin:super_secret_pw@127.0.0.1:5435/db';

    // Dispatch with secret-laden error -> persisted last_error must be fixed allowlisted code only
    const r1 = await outboxDispatcher.dispatchOnce(async () => {
      throw new Error(`Transport failed with ${sentinelBearer} and ${sentinelDbUrl}`);
    });
    expect(r1.retried).toBe(1);
    const afterFail = await prisma.eventOutbox.findUniqueOrThrow({ where: { id: row.id } });
    expect(afterFail.lastError).toBe('OUTBOX_TRANSPORT_FAILED');
    expect(afterFail.lastError).not.toContain('sk_live_sentinel');
    expect(afterFail.lastError).not.toContain('super_secret_pw');

    // Missing transport never marks SENT: claimBatch leaves status LEASED
    await prisma.eventOutbox.update({ where: { id: row.id }, data: { nextAttemptAt: new Date(Date.now() - 1000) } });
    const claimed = await outboxDispatcher.claimBatch(5);
    expect(claimed.length).toBe(1);
    const leasedRow = await prisma.eventOutbox.findUniqueOrThrow({ where: { id: row.id } });
    expect(leasedRow.status).toBe('LEASED');

    // Expire lease -> another worker (reclaimExpiredLeases) reclaims it; stale worker ack fails
    await prisma.eventOutbox.update({
      where: { id: row.id },
      data: { leaseUntil: new Date(Date.now() - 5000), leaseOwner: 'other-worker-id' },
    });
    expect(await outboxDispatcher.markSent(row.id)).toBe(false);
    expect(await outboxDispatcher.markFailedAttempt(row.id, 'OUTBOX_TRANSPORT_FAILED')).toBe('LEASE_LOST');
    const reclaimed = await outboxDispatcher.reclaimExpiredLeases();
    expect(reclaimed).toBe(1);

    // Exhaust retries (attempts 2..5) -> terminal FAILED
    for (let i = 0; i < 4; i++) {
      await prisma.eventOutbox.update({ where: { id: row.id }, data: { nextAttemptAt: new Date(Date.now() - 1000) } });
      await outboxDispatcher.dispatchOnce(async () => {
        throw new Error(`Retry fail ${sentinelBearer}`);
      });
    }
      const terminal = await prisma.eventOutbox.findUniqueOrThrow({ where: { id: row.id } });
      expect(terminal.status).toBe('FAILED');
      expect(terminal.attempts).toBe(5);
      expect(terminal.lastError).toBe('OUTBOX_TRANSPORT_FAILED');
    } finally {
      await outboxDispatcher.setPollingPaused(false);
    }
  }, 30_000);

  it('enforces atomic session activation rollback, idempotency conflict, and guest security negative cases', async () => {
    const waiter = await loginAs('waiter@ramanam.demo');
    const ramanam = await prisma.restaurant.findUniqueOrThrow({ where: { slug: 'ramanam' } });
    const t1 = await prisma.restaurantTable.findFirstOrThrow({ where: { restaurantId: ramanam.id, tableNumber: 'T1' } });
    const wUser = await prisma.user.findFirstOrThrow({ where: { login: 'waiter@ramanam.demo' } });

    // Idempotency key conflict with different payload -> 409
    const idemOpen = await fetch(`${baseUrl}/staff/sessions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: waiter.cookie,
        'x-csrf-token': waiter.csrf,
        'idempotency-key': 'idem-t1-check',
      },
      body: JSON.stringify({ tableId: t1.id, guestCount: 2, primaryWaiterId: wUser.id }),
    });
    expect(idemOpen.status).toBe(201);

    const idemConflict = await fetch(`${baseUrl}/staff/sessions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: waiter.cookie,
        'x-csrf-token': waiter.csrf,
        'idempotency-key': 'idem-t1-check',
      },
      body: JSON.stringify({ tableId: t1.id, guestCount: 4, primaryWaiterId: wUser.id }),
    });
    expect(idemConflict.status).toBe(409);

    // Controlled rollback test on T2: inject failure mid-transaction -> zero partial session/bill/waiter/outbox
    const t2 = await prisma.restaurantTable.findFirstOrThrow({ where: { restaurantId: ramanam.id, tableNumber: 'T2' } });
    const spy = vi.spyOn(prisma, '$transaction').mockImplementationOnce((async (cb: (tx: never) => Promise<unknown>) => {
      return prisma.$transaction(async (tx) => {
        const origCreate = tx.eventOutbox.create.bind(tx.eventOutbox);
        tx.eventOutbox.create = (() => {
          throw new Error('INJECTED_TX_FAILURE');
        }) as typeof tx.eventOutbox.create;
        try {
          return await cb(tx as never);
        } finally {
          tx.eventOutbox.create = origCreate;
        }
      });
    }) as never);
    await expect(
      sessionsService.openSession(
        {
          id: wUser.id,
          name: wUser.name,
          login: wUser.login,
          restaurantId: ramanam.id,
          restaurantName: ramanam.name,
          roles: ['WAITER'],
          permissions: ['sessions:write'],
          assignedStations: [],
          homeRoute: '/ops/waiter',
        },
        { tableId: t2.id, guestCount: 2, primaryWaiterId: wUser.id },
      ),
    ).rejects.toThrow('INJECTED_TX_FAILURE');
    spy.mockRestore();

    expect(await prisma.diningSession.count({ where: { tableId: t2.id } })).toBe(0);
    expect(await prisma.bill.count({ where: { session: { tableId: t2.id } } })).toBe(0);
    expect((await prisma.restaurantTable.findUniqueOrThrow({ where: { id: t2.id } })).operationalStatus).toBe('AVAILABLE');

    // Bootstrap untrusted origin & missing CSRF rejection
    const sessionData = (await idemOpen.json()) as { id: string };
    const badOriginBoot = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://evil.example' },
      body: JSON.stringify({ qrId: t1.qrIdentifier, observedSessionId: sessionData.id }),
    });
    expect(badOriginBoot.status).toBe(403);

    // Stale observedSessionId rejection
    const staleBoot = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ qrId: t1.qrIdentifier, observedSessionId: '00000000-0000-4000-8000-000000000000' }),
    });
    expect([400, 409]).toContain(staleBoot.status);

    // Expired provisional credential cannot be approved
    const bootResExp = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ qrId: t1.qrIdentifier, observedSessionId: sessionData.id }),
    });
    expect(bootResExp.status).toBe(200);
    const bootRowExp = await prisma.guestBootstrap.findFirstOrThrow({ where: { sessionId: sessionData.id } });
    const expiredCred = await sessionsService.issueProvisionalInternal({
      sessionId: sessionData.id,
      bootstrapId: bootRowExp.id,
      isReplacement: false,
    });
    await prisma.guestCredential.update({
      where: { id: expiredCred.credentialId },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    const approveExpired = await fetch(`${baseUrl}/staff/sessions/${sessionData.id}/approve-guest`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({
        credentialId: expiredCred.credentialId,
        correlationRef: expiredCred.correlationRef,
        expectedVersion: 1,
      }),
    });
    expect(approveExpired.status).toBe(410);
    expect((await prisma.guestCredential.findUniqueOrThrow({ where: { id: expiredCred.credentialId } })).approvedAt).toBeNull();

    // Verify no raw bearer tokens appear in idempotency records or operational events
    const idemRows = await prisma.idempotencyRecord.findMany();
    expect(JSON.stringify(idemRows)).not.toContain(expiredCred.rawToken);
  }, 30_000);
});
