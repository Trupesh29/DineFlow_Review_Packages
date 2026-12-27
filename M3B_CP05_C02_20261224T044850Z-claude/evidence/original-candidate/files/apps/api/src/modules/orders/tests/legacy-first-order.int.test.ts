/**
 * M3B CP05: the first-order route is retired (M3-I-ACC-06 as superseded by decision D5-1), and orders it left behind can
 * always be dealt with by staff (CP03-F-01).
 */
import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import pg from 'pg';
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
import { SessionsService } from '../../sessions/sessions.service.js';

const PASS = 'DineFlowDemo!2026';
const ORIGIN = 'http://127.0.0.1:8080';
/** Written by the outbox dispatcher whenever it delivers an earlier event; proven exact in qr-management.int.test.ts. */
const DELIVERY_COLUMNS = ['status', 'attempts', 'next_attempt_at', 'lease_until', 'lease_owner', 'published_at', 'last_error', 'updated_at'];
const TABLES = [
  'restaurant_tables', 'dining_sessions', 'guest_credentials', 'guest_bootstraps', 'orders', 'order_items', 'order_item_modifiers', 'kitchen_tasks', 'service_requests',
  'bills', 'bill_items', 'bill_adjustments', 'payments', 'receipts', 'idempotency_records', 'audit_logs', 'operational_events', 'event_outbox',
];

type Json = Record<string, unknown> & { error?: { code: string; message: string }; id?: string; version?: number };
type Answer = { status: number; body: Json; cookies: string[] };
type Visit = { table: { id: string; qr: string }; id: string };
type Old = Awaited<ReturnType<typeof historicalFirstOrder>>;
const outcome = (a: Answer) => (a.body.error ? [a.status, a.body.error.code] : [a.status]);

