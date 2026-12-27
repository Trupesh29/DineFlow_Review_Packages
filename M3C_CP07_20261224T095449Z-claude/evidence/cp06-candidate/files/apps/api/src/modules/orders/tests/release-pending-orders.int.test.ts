/**
 * M3B CP04: staff release of the ordering phone, and one outcome for every waiting order.
 * M3-I-ACC-07 (staff half), M3-I-ACC-08, M3-I-ACC-09, M3-S05, M3-I-SYNC-03.
 */
import 'reflect-metadata';
import { createHash, randomBytes } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import pg from 'pg';
import { io, type Socket } from 'socket.io-client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../../../app.module.js';
import { GlobalHttpExceptionFilter } from '../../../common/filters/http-exception.filter.js';
import { requestIdMiddleware } from '../../../common/middleware/request-id.middleware.js';
import { PrismaService } from '../../../database/prisma.service.js';
import { runDemoSeed } from '../../../database/seed.js';
import { assertSafeIntegrationTestDatabase } from '../../../database/test-db-guard.js';
import { historicalFirstOrder } from '../../../testing/guest-admission.js';
import { assertSeededMenu } from '../../../testing/menu-fixture.js';
import { AuthService } from '../../auth/auth.service.js';
import { OutboxDispatcherService } from '../../outbox/outbox.dispatcher.js';
import { SessionsService } from '../../sessions/sessions.service.js';

const PASS = 'DineFlowDemo!2026';
const ORIGIN = 'http://127.0.0.1:8080';
const REASON = 'Private staff note QZX-771';
const PRIVATE = ['/guest/session', '/guest/orders', '/guest/bill', '/guest/receipt', '/guest/service-requests'];
/** Written by the outbox dispatcher whenever it delivers an earlier event; proven exact in qr-management.int.test.ts. */
const DELIVERY_COLUMNS = ['status', 'attempts', 'next_attempt_at', 'lease_until', 'lease_owner', 'published_at', 'last_error', 'updated_at'];
const TABLES = [
  'restaurant_tables', 'dining_sessions', 'guest_credentials', 'guest_bootstraps', 'orders', 'order_items', 'order_item_modifiers', 'kitchen_tasks', 'service_requests',
  'bills', 'bill_items', 'bill_adjustments', 'payments', 'receipts', 'idempotency_records', 'audit_logs', 'operational_events', 'event_outbox',
];

type Json = Record<string, unknown> & { error?: { code: string }; id?: string; version?: number };
type Answer = { status: number; body: Json };
type Visit = { table: { id: string; qr: string }; id: string };
const sha = (raw: string) => createHash('sha256').update(raw).digest('hex');
const outcome = (a: Answer) => (a.body.error ? [a.status, a.body.error.code] : [a.status]);

