/**
 * M3C CP06: the four routes of the staff-verified admission are retired, and nothing else reaches it any more. Guests get
 * access one way only: Start Ordering.
 */
import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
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
import { historicalFirstOrder } from '../../../testing/guest-admission.js';
import { assertSeededMenu } from '../../../testing/menu-fixture.js';
import { AuthService } from '../../auth/auth.service.js';
import { OutboxDispatcherService } from '../../outbox/outbox.dispatcher.js';
import { SessionsService } from '../sessions.service.js';

const PASS = 'DineFlowDemo!2026';
const ORIGIN = 'http://127.0.0.1:8080';
/** Written by the outbox dispatcher whenever it delivers an earlier event; proven exact in qr-management.int.test.ts. */
const DELIVERY_COLUMNS = ['status', 'attempts', 'next_attempt_at', 'lease_until', 'lease_owner', 'published_at', 'last_error', 'updated_at'];
const TABLES = [
  'restaurant_tables', 'dining_sessions', 'guest_credentials', 'guest_bootstraps', 'orders', 'order_items', 'order_item_modifiers', 'kitchen_tasks', 'service_requests',
  'bills', 'bill_items', 'bill_adjustments', 'payments', 'receipts', 'idempotency_records', 'audit_logs', 'operational_events', 'event_outbox',
];
const GUEST_RETIRED = [410, 'CLAIM_REQUIRED'] as const;
const STAFF_RETIRED = [410, 'GUEST_VERIFICATION_RETIRED'] as const;

type Json = Record<string, unknown> & { error?: { code: string; message: string }; id?: string };
type Answer = { status: number; body: Json; cookies: string[]; cache: string | null };
type Visit = { table: { id: string; qr: string }; id: string };
const outcome = (a: Answer) => (a.body.error ? [a.status, a.body.error.code] : [a.status]);