describe('M3B CP05 retired first-order route and the orders it left (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let sessions: SessionsService;
  let base: string;
  let gate: pg.Client;
  /** Never in a transaction: inside one, pg_stat_activity does not show connections opened since it was first read. */
  let watcher: pg.Client;
  let dish: { id: string; pricingVersion: number };
  const staff: Record<string, Actor> = {};
  let nextTable = 0;

  /** Anyone with a cookie jar: a staff member or a phone. */
  class Actor {
    readonly jar = new Map<string, string>();
    get cookie() {
      return [...this.jar].map(([k, v]) => `${k}=${v}`).join('; ');
    }
    async raw(method: string, path: string, body: string | undefined, headers: Record<string, string> = {}): Promise<Answer> {
      const res = await fetch(`${base}${path}`, {
        method,
        headers: {
          'content-type': 'application/json', origin: ORIGIN, 'idempotency-key': randomBytes(12).toString('hex'),
          ...(this.jar.size ? { cookie: this.cookie } : {}),
          'x-csrf-token': this.jar.get('df_csrf') ?? this.jar.get('df_guest_csrf') ?? '',
          ...headers,
        },
        ...(body === undefined ? {} : { body }),
      });
      const cookies = res.headers.getSetCookie();
      for (const c of cookies) {
        const [name, value] = c.split(';')[0]!.split('=') as [string, string];
        this.jar.set(name, value);
      }
      return { status: res.status, body: (await res.json()) as Json, cookies };
    }
    send = (method: string, path: string, body?: unknown, headers?: Record<string, string>) =>
      this.raw(method, path, body === undefined ? undefined : JSON.stringify(body), headers);
    bootstrap = (v: Visit) => this.send('POST', '/guest/sessions/bootstrap', { qrId: v.table.qr, observedSessionId: v.id });
    claim = (v: Visit) => this.send('POST', '/guest/sessions/claim', { qrId: v.table.qr, observedSessionId: v.id });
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
    [prisma, sessions] = [moduleRef.get(PrismaService), moduleRef.get(SessionsService)];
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
    await gate.query('ROLLBACK');
  });
  afterAll(async () => {
    await gate?.end();
    await watcher?.end();
    await app?.close();
  });

  async function openVisit(): Promise<Visit> {
    const area = await prisma.diningArea.findFirstOrThrow({ where: { name: 'Main Hall' } });
    const table = await staff.owner!.send('POST', '/admin/tables', { areaId: area.id, tableNumber: `LF${++nextTable}`, capacity: 4 });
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
  const items = () => [{ menuItemId: dish.id, quantity: 1, expectedPricingVersion: dish.pricingVersion }];
  const firstOrder = (phone: Actor, visit: Visit, headers?: Record<string, string>) =>
    phone.send('POST', '/guest/orders/initial', { qrId: visit.table.qr, observedSessionId: visit.id, items: items() }, headers);

  async function everything() {
    const { rows } = await watcher.query<{ t: string; h: string }>(
      TABLES.map((t) => {
        const row = t === 'event_outbox' ? `(to_jsonb(x) - '{${DELIVERY_COLUMNS.join()}}'::text[])` : 'x';
        return `SELECT '${t}' AS t, count(*) || ':' || md5(coalesce(string_agg(${row}::text, '|' ORDER BY ${row}::text), '')) AS h FROM ${t} x`;
      }).join(' UNION ALL '),
    );
    return Object.fromEntries(rows.map((r) => [r.t, r.h]));
  }
  const changed = (a: Record<string, string>, b: Record<string, string>) => Object.keys(b).filter((k) => a[k] !== b[k]).sort();
  async function refused(attempt: () => Promise<Answer>, status: number, code: string) {
    const before = await everything();
    const answer = await attempt();
    expect(outcome(answer)).toEqual([status, code]);
    expect(answer.cookies, 'a refusal sets no cookie').toEqual([]);
    expect(changed(before, await everything()), 'a refusal writes nothing').toEqual([]);
    return answer;
  }

  /** What exists because of one order. */
  async function traces(orderId: string) {
    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    return {
      status: order.decisionStatus,
      tasks: await prisma.kitchenTask.count({ where: { orderItem: { orderId } } }),
      charges: await prisma.billItem.count({ where: { orderItem: { orderId } } }),
      bill: (await prisma.bill.findFirstOrThrow({ where: { sessionId: order.sessionId } })).totalMinor,
      events: (await prisma.operationalEvent.findMany({ where: { aggregateId: orderId, eventType: { not: 'order.submitted' } } })).map((e) => e.eventType),
    };
  }
  const NOTHING = { tasks: 0, charges: 0, bill: 0n };
  /** An open visit with an order an unverified phone sent before the route was retired. */
  async function leftBehind(options: { key?: string; submittedAt?: Date } = {}) {
    const visit = await openVisit();
    const phone = new Actor();
    expect((await phone.bootstrap(visit)).status).toBe(200);
    const bootCsrf = phone.jar.get('df_guest_csrf')!;
    const order = await historicalFirstOrder(prisma, sessions, {
      bootstrapCookie: `df_guest_bootstrap=${phone.jar.get('df_guest_bootstrap')}`,
      dishes: [{ menuItemId: dish.id, quantity: 1 }],
      ...(options.key ? { idempotencyKey: options.key } : {}),
      ...(options.submittedAt ? { submittedAt: options.submittedAt } : {}),
    });
    return { visit, phone, order, bootCsrf };
  }
  const accept = (o: Old, who = staff.waiter!, verify = true) =>
    who.send('POST', `/staff/orders/${o.orderId}/accept`, {
      expectedVersion: 1, ...(verify ? { verifyGuestCredentialId: o.credentialId, correlationRef: o.correlationRef } : {}),
    });
  const reject = (o: Old, who = staff.waiter!) =>
    who.send('POST', `/staff/orders/${o.orderId}/reject`, { expectedVersion: 1, reason: 'Phone was never verified' });
  const pos = (visit: Visit, who = staff.waiter!) => who.send('POST', `/staff/sessions/${visit.id}/pos-orders`, { items: items() });
  const close = async (visit: Visit, who = staff.waiter!, extra = {}) =>
    who.send('POST', `/staff/sessions/${visit.id}/close`, {
      departureConfirmed: true, expectedVersion: (await prisma.diningSession.findUniqueOrThrow({ where: { id: visit.id } })).version, ...extra,
    });

  describe('the retired route', () => {
    const RETIRED = [410, 'CLAIM_REQUIRED'] as const;

    it('answers 410 for every kind of visit, says what to do, and writes nothing', async () => {
      const unclaimed = await openVisit();
      const phone = new Actor();
      await phone.bootstrap(unclaimed);
      const answer = await refused(() => firstOrder(phone, unclaimed), ...RETIRED);
      expect(answer.body.error!.message).toMatch(/reload this page.*Start Ordering/i);

      const held = await openVisit();
      const holder = await claimed(held);
      const other = new Actor();
      await other.bootstrap(held);
      await refused(() => firstOrder(other, held), ...RETIRED);
      await refused(() => firstOrder(holder, held), ...RETIRED);
      await prisma.guestCredential.updateMany({ where: { sessionId: held.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
      await refused(() => firstOrder(other, held), ...RETIRED);

      await prisma.diningSession.update({ where: { id: unclaimed.id }, data: { status: 'CLOSING' } });
      await refused(() => firstOrder(phone, unclaimed), ...RETIRED);
      await prisma.diningSession.update({ where: { id: unclaimed.id }, data: { status: 'CLOSED' } });
      await refused(() => firstOrder(phone, unclaimed), ...RETIRED);
      await refused(() => firstOrder(phone, { table: { id: 'none', qr: 'tbl_unknown' }, id: crypto.randomUUID() }), ...RETIRED);
    });

    it('answers the same without a cookie, a token, a key or a usable body, and still refuses a foreign origin first', async () => {
      const visit = await openVisit();
      const path = '/guest/orders/initial';
      await refused(() => firstOrder(new Actor(), visit), ...RETIRED);
      for (const body of [undefined, '{}', '[]', '{"items":"no"}', JSON.stringify({ items: Array(500).fill(items()[0]) })]) {
        await refused(() => new Actor().raw('POST', path, body), ...RETIRED);
      }
      await refused(() => firstOrder(new Actor(), visit, { origin: 'https://evil.example' }), 403, 'UNTRUSTED_ORIGIN');
    });

    it('needs no database: it answers while every table it used is locked', async () => {
      const visit = await openVisit();
      const phone = new Actor();
      await phone.bootstrap(visit);
      await gate.query('BEGIN');
      await gate.query('LOCK TABLE guest_bootstraps, dining_sessions, orders, guest_credentials, idempotency_records IN ACCESS EXCLUSIVE MODE');
      const answer = await Promise.race([firstOrder(phone, visit), new Promise<null>((done) => setTimeout(() => done(null), 2_000))]);
      await gate.query('ROLLBACK');
      expect(answer && outcome(answer)).toEqual([...RETIRED]);
    });

    it('does not repeat a stored answer', async () => {
      const { visit, phone, bootCsrf } = await leftBehind({ key: 'stored-1' });
      await refused(() => firstOrder(phone, visit, { 'idempotency-key': 'stored-1', 'x-csrf-token': bootCsrf }), ...RETIRED);
      expect(await prisma.order.count({ where: { sessionId: visit.id } })).toBe(1);
    });
  });

  describe('the recovery check that stays until M3C', () => {
    const check = (phone: Actor, visit: Visit, key: string, csrf: string) =>
      phone.send('POST', '/guest/orders/initial/reconcile', { observedSessionId: visit.id }, { 'idempotency-key': key, 'x-csrf-token': csrf });

    it('reports a committed order as it now stands, voids a key that was never used, and issues no access', async () => {
      const { visit, phone, order, bootCsrf } = await leftBehind({ key: 'sent-1' });
      const committed = await check(phone, visit, 'sent-1', bootCsrf);
      expect([committed.status, committed.body.outcome, (committed.body.order as Json).id]).toEqual([200, 'COMMITTED', order.orderId]);
      const never = await check(phone, visit, 'never-1', bootCsrf);
      expect([never.status, never.body.outcome]).toEqual([200, 'NOT_COMMITTED']);
      expect([...committed.cookies, ...never.cookies]).toEqual([]);
      expect(await prisma.order.count({ where: { sessionId: visit.id } })).toBe(1);
      expect(await prisma.guestCredential.count({ where: { sessionId: visit.id } })).toBe(1);
    });

    it('is only for the browser that sent it, during its visit', async () => {
      const { visit, phone, bootCsrf } = await leftBehind({ key: 'sent-2' });
      await refused(() => check(phone, visit, 'sent-2', 'wrong'), 403, 'CSRF_INVALID');
      await refused(() => check(new Actor(), visit, 'sent-2', bootCsrf), 401, 'BOOTSTRAP_REQUIRED');
      const other = new Actor();
      await other.bootstrap(visit);
      expect((await check(other, visit, 'sent-2', other.jar.get('df_guest_csrf')!)).body.outcome).toBe('NOT_COMMITTED');
      await prisma.diningSession.update({ where: { id: visit.id }, data: { status: 'CLOSED' } });
      await refused(() => check(phone, visit, 'sent-2', bootCsrf), 409, 'STALE_VISIT_CONTEXT');
    });
  });

  describe('CP03-F-01: an order from a phone nobody verified', () => {
    /** Another phone holds the table, held it, or the old phone itself ended. */
    const SITUATIONS: Record<string, { after: (w: Awaited<ReturnType<typeof leftBehind>>) => Promise<unknown>; code: string }> = {
      'another phone holds the table': { after: (w) => claimed(w.visit), code: 'APPROVED_CREDENTIAL_EXISTS' },
      'the old phone has expired': {
        after: (w) => prisma.guestCredential.update({ where: { id: w.order.credentialId }, data: { expiresAt: new Date(Date.now() - 1000) } }),
        code: 'GUEST_CREDENTIAL_INVALID',
      },
      'the old phone was released': {
        after: async (w) => {
          const { version } = await prisma.guestCredential.findUniqueOrThrow({ where: { id: w.order.credentialId } });
          const done = await staff.waiter!.send('POST', `/staff/sessions/${w.visit.id}/revoke-guest`, { credentialId: w.order.credentialId, reason: 'Guest left', expectedVersion: version });
          expect(done.status).toBe(200);
        },
        code: 'GUEST_CREDENTIAL_INVALID',
      },
      'the old phone was released and another one claimed': {
        after: async (w) => {
          await SITUATIONS['the old phone was released']!.after(w);
          await claimed(w.visit);
        },
        code: 'GUEST_CREDENTIAL_INVALID',
      },
      'another phone claimed and was released': {
        after: async (w) => {
          await claimed(w.visit);
          const held = await prisma.guestCredential.findFirstOrThrow({ where: { sessionId: w.visit.id, status: 'APPROVED' } });
          expect((await staff.waiter!.send('POST', `/staff/sessions/${w.visit.id}/revoke-guest`, { credentialId: held.id, reason: 'Guest left', expectedVersion: held.version })).status).toBe(200);
        },
        code: 'GUEST_VERIFICATION_REQUIRED',
      },
    };

    it.each(Object.keys(SITUATIONS))('%s: cannot be accepted unverified, can be rejected, and then costs nothing', async (name) => {
      const w = await leftBehind();
      const situation = SITUATIONS[name]!;
      await situation.after(w);
      const credential = await prisma.guestCredential.findUniqueOrThrow({ where: { id: w.order.credentialId } });
      const verify = situation.code !== 'GUEST_VERIFICATION_REQUIRED';
      await refused(() => accept(w.order, staff.waiter, verify), 409, situation.code);
      expect(await prisma.guestCredential.findUniqueOrThrow({ where: { id: w.order.credentialId } })).toEqual(credential);

      expect(outcome(await reject(w.order))).toEqual([200]);
      expect(await traces(w.order.orderId)).toEqual({ status: 'REJECTED', ...NOTHING, events: ['order.rejected'] });

      // The guests still want it: staff enter it once, and only that is prepared and charged.
      expect(outcome(await pos(w.visit))).toEqual([201]);
      const entered = await prisma.order.findFirstOrThrow({ where: { sessionId: w.visit.id, source: 'POS' } });
      expect(await traces(entered.id)).toMatchObject({ status: 'ACCEPTED', tasks: 1, charges: 1, bill: 16800n });
      expect(await traces(w.order.orderId)).toMatchObject({ status: 'REJECTED', tasks: 0, charges: 0 });
      const kept = await prisma.order.findUniqueOrThrow({ where: { id: w.order.orderId } });
      const waiter = await prisma.user.findFirstOrThrow({ where: { login: 'waiter@ramanam.demo' } });
      expect(kept).toMatchObject({ decisionReason: 'Phone was never verified', decidedByUserId: waiter.id });
      await refused(() => reject(w.order), 409, 'ORDER_ALREADY_DECIDED');
      await refused(() => accept(w.order), 409, 'ORDER_ALREADY_DECIDED');
    });

    it('expires on time by itself; a late rejection is refused and staff see it as expired', async () => {
      const w = await leftBehind();
      await claimed(w.visit);
      vi.useFakeTimers({ toFake: ['Date'], now: w.order.expiresAt.getTime() });
      await refused(() => reject(w.order), 409, 'ORDER_EXPIRED');
      const listed = (await staff.waiter!.send('GET', `/staff/orders?sessionId=${w.visit.id}`)).body.orders as Json[];
      expect(listed.map((o) => [o.id, o.decisionStatus])).toEqual([[w.order.orderId, 'EXPIRED']]);
      expect(await traces(w.order.orderId)).toEqual({ status: 'EXPIRED', ...NOTHING, events: ['order.expired'] });
    });

    it('can still be verified and accepted by staff while no phone was ever approved', async () => {
      const w = await leftBehind();
      await refused(() => accept(w.order, staff.waiter, false), 409, 'GUEST_VERIFICATION_REQUIRED');
      expect(outcome(await accept(w.order))).toEqual([200]);
      expect(await traces(w.order.orderId)).toEqual({ status: 'ACCEPTED', tasks: 1, charges: 1, bill: 16800n, events: ['order.accepted'] });
      await refused(() => reject(w.order), 409, 'ORDER_ALREADY_DECIDED');
    });

    it('is for waiter, manager and owner only', async () => {
      for (const role of ['cashier', 'kitchen']) {
        const w = await leftBehind();
        await refused(() => reject(w.order, staff[role]), 403, 'FORBIDDEN');
        await refused(() => accept(w.order, staff[role]), 403, 'FORBIDDEN');
      }
      for (const role of ['manager', 'owner']) {
        const w = await leftBehind();
        await claimed(w.visit);
        expect(outcome(await reject(w.order, staff[role]))).toEqual([200]);
      }
    });

    it.each(['NO_CHARGE', 'UNPAID_EXCEPTION', 'SETTLED'] as const)('blocks closing the visit as %s until it is decided', async (as) => {
      const w = await leftBehind();
      await claimed(w.visit);
      if (as !== 'NO_CHARGE') {
        expect((await pos(w.visit)).status).toBe(201);
        await prisma.kitchenTask.updateMany({ where: { orderItem: { order: { sessionId: w.visit.id } } }, data: { status: 'READY', servedAt: new Date() } });
      }
      // Checkout itself refuses while an order waits, so a paid bill beside one can only be made directly.
      if (as === 'SETTLED') await prisma.bill.update({ where: { sessionId: w.visit.id }, data: { status: 'SETTLED' } });
      const extra = { outcome: as, ...(as === 'UNPAID_EXCEPTION' ? { reason: 'Guests left' } : {}) };
      const blocked = await refused(() => close(w.visit, staff.manager, extra), 409, 'OPEN_OPERATIONS_REMAIN');
      expect(JSON.stringify(blocked.body)).toMatch(/pending order/i);
      expect((await reject(w.order)).status).toBe(200);
      expect(outcome(await close(w.visit, staff.manager, extra))).toEqual([200]);
    });

    const waiting = async () =>
      Number((await watcher.query(`SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`)).rows[0].count);
    async function inOrder(visit: Visit, ...requests: Array<() => Promise<Answer>>) {
      await gate.query('BEGIN');
      await gate.query('SELECT 1 FROM dining_sessions WHERE id = $1 FOR UPDATE', [visit.id]);
      const answers: Array<Promise<Answer>> = [];
      for (const request of requests) {
        answers.push(request());
        await expect.poll(waiting, { timeout: 4_000, interval: 10 }).toBe(answers.length);
      }
      await gate.query('COMMIT');
      return Promise.all(answers);
    }

    it.each(['reject first', 'accept first'])('rejection against acceptance, %s: one outcome', async (order) => {
      const w = await leftBehind();
      const calls = [() => reject(w.order), () => accept(w.order)];
      const [won, lost] = await inOrder(w.visit, ...(order === 'reject first' ? calls : calls.reverse()));
      expect([outcome(won!), outcome(lost!)]).toEqual([[200], [409, 'ORDER_ALREADY_DECIDED']]);
      expect(await traces(w.order.orderId)).toEqual(
        order === 'reject first'
          ? { status: 'REJECTED', ...NOTHING, events: ['order.rejected'] }
          : { status: 'ACCEPTED', tasks: 1, charges: 1, bill: 16800n, events: ['order.accepted'] },
      );
    });

    it('expiry while a rejection waits for its turn: expired once, never both', async () => {
      const w = await leftBehind();
      await gate.query('BEGIN');
      await gate.query('SELECT 1 FROM dining_sessions WHERE id = $1 FOR UPDATE', [w.visit.id]);
      const late = reject(w.order);
      await expect.poll(waiting, { timeout: 4_000, interval: 10 }).toBe(1);
      vi.useFakeTimers({ toFake: ['Date'], now: w.order.expiresAt.getTime() });
      await gate.query('COMMIT');
      expect(outcome(await late)).toEqual([409, 'ORDER_EXPIRED']);
      await staff.waiter!.send('GET', '/staff/orders');
      expect(await traces(w.order.orderId)).toEqual({ status: 'EXPIRED', ...NOTHING, events: ['order.expired'] });
    });
  });
});