describe('M3B CP04 release and waiting orders (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let sessions: SessionsService;
  let dispatcher: OutboxDispatcherService;
  let base: string;
  let gate: pg.Client;
  /** Never in a transaction: inside one, pg_stat_activity does not show connections opened since it was first read. */
  let watcher: pg.Client;
  let dish: { id: string; pricingVersion: number };
  const staff: Record<string, Actor> = {};
  const sockets: Socket[] = [];
  let nextTable = 0;

  /** Anyone with a cookie jar: a staff member or a phone. */
  class Actor {
    readonly jar = new Map<string, string>();
    get cookie() {
      return [...this.jar].map(([k, v]) => `${k}=${v}`).join('; ');
    }
    async send(method: string, path: string, body?: unknown, csrf?: string): Promise<Answer> {
      const res = await fetch(`${base}${path}`, {
        method,
        headers: {
          'content-type': 'application/json', origin: ORIGIN, 'idempotency-key': randomBytes(12).toString('hex'),
          ...(this.jar.size ? { cookie: this.cookie } : {}),
          'x-csrf-token': csrf ?? this.jar.get('df_csrf') ?? this.jar.get('df_guest_csrf') ?? '',
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      for (const c of res.headers.getSetCookie()) {
        const [name, value] = c.split(';')[0]!.split('=') as [string, string];
        this.jar.set(name, value);
      }
      return { status: res.status, body: (await res.json()) as Json };
    }
    bootstrap = (v: Visit) => this.send('POST', '/guest/sessions/bootstrap', { qrId: v.table.qr, observedSessionId: v.id });
    claim = (v: Visit, csrf?: string) => this.send('POST', '/guest/sessions/claim', { qrId: v.table.qr, observedSessionId: v.id }, csrf);
    order = (v: Visit) => this.send('POST', '/guest/orders', { qrId: v.table.qr, observedSessionId: v.id, items: [{ menuItemId: dish.id, quantity: 1, expectedPricingVersion: dish.pricingVersion }] });
  }

  beforeAll(async () => {
    if (!process.env.TEST_DATABASE_URL) throw new Error('TEST_DATABASE_URL must be set to a run-owned disposable database');
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(requestIdMiddleware);
    app.useGlobalFilters(new GlobalHttpExceptionFilter());
    await app.listen(0, '127.0.0.1');
    base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}/api/v1`;
    [prisma, sessions, dispatcher] = [moduleRef.get(PrismaService), moduleRef.get(SessionsService), moduleRef.get(OutboxDispatcherService)];
    await assertSafeIntegrationTestDatabase(prisma);
    const seedEnabled = process.env.DEMO_SEED_ENABLED;
    process.env.DEMO_SEED_ENABLED = 'true';
    try {
      await runDemoSeed(prisma, PASS);
    } finally {
      if (seedEnabled === undefined) delete process.env.DEMO_SEED_ENABLED;
      else process.env.DEMO_SEED_ENABLED = seedEnabled;
    }
    await assertSeededMenu(prisma);
    moduleRef.get(AuthService).resetRateLimiter();
    for (const role of ['owner', 'manager', 'waiter', 'cashier', 'kitchen']) {
      staff[role] = new Actor();
      expect((await staff[role].send('POST', '/auth/login', { login: `${role}@ramanam.demo`, password: PASS })).status).toBe(200);
    }
    dish = await prisma.menuItem.findFirstOrThrow({ where: { externalKey: 'ram-item-rasam' }, select: { id: true, pricingVersion: true } });
    [gate, watcher] = [new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }), new pg.Client({ connectionString: process.env.TEST_DATABASE_URL })];
    await gate.connect();
    await watcher.connect();
  }, 180_000);
  beforeEach(() => sessions.resetRateLimiter());
  afterEach(async () => {
    vi.useRealTimers();
    await dispatcher.setPollingPaused(false);
    sockets.splice(0).forEach((s) => s.disconnect());
    await gate.query('ROLLBACK');
  });
  afterAll(async () => {
    await gate?.end();
    await watcher?.end();
    await app?.close();
  });

  async function openVisit(): Promise<Visit> {
    const area = await prisma.diningArea.findFirstOrThrow({ where: { name: 'Main Hall' } });
    const table = await staff.owner!.send('POST', '/admin/tables', { areaId: area.id, tableNumber: `RL${++nextTable}`, capacity: 4 });
    const waiter = await prisma.user.findFirstOrThrow({ where: { login: 'waiter@ramanam.demo' } });
    const visit = await staff.waiter!.send('POST', '/staff/sessions', { tableId: table.body.id, guestCount: 2, primaryWaiterId: waiter.id });
    expect([table.status, visit.status]).toEqual([201, 201]);
    return { table: { id: table.body.id!, qr: table.body.qrIdentifier as string }, id: visit.body.id! };
  }
  async function claimed(visit: Visit) {
    const phone = new Actor();
    expect((await phone.bootstrap(visit)).status).toBe(200);
    expect((await phone.claim(visit)).status).toBe(200);
    return phone;
  }
  /** An open visit, its ordering phone, and one order of that phone still waiting for staff. */
  async function waitingOrder() {
    const visit = await openVisit();
    const phone = await claimed(visit);
    const sent = await phone.order(visit);
    expect([sent.status, sent.body.decisionStatus]).toEqual([201, 'PENDING']);
    return { visit, phone, order: { id: sent.body.id!, version: sent.body.version!, deadline: new Date(sent.body.expiresAt as string).getTime() } };
  }
  type Waiting = Awaited<ReturnType<typeof waitingOrder>>;
  const credential = (visit: Visit) => prisma.guestCredential.findFirstOrThrow({ where: { sessionId: visit.id }, orderBy: { createdAt: 'desc' } });
  const release = async (visit: Visit, who = staff.waiter!, held?: { id: string; version: number }) => {
    const c = held ?? (await credential(visit));
    return who.send('POST', `/staff/sessions/${visit.id}/revoke-guest`, { credentialId: c.id, reason: REASON, expectedVersion: c.version });
  };
  /** The phone's eight hours are over; `noticed` when a request has already recorded that. */
  async function expirePhone(visit: Visit, phone: Actor, noticed: boolean) {
    await prisma.guestCredential.updateMany({ where: { sessionId: visit.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    if (noticed) expect((await phone.send('GET', '/guest/session')).status).toBe(401);
  }
  const accept = (o: Waiting['order'], extra = {}) => staff.waiter!.send('POST', `/staff/orders/${o.id}/accept`, { expectedVersion: o.version, ...extra });
  const reject = (o: Waiting['order']) => staff.waiter!.send('POST', `/staff/orders/${o.id}/reject`, { expectedVersion: o.version, reason: 'Sold out' });
  const withdraw = (phone: Actor, o: Waiting['order']) => phone.send('POST', `/guest/orders/${o.id}/withdraw`, { expectedVersion: o.version });
  const floor = async (visit: Visit) => {
    const tables = (await staff.waiter!.send('GET', '/staff/floor')).body.tables as Array<{ id: string; activeSession: { guestAccessStatus: string } }>;
    return tables.find((t) => t.id === visit.table.id)!.activeSession.guestAccessStatus;
  };

  /** What exists because of one order. */
  async function traces(orderId: string) {
    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    return {
      status: order.decisionStatus,
      tasks: await prisma.kitchenTask.count({ where: { orderItem: { orderId } } }),
      charges: await prisma.billItem.count({ where: { orderItem: { orderId } } }),
      bill: (await prisma.bill.findFirstOrThrow({ where: { sessionId: order.sessionId } })).totalMinor,
      audit: (await prisma.auditLog.findMany({ where: { targetId: orderId, action: { startsWith: 'staff.' } } })).map((a) => a.action),
      events: (await prisma.operationalEvent.findMany({ where: { aggregateId: orderId, eventType: { not: 'order.submitted' } }, include: { outbox: true } })).map((e) => (e.outbox ? e.eventType : `${e.eventType} without delivery`)),
    };
  }
  const ACCEPTED = { status: 'ACCEPTED', tasks: 1, charges: 1, bill: 16800n, audit: ['staff.order.accepted'], events: ['order.accepted'] };
  const EXPIRED = { status: 'EXPIRED', tasks: 0, charges: 0, bill: 0n, audit: [], events: ['order.expired'] };
  const UNTOUCHED = { status: 'PENDING', tasks: 0, charges: 0, bill: 0n, audit: [], events: [] };

  async function everything(tables = TABLES) {
    const { rows } = await watcher.query<{ t: string; h: string }>(
      tables
        .map((t) => {
          const row = t === 'event_outbox' ? `(to_jsonb(x) - '{${DELIVERY_COLUMNS.join()}}'::text[])` : 'x';
          return `SELECT '${t}' AS t, count(*) || ':' || md5(coalesce(string_agg(${row}::text, '|' ORDER BY ${row}::text), '')) AS h FROM ${t} x`;
        })
        .join(' UNION ALL '),
    );
    return Object.fromEntries(rows.map((r) => [r.t, r.h]));
  }
  const changed = (a: Record<string, string>, b: Record<string, string>) => Object.keys(b).filter((k) => a[k] !== b[k]).sort();
  async function refused(attempt: () => Promise<Answer>, status: number, code: string) {
    const before = await everything();
    expect(outcome(await attempt())).toEqual([status, code]);
    expect(changed(before, await everything()), 'a refusal writes nothing').toEqual([]);
  }

  const waiting = async () =>
    Number((await watcher.query(`SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`)).rows[0].count);
  const untilWaiting = (n: number) => expect.poll(waiting, { timeout: 4_000, interval: 10 }).toBe(n);
  /** Takes a lock, starts the request, and once that request is really waiting runs `meanwhile`; then lets go. */
  async function whileWaiting(lock: string, request: () => Promise<Answer>, meanwhile: () => Promise<unknown> | void) {
    await gate.query('BEGIN');
    await gate.query(lock);
    const answer = request();
    await untilWaiting(1);
    await meanwhile();
    await gate.query('COMMIT');
    return answer;
  }
  /** The server's clock stands still at exactly this moment. The API runs in this process. */
  const clockAt = (ms: number) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(ms);
  };
  const LOCK = {
    visit: (w: Waiting) => `SELECT 1 FROM dining_sessions WHERE id = '${w.visit.id}' FOR UPDATE`,
    order: (w: Waiting) => `SELECT 1 FROM orders WHERE id = '${w.order.id}' FOR UPDATE`,
    menu: () => `SELECT 1 FROM menu_items WHERE id = '${dish.id}' FOR UPDATE`,
    bill: (w: Waiting) => `SELECT 1 FROM bills WHERE session_id = '${w.visit.id}' FOR UPDATE`,
  };
  async function inOrder(visit: Visit, ...requests: Array<() => Promise<Answer>>) {
    await gate.query('BEGIN');
    await gate.query('SELECT 1 FROM dining_sessions WHERE id = $1 FOR UPDATE', [visit.id]);
    const answers: Array<Promise<Answer>> = [];
    for (const request of requests) {
      answers.push(request());
      await untilWaiting(answers.length);
    }
    await gate.query('COMMIT');
    return Promise.all(answers);
  }
  function connect(phone: Actor) {
    const frames: unknown[] = [];
    const socket = io(new URL(base).origin, { path: '/socket.io', transports: ['websocket'], reconnection: false, forceNew: true, extraHeaders: { cookie: phone.cookie, origin: ORIGIN } });
    sockets.push(socket);
    socket.onAny((name, payload) => frames.push([name, payload]));
    const closed = new Promise<void>((done) => socket.once('disconnect', () => done()));
    const ready = new Promise<boolean>((done) => {
      socket.once('df:ready', () => done(true));
      socket.once('disconnect', () => done(false));
      socket.once('connect_error', () => done(false));
    });
    return { frames, closed, ready };
  }

  describe('release', () => {
    it('M3-I-ACC-08: ends every private access at once and records who did it and why', async () => {
      const { visit, phone } = await waitingOrder();
      const line = connect(phone);
      expect(await line.ready).toBe(true);
      const before = await credential(visit);
      expect((await release(visit)).status).toBe(200);
      await line.closed;
      for (const path of PRIVATE) expect(outcome(await phone.send('GET', path)), path).toEqual([401, 'SESSION_EXPIRED']);
      expect((await phone.order(visit)).status).toBe(401);
      expect(await connect(phone).ready).toBe(false);
      expect((await prisma.guestBootstrap.findUniqueOrThrow({ where: { id: before.bootstrapId! } })).revokedAt).not.toBeNull();
      const waiter = await prisma.user.findFirstOrThrow({ where: { login: 'waiter@ramanam.demo' } });
      expect(await credential(visit)).toMatchObject({ id: before.id, status: 'REVOKED', revokedByUserId: waiter.id, revokeReason: REASON });
      const audit = await prisma.auditLog.findMany({ where: { targetId: before.id, action: 'staff.guest.revoked' } });
      expect(audit.map((a) => [a.actorType, a.actorId, a.details])).toEqual([['STAFF', waiter.id, { sessionId: visit.id, reason: REASON }]]);
      expect(await prisma.operationalEvent.count({ where: { aggregateId: before.id, eventType: 'guest.revoked' } })).toBe(1);
    });

    it('is for waiter, manager and owner only, and needs a reason', async () => {
      const visit = await openVisit();
      const phone = await claimed(visit);
      for (const who of [staff.cashier!, staff.kitchen!]) await refused(() => release(visit, who), 403, 'FORBIDDEN');
      for (const who of [new Actor(), phone]) await refused(() => release(visit, who), 401, 'UNAUTHENTICATED');
      const held = await credential(visit);
      for (const reason of [undefined, '', ' ', 'x']) {
        await refused(() => staff.waiter!.send('POST', `/staff/sessions/${visit.id}/revoke-guest`, { credentialId: held.id, expectedVersion: held.version, reason }), 400, 'VALIDATION_ERROR');
      }
    });

    it.each(['waiter', 'manager', 'owner'])('is open to the %s', async (role) => {
      const visit = await openVisit();
      await claimed(visit);
      expect((await release(visit, staff[role])).status).toBe(200);
    });

    it('repeated or late, never reaches the phone that came after', async () => {
      const { visit } = await waitingOrder();
      const old = await credential(visit);
      expect((await release(visit)).status).toBe(200);
      const next = await claimed(visit);
      await refused(() => release(visit, staff.waiter, old), 409, 'STALE_VERSION');
      const now = await prisma.guestCredential.findUniqueOrThrow({ where: { id: old.id } });
      const before = await everything();
      expect((await release(visit, staff.waiter, now)).status).toBe(200); // already released: nothing left to do
      expect(changed(before, await everything())).toEqual([]);
      expect((await next.send('GET', '/guest/session')).body.status).toBe('APPROVED');
    });

    it('refuses a credential of another visit', async () => {
      const [a, b] = [await waitingOrder(), await waitingOrder()];
      const foreign = await credential(b.visit);
      await refused(() => release(a.visit, staff.waiter, foreign), 404, 'CREDENTIAL_NOT_FOUND');
    });

    it.each([false, true])('M3-I-ACC-07: the floor shows an expired phone, which blocks the table until released (noticed: %s)', async (noticed) => {
      const visit = await openVisit();
      expect(await floor(visit)).toBe('NONE');
      const phone = await claimed(visit);
      expect(await floor(visit)).toBe('APPROVED');
      await expirePhone(visit, phone, noticed);
      expect(await floor(visit)).toBe('EXPIRED');
      const other = new Actor();
      await other.bootstrap(visit);
      await refused(() => other.claim(visit), 409, 'TABLE_ALREADY_CLAIMED');
      expect((await release(visit)).status).toBe(200);
      expect(await floor(visit)).toBe('NONE');
      expect((await other.claim(visit)).status).toBe(200);
      expect(await floor(visit)).toBe('APPROVED');
    });

    it('D-A: works during checkout, leaves the money alone, and nobody can sign in again for that visit', async () => {
      const { visit, phone, order } = await waitingOrder();
      expect((await accept(order)).status).toBe(200);
      const { version } = await prisma.diningSession.findUniqueOrThrow({ where: { id: visit.id } });
      expect((await staff.cashier!.send('POST', `/billing/sessions/${visit.id}/begin-checkout`, { expectedVersion: version })).status).toBeLessThan(300);
      const other = new Actor();
      const before = await everything();
      expect((await release(visit)).status).toBe(200);
      expect(changed(before, await everything())).toEqual(['audit_logs', 'event_outbox', 'guest_bootstraps', 'guest_credentials', 'operational_events']);
      expect(await prisma.diningSession.findUniqueOrThrow({ where: { id: visit.id } })).toMatchObject({ status: 'CLOSING' });
      expect((await phone.send('GET', '/guest/bill')).status).toBe(401);
      expect(outcome(await other.bootstrap(visit))).toEqual([409, 'SESSION_NOT_OPEN']);
    });

    it('D-F: the reason stays with staff, on the socket and through delivered events', async () => {
      const { visit, phone } = await waitingOrder();
      await dispatcher.setPollingPaused(true);
      const old = connect(phone);
      expect(await old.ready).toBe(true);
      expect((await release(visit)).status).toBe(200);
      await old.closed;
      expect(old.frames).toContainEqual(['guest.revoked', { reason: 'released' }]);
      // The next phone is in the visit's room before the recorded events are delivered.
      const next = await claimed(visit);
      const line = connect(next);
      expect(await line.ready).toBe(true);
      expect((await next.order(visit)).status).toBe(201);
      await dispatcher.dispatchPending(500, { allowWhilePaused: true });
      await expect.poll(() => JSON.stringify(line.frames), { timeout: 3_000 }).toContain('order.submitted');
      expect(line.frames.filter((f) => JSON.stringify(f).includes('guest.revoked'))).toEqual([]);
      expect(JSON.stringify([old.frames, line.frames])).not.toContain('QZX-771');
      for (const path of [...PRIVATE.slice(0, 3), `/guest/tables/${visit.table.qr}`]) expect(JSON.stringify((await next.send('GET', path)).body), path).not.toContain('QZX-771');
    });
  });

  describe('M3-I-ACC-09 (F-NEW-03): a waiting order outlives its phone', () => {
    it('release changes access and nothing else', async () => {
      const { visit, phone, order } = await waitingOrder();
      expect((await accept(order)).status).toBe(200);
      expect((await phone.send('POST', '/guest/service-requests', { requestType: 'WATER' })).status).toBe(201);
      expect((await phone.order(visit)).status).toBe(201);
      const before = await everything();
      expect((await release(visit)).status).toBe(200);
      expect(changed(before, await everything())).toEqual(['audit_logs', 'event_outbox', 'guest_bootstraps', 'guest_credentials', 'operational_events']);
    });

    describe.each(['released', 'expired', 'expired, already noticed'])('phone %s', (how) => {
      const end = (w: Waiting) => (how === 'released' ? release(w.visit) : expirePhone(w.visit, w.phone, how !== 'expired'));

      it('staff accept it, once', async () => {
        const w = await waitingOrder();
        await end(w);
        const before = await credential(w.visit);
        expect(outcome(await accept(w.order))).toEqual([200]);
        expect(await traces(w.order.id)).toEqual(ACCEPTED);
        await refused(() => accept(w.order), 409, 'ORDER_ALREADY_DECIDED');
        expect(await credential(w.visit), 'access is not restored').toEqual(before);
        expect((await w.phone.send('GET', '/guest/orders')).status).toBe(401);
      });

      it('staff reject it', async () => {
        const w = await waitingOrder();
        await end(w);
        expect(outcome(await reject(w.order))).toEqual([200]);
        expect(await traces(w.order.id)).toEqual({ ...UNTOUCHED, status: 'REJECTED', audit: ['staff.order.rejected'], events: ['order.rejected'] });
      });

      it('its own fifteen minutes still count', async () => {
        const w = await waitingOrder();
        await end(w);
        clockAt(w.order.deadline);
        await refused(() => accept(w.order), 409, 'ORDER_EXPIRED');
      });
    });

    it.each(['released', 'expired'])('an order of a phone nobody ever approved gains nothing when that phone is %s', async (how) => {
      const visit = await openVisit();
      const phone = new Actor();
      await phone.bootstrap(visit);
      const first = await historicalFirstOrder(prisma, sessions, {
        bootstrapCookie: `df_guest_bootstrap=${phone.jar.get('df_guest_bootstrap')}`,
        dishes: [{ menuItemId: dish.id, quantity: 1 }],
      });
      const order = { id: first.orderId, version: first.version, deadline: 0 };
      const cred = await credential(visit);
      expect(cred).toMatchObject({ status: 'PROVISIONAL', approvedAt: null });
      const verify = { verifyGuestCredentialId: cred.id, correlationRef: cred.correlationRef };
      await refused(() => accept(order), 409, 'GUEST_CREDENTIAL_INVALID');
      await refused(() => accept(order, verify), 409, 'GUEST_CREDENTIAL_INVALID');
      if (how === 'released') await release(visit);
      else await expirePhone(visit, phone, false);
      await refused(() => accept(order), 409, 'GUEST_CREDENTIAL_INVALID');
      await refused(() => accept(order, verify), 409, 'GUEST_CREDENTIAL_INVALID');
    });
  });

  describe('M3-S05: release against submission', () => {
    it('submission first: the order stays and can be decided', async () => {
      const visit = await openVisit();
      const phone = await claimed(visit);
      const held = await credential(visit);
      const [sent, released] = await inOrder(visit, () => phone.order(visit), () => release(visit, staff.waiter, held));
      expect([sent!.status, released!.status]).toEqual([201, 200]);
      expect(outcome(await accept({ id: sent!.body.id!, version: 1, deadline: 0 }))).toEqual([200]);
      expect(await traces(sent!.body.id!)).toEqual(ACCEPTED);
    });

    it('release first: no order, no access', async () => {
      const visit = await openVisit();
      const phone = await claimed(visit);
      const held = await credential(visit);
      const [released, sent] = await inOrder(visit, () => release(visit, staff.waiter, held), () => phone.order(visit));
      expect([released!.status, ...outcome(sent!)]).toEqual([200, 401, 'SESSION_EXPIRED']);
      expect(await prisma.order.count({ where: { sessionId: visit.id } })).toBe(0);
    });
  });

  describe('M3-I-SYNC-03 (F-NEW-07): one outcome for a waiting order', () => {
    it('expiry during acceptance: the order is never accepted', async () => {
      const w = await waitingOrder();
      let read!: Promise<Answer>;
      const answer = await whileWaiting(LOCK.menu(), () => accept(w.order), async () => {
        clockAt(w.order.deadline + 1);
        let done = false;
        read = w.phone.send('GET', '/guest/orders').finally(() => (done = true));
        // The reader either expires the order now or queues behind the acceptance.
        await expect.poll(async () => done || (await waiting()) === 2, { timeout: 4_000, interval: 10 }).toBe(true);
      });
      expect(answer.status).toBe(409);
      expect((await read).status).toBe(200);
      expect(await traces(w.order.id)).toEqual(EXPIRED);
    });

    it('acceptance decided in time: a sweep that saw it waiting announces nothing', async () => {
      const w = await waitingOrder();
      let read!: Promise<Answer>;
      // The acceptance has written its decision and is stopped at its kitchen task.
      const answer = await whileWaiting('LOCK TABLE kitchen_tasks IN SHARE MODE', () => accept(w.order), async () => {
        clockAt(w.order.deadline + 1);
        read = w.phone.send('GET', '/guest/orders');
        await untilWaiting(2);
      });
      expect(outcome(answer)).toEqual([200]);
      expect((await read).status).toBe(200);
      expect(await traces(w.order.id)).toEqual(ACCEPTED);
    });

    it('two sweeps at once announce one expiry once', async () => {
      const w = await waitingOrder();
      await gate.query('BEGIN');
      await gate.query(LOCK.order(w));
      clockAt(w.order.deadline);
      const reads = [w.phone.send('GET', '/guest/orders'), staff.waiter!.send('GET', '/staff/orders')];
      await untilWaiting(2);
      await gate.query('COMMIT');
      expect((await Promise.all(reads)).map((r) => r.status)).toEqual([200, 200]);
      expect(await traces(w.order.id)).toEqual(EXPIRED);
    });

    describe.each(['visit', 'order', 'menu', 'bill'] as const)('the deadline while acceptance waits for the %s', (lock) => {
      it('exactly at the deadline is too late, and nothing is written', async () => {
        const w = await waitingOrder();
        const before = await everything();
        const answer = await whileWaiting(LOCK[lock](w), () => accept(w.order), () => clockAt(w.order.deadline));
        expect(outcome(answer)).toEqual([409, 'ORDER_EXPIRED']);
        expect(changed(before, await everything())).toEqual([]);
      });

      it('one millisecond before is in time', async () => {
        const w = await waitingOrder();
        const answer = await whileWaiting(LOCK[lock](w), () => accept(w.order), () => clockAt(w.order.deadline - 1));
        expect(outcome(answer)).toEqual([200]);
        expect(await traces(w.order.id)).toEqual(ACCEPTED);
      });
    });

    describe.each(['accept', 'reject', 'withdraw'] as const)('%s', (action) => {
      const act = (w: Waiting) => (action === 'accept' ? accept(w.order) : action === 'reject' ? reject(w.order) : withdraw(w.phone, w.order));

      it('does not overwrite an expiry that came first', async () => {
        const w = await waitingOrder();
        await gate.query('BEGIN');
        await gate.query(LOCK.order(w));
        const answer = act(w);
        await untilWaiting(1);
        await gate.query(`UPDATE orders SET decision_status = 'EXPIRED', version = version + 1 WHERE id = '${w.order.id}'`);
        await gate.query('COMMIT');
        const before = await everything(TABLES.filter((t) => t !== 'orders'));
        expect(outcome(await answer)).toEqual([409, 'ORDER_ALREADY_DECIDED']);
        expect(changed(before, await everything(TABLES.filter((t) => t !== 'orders')))).toEqual([]);
        expect(await traces(w.order.id)).toEqual({ ...UNTOUCHED, status: 'EXPIRED' });
      });

      it('is refused from the deadline on, also after waiting, and writes nothing', async () => {
        const w = await waitingOrder();
        const before = await everything();
        const answer = await whileWaiting(LOCK.visit(w), () => act(w), () => clockAt(w.order.deadline));
        expect(outcome(answer)).toEqual([409, 'ORDER_EXPIRED']);
        expect(changed(before, await everything())).toEqual([]);
        clockAt(w.order.deadline - 1);
        expect(outcome(await act(w))).toEqual([200]);
      });

      it('is refused with an outdated version', async () => {
        const w = await waitingOrder();
        w.order.version += 1;
        await refused(() => act(w), 409, 'STALE_VERSION');
      });
    });

    it('of all three at once exactly one succeeds', async () => {
      const w = await waitingOrder();
      const answers = await inOrder(w.visit, () => withdraw(w.phone, w.order), () => accept(w.order), () => reject(w.order));
      expect(answers.map(outcome)).toEqual([[200], [409, 'ORDER_ALREADY_DECIDED'], [409, 'ORDER_ALREADY_DECIDED']]);
      expect(await traces(w.order.id)).toEqual({ ...UNTOUCHED, status: 'WITHDRAWN', events: ['order.withdrawn'] });
    });
  });

  describe('D-H: withdrawal belongs to the visit', () => {
    it('the next phone may withdraw a waiting order of the one before; the old phone and other visits may not', async () => {
      const [w, elsewhere] = await Promise.all([waitingOrder(), waitingOrder()]);
      await release(w.visit);
      await refused(() => withdraw(w.phone, w.order), 401, 'SESSION_EXPIRED');
      await refused(() => withdraw(elsewhere.phone, w.order), 404, 'ORDER_NOT_FOUND');
      const next = await claimed(w.visit);
      expect(((await next.send('GET', '/guest/orders')).body.orders as Array<{ id: string }>).map((o) => o.id)).toEqual([w.order.id]);
      expect(outcome(await withdraw(next, w.order))).toEqual([200]);
      expect(await traces(w.order.id)).toEqual({ ...UNTOUCHED, status: 'WITHDRAWN', events: ['order.withdrawn'] });
    });

    it('but not one that staff accepted', async () => {
      const w = await waitingOrder();
      await accept(w.order);
      await release(w.visit);
      const next = await claimed(w.visit);
      await refused(() => withdraw(next, w.order), 409, 'ORDER_ALREADY_DECIDED');
    });
  });

  describe('D-G (CP03-F-02): who may skip the table limit', () => {
    const tenOthers = async (visit: Visit) => {
      const strangers = await Promise.all(Array.from({ length: 10 }, async () => {
        const s = new Actor();
        await s.bootstrap(visit);
        return s;
      }));
      return Promise.all(strangers.map((s) => s.claim(visit)));
    };

    it.each(['released', 'expired'])('not a phone that was %s, even while it still shows its old cookie', async (how) => {
      const visit = await openVisit();
      const phone = await claimed(visit);
      if (how === 'released') {
        await release(visit);
        await claimed(visit);
      } else await expirePhone(visit, phone, true);
      const csrf = (await phone.bootstrap(visit)).body.csrfToken as string;
      sessions.resetRateLimiter();
      const answers = await Promise.all(Array.from({ length: 11 }, () => phone.claim(visit, csrf)));
      expect(answers.map((a) => a.body.error?.code).sort()).toEqual(['RATE_LIMITED', ...Array(10).fill('TABLE_ALREADY_CLAIMED')]);
    });

    it('the phone that holds the table still recovers when others have used the limit up', async () => {
      const visit = await openVisit();
      const phone = new Actor();
      const csrf = (await phone.bootstrap(visit)).body.csrfToken as string;
      expect((await phone.claim(visit)).status).toBe(200);
      await tenOthers(visit);
      phone.jar.delete('df_guest_session'); // the answer was lost
      expect((await phone.claim(visit, csrf)).status).toBe(200);
      expect(sha(phone.jar.get('df_guest_session')!)).toBe((await credential(visit)).tokenHash);
    });

    it('and the address limit applies to the holder as well', async () => {
      const visit = await openVisit();
      const phone = new Actor();
      const csrf = (await phone.bootstrap(visit)).body.csrfToken as string;
      expect((await phone.claim(visit, csrf)).status).toBe(200);
      const nobody = new Actor();
      const others = await Promise.all(Array.from({ length: 39 }, () => nobody.claim(visit)));
      expect(new Set(others.map((a) => a.status))).toEqual(new Set([401]));
      expect(outcome(await phone.claim(visit, csrf))).toEqual([429, 'RATE_LIMITED']);
    });
  });

  it('notices the changes these checks rely on noticing', async () => {
    const w = await waitingOrder();
    const before = await everything();
    const cases: Array<[string, string[]]> = [
      [`UPDATE orders SET decision_status = 'EXPIRED' WHERE id = '${w.order.id}'`, ['orders']],
      [`UPDATE bills SET total_minor = 1 WHERE session_id = '${w.visit.id}'`, ['bills']],
      [`UPDATE guest_credentials SET revoked_at = now() WHERE session_id = '${w.visit.id}'`, ['guest_credentials']],
      [`INSERT INTO operational_events SELECT (jsonb_populate_record(NULL::operational_events, to_jsonb(e) || '{"id":"extra"}')).* FROM operational_events e WHERE aggregate_id = '${w.order.id}' LIMIT 1`, ['operational_events']],
      [`DELETE FROM event_outbox WHERE event_id = (SELECT id FROM operational_events WHERE aggregate_id = '${w.order.id}' LIMIT 1)`, ['event_outbox']],
      [`UPDATE audit_logs SET details = '{}' WHERE target_id = '${w.visit.id}'`, ['audit_logs']],
    ];
    for (const [statement, seen] of cases) {
      await watcher.query('BEGIN');
      expect((await watcher.query(statement)).rowCount, statement).toBeGreaterThan(0);
      expect(changed(before, await everything()), statement).toEqual(seen);
      await watcher.query('ROLLBACK');
    }
  });
});