describe('M3C CP06 retired guest verification (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let sessions: SessionsService;
  let dispatcher: OutboxDispatcherService;
  let base: string;
  let watcher: pg.Client;
  let dish: { id: string };
  const staff: Record<string, Actor> = {};
  let nextTable = 0;

  /** Anyone with a cookie jar: a staff member or a phone. */
  class Actor {
    readonly jar = new Map<string, string>();
    async send(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Answer> {
      const res = await fetch(`${base}${path}`, {
        method,
        headers: {
          'content-type': 'application/json', origin: ORIGIN, 'idempotency-key': randomBytes(12).toString('hex'),
          ...(this.jar.size ? { cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join('; ') } : {}),
          'x-csrf-token': this.jar.get('df_csrf') ?? this.jar.get('df_guest_csrf') ?? '',
          ...headers,
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const cookies = res.headers.getSetCookie();
      for (const c of cookies) {
        const [name, value] = c.split(';')[0]!.split('=') as [string, string];
        this.jar.set(name, value);
      }
      return { status: res.status, body: (await res.json()) as Json, cookies, cache: res.headers.get('cache-control') };
    }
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
    dish = await prisma.menuItem.findFirstOrThrow({ where: { externalKey: 'ram-item-rasam' }, select: { id: true } });
    watcher = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
    await watcher.connect();
  }, 180_000);
  beforeEach(() => sessions.resetRateLimiter());
  /** Leaves the shared database as this file found it: open visits would get in the way of files that use the first table. */
  async function removeEverythingMade() {
    const { id: restaurantId } = await prisma.restaurant.findUniqueOrThrow({ where: { slug: 'ramanam' } });
    const tables = { restaurantId, tableNumber: { startsWith: 'RV' } };
    const visit = { table: tables };
    await prisma.kitchenTask.deleteMany({ where: { orderItem: { order: { session: visit } } } });
    await prisma.billItem.deleteMany({ where: { bill: { session: visit } } });
    await prisma.orderItem.deleteMany({ where: { order: { session: visit } } });
    await prisma.order.deleteMany({ where: { session: visit } });
    await prisma.bill.deleteMany({ where: { session: visit } });
    await prisma.guestCredential.deleteMany({ where: { session: visit } });
    await prisma.guestBootstrap.deleteMany({ where: { session: visit } });
    await prisma.waiterAssignment.deleteMany({ where: { session: visit } });
    await prisma.diningSession.deleteMany({ where: visit });
    await prisma.restaurantTable.deleteMany({ where: tables });
  }
  afterAll(async () => {
    try {
      if (prisma) await removeEverythingMade();
    } finally {
      await watcher?.end();
      await app?.close();
    }
  });

  async function openVisit(): Promise<Visit> {
    const area = await prisma.diningArea.findFirstOrThrow({ where: { name: 'Main Hall' } });
    const table = await staff.owner!.send('POST', '/admin/tables', { areaId: area.id, tableNumber: `RV${++nextTable}`, capacity: 4 });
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
  /** A visit whose phone sent a first order under the old policy and is still waiting to be verified. */
  async function leftBehind(authorized = false) {
    const visit = await openVisit();
    const phone = new Actor();
    expect((await phone.bootstrap(visit)).status).toBe(200);
    const order = await historicalFirstOrder(prisma, sessions, {
      bootstrapCookie: `df_guest_bootstrap=${phone.jar.get('df_guest_bootstrap')}`,
      dishes: [{ menuItemId: dish.id, quantity: 1 }],
    });
    phone.jar.set('df_guest_session', order.cookie.split('=')[1]!);
    phone.jar.set('df_guest_csrf', order.csrf);
    if (authorized) {
      // Staff had verified it, and the phone had not yet collected its access when the old policy ended.
      const now = new Date();
      await prisma.guestCredential.update({
        where: { id: order.credentialId }, data: { promotionAuthorizedAt: now, promotionExpiresAt: new Date(now.getTime() + 5 * 60_000) },
      });
    }
    return { visit, phone, order };
  }
  type Old = Awaited<ReturnType<typeof leftBehind>>;
  const verification = (w: Old, change = {}) => ({ credentialId: w.order.credentialId, correlationRef: w.order.correlationRef, expectedVersion: 1, ...change });

  /** The four retired routes, each with a request that was valid until now. */
  const ROUTES: Record<string, { answer: typeof GUEST_RETIRED | typeof STAFF_RETIRED; authorized: boolean; go: (w: Old) => Promise<() => Promise<Answer>> }> = {
    'replacement-request': { answer: GUEST_RETIRED, authorized: false, go: async (w: Old) => {
      const second = new Actor();
      await second.bootstrap(w.visit);
      return () => second.send('POST', '/guest/sessions/replacement-request', { qrId: w.visit.table.qr, observedSessionId: w.visit.id });
    } },
    'approve-guest': { answer: STAFF_RETIRED, authorized: false, go: async (w: Old) => () => staff.waiter!.send('POST', `/staff/sessions/${w.visit.id}/approve-guest`, verification(w)) },
    'replace-guest': { answer: STAFF_RETIRED, authorized: false, go: async (w: Old) => () => staff.waiter!.send('POST', `/staff/sessions/${w.visit.id}/replace-guest`, verification(w)) },
    promote: { answer: GUEST_RETIRED, authorized: true, go: async (w: Old) => () => w.phone.send('POST', '/guest/session/promote', {}) },
  };
  const names = Object.keys(ROUTES);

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
  const credential = (w: Old) => prisma.guestCredential.findUniqueOrThrow({ where: { id: w.order.credentialId } });
  /** Every statement the application sends to the database, in no particular order, while `work` runs. */
  async function statements(work: () => Promise<unknown>) {
    const seen: string[] = [];
    const original = pg.Client.prototype.query;
    const spy = vi.spyOn(pg.Client.prototype, 'query').mockImplementation(function (this: pg.Client, ...args: unknown[]) {
      const q = args[0] as string | { text: string };
      if (this !== watcher) seen.push(typeof q === 'string' ? q : q.text);
      return (original as (...a: unknown[]) => unknown).apply(this, args) as never;
    });
    await dispatcher.setPollingPaused(true);
    try {
      await work();
    } finally {
      await dispatcher.setPollingPaused(false);
      spy.mockRestore();
    }
    return seen.sort(); // the guards read some rows side by side
  }

  describe('the retired routes', () => {
    it.each(names)('%s: a request that used to be valid gets 410, a fixed code and no-store, and leaves nothing behind', async (name) => {
      const { answer: expected, authorized, go: prepare } = ROUTES[name]!;
      const w = await leftBehind(authorized);
      const before = await credential(w);
      const go = await prepare(w);
      const answer = await refused(go, expected[0], expected[1]);
      expect(answer.cache).toMatch(/no-store/);
      expect(answer.body.error!.message).toMatch(/Start Ordering/);
      await refused(go, expected[0], expected[1]);
      expect(await credential(w)).toEqual(before);
    });

    it.each(names)('%s: also while another phone holds the table, and that phone keeps it', async (name) => {
      const { answer: expected, authorized, go: prepare } = ROUTES[name]!;
      const w = await leftBehind(authorized);
      const holder = await claimed(w.visit);
      await refused(await prepare(w), expected[0], expected[1]);
      expect((await holder.send('GET', '/guest/session')).body.status).toBe('APPROVED');
      expect((await credential(w)).status).toBe('PROVISIONAL');
    });

    it('ask the database nothing: only the guards in front of them do', async () => {
      const w = await leftBehind(true);
      const second = new Actor();
      await second.bootstrap(w.visit);
      const staffRoute = `/staff/sessions/${w.visit.id}`;
      // The same guards, and then a request that never reaches the handler or a handler known to read nothing.
      const staffGuards = await statements(() => staff.waiter!.send('POST', `${staffRoute}/approve-guest`, {}));
      const guestGuards = await statements(() => w.phone.send('GET', '/guest/session'));
      expect([staffGuards.length > 0, guestGuards.length > 0], 'the recorder sees the guards').toEqual([true, true]);
      expect(await statements(() => staff.waiter!.send('POST', `${staffRoute}/approve-guest`, verification(w)))).toEqual(staffGuards);
      expect(await statements(() => staff.waiter!.send('POST', `${staffRoute}/replace-guest`, verification(w)))).toEqual(staffGuards);
      expect(await statements(() => w.phone.send('POST', '/guest/session/promote', {}))).toEqual(guestGuards);
      expect(await statements(() => second.send('POST', '/guest/sessions/replacement-request', { qrId: w.visit.table.qr, observedSessionId: w.visit.id }))).toEqual([]);
    });
  });

  describe('what guarded them still does', () => {
    it.each(['approve-guest', 'replace-guest'])('%s: origin, sign-in, token, role and body, in front of the 410', async (action) => {
      const w = await leftBehind();
      const path = `/staff/sessions/${w.visit.id}/${action}`;
      const body = verification(w);
      await refused(() => staff.waiter!.send('POST', path, body, { origin: 'https://evil.example' }), 403, 'UNTRUSTED_ORIGIN');
      expect((await new Actor().send('POST', path, body)).status).toBe(401);
      expect((await w.phone.send('POST', path, body)).status).toBe(401);
      await refused(() => staff.waiter!.send('POST', path, body, { 'x-csrf-token': 'wrong' }), 403, 'CSRF_INVALID');
      for (const role of ['cashier', 'kitchen']) await refused(() => staff[role]!.send('POST', path, body), 403, 'FORBIDDEN');
      for (const bad of [{}, verification(w, { expectedVersion: 0 }), verification(w, { extra: 1 })]) {
        expect((await staff.waiter!.send('POST', path, bad)).status).toBe(400);
      }
      for (const role of ['manager', 'owner']) await refused(() => staff[role]!.send('POST', path, body), ...STAFF_RETIRED);
    });

    it('promote: origin, access, token and an approved phone, in front of the 410', async () => {
      const w = await leftBehind(true);
      await refused(() => w.phone.send('POST', '/guest/session/promote', {}, { origin: 'https://evil.example' }), 403, 'UNTRUSTED_ORIGIN');
      expect((await new Actor().send('POST', '/guest/session/promote', {})).status).toBe(401);
      await refused(() => w.phone.send('POST', '/guest/session/promote', {}, { 'x-csrf-token': 'wrong' }), 403, 'CSRF_INVALID');
      const approved = await claimed(w.visit);
      await refused(() => approved.send('POST', '/guest/session/promote', {}), 403, 'FORBIDDEN');
      await prisma.guestCredential.update({ where: { id: w.order.credentialId }, data: { status: 'REVOKED', revokedAt: new Date() } });
      await refused(() => w.phone.send('POST', '/guest/session/promote', {}), 401, 'SESSION_EXPIRED');
    });

    it('replacement-request: origin, body and the limit per address, in front of the 410', async () => {
      const visit = await openVisit();
      const phone = new Actor();
      const path = '/guest/sessions/replacement-request';
      const body = { qrId: visit.table.qr, observedSessionId: visit.id };
      await refused(() => phone.send('POST', path, body, { origin: 'https://evil.example' }), 403, 'UNTRUSTED_ORIGIN');
      for (const bad of [{}, { ...body, observedSessionId: 'none' }, { ...body, extra: 1 }]) expect((await phone.send('POST', path, bad)).status).toBe(400);
      let answer = await refused(() => phone.send('POST', path, body), ...GUEST_RETIRED);
      for (let i = 0; i < 100 && answer.status === 410; i += 1) answer = await phone.send('POST', path, body);
      expect(outcome(answer)).toEqual([429, 'RATE_LIMITED']);
    });
  });

  describe('no other way in', () => {
    it.each([[false, false], [false, true], [true, false], [true, true]])(
      'an order of a phone nobody approved is never accepted (staff had verified it: %s, sent as verified: %s), and can be rejected',
      async (authorized, verify) => {
        const w = await leftBehind(authorized);
        const accept = () =>
          staff.waiter!.send('POST', `/staff/orders/${w.order.orderId}/accept`, {
            expectedVersion: 1, ...(verify ? { verifyGuestCredentialId: w.order.credentialId, correlationRef: w.order.correlationRef } : {}),
          });
        const before = await credential(w);
        const answer = await refused(accept, 409, 'GUEST_CREDENTIAL_INVALID');
        expect(answer.body.error!.message).toMatch(/never approved.*Reject it/i);
        expect(await credential(w)).toEqual(before);
        const rejected = await staff.waiter!.send('POST', `/staff/orders/${w.order.orderId}/reject`, { expectedVersion: 1, reason: 'Phone was never verified' });
        expect(outcome(rejected)).toEqual([200]);
        expect(await prisma.kitchenTask.count({ where: { orderItem: { orderId: w.order.orderId } } })).toBe(0);
        expect((await prisma.bill.findUniqueOrThrow({ where: { sessionId: w.visit.id } })).totalMinor).toBe(0n);
      },
    );

    it('a phone from before stays unapproved whatever it asks for, until it presses Start Ordering itself', async () => {
      const w = await leftBehind(true);
      const own = (await prisma.guestBootstrap.findFirstOrThrow({ where: { sessionId: w.visit.id } })).id;
      const items = [{ menuItemId: dish.id, quantity: 1 }];
      const place = { qrId: w.visit.table.qr, observedSessionId: w.visit.id };
      for (const [path, body] of [['/guest/session/promote', {}], ['/guest/orders/initial', { ...place, items }], ['/guest/orders', { ...place, items }], ['/guest/service-requests', { requestType: 'WATER' }]] as const) {
        expect((await w.phone.send('POST', path, body)).status, path).toBeGreaterThanOrEqual(400);
      }
      for (const path of ['/guest/bill', '/guest/receipt', '/guest/service-requests']) expect((await w.phone.send('GET', path)).status, path).toBe(403);
      expect(await credential(w)).toMatchObject({ status: 'PROVISIONAL', approvedAt: null, promotionConsumedAt: null });
      expect(await prisma.order.count({ where: { sessionId: w.visit.id } })).toBe(1);

      expect((await w.phone.bootstrap(w.visit)).status).toBe(200);
      expect((await w.phone.claim(w.visit)).status).toBe(200);
      const all = await prisma.guestCredential.findMany({ where: { sessionId: w.visit.id }, orderBy: { createdAt: 'asc' } });
      expect(all.map((c) => [c.id === w.order.credentialId, c.status, c.bootstrapId === own])).toEqual([[true, 'PROVISIONAL', true], [false, 'APPROVED', false]]);
    });
  });
});
