/**
 * M3B CP05-C01, R04I-C-02: two orders never fail over the same display number. The clock and the random source are held still,
 * so that every order starts from the same number; before the correction the second one failed with HTTP 500.
 */
import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../../../app.module.js';
import { GlobalHttpExceptionFilter } from '../../../common/filters/http-exception.filter.js';
import { requestIdMiddleware } from '../../../common/middleware/request-id.middleware.js';
import { PrismaService } from '../../../database/prisma.service.js';
import { runDemoSeed } from '../../../database/seed.js';
import { assertSafeIntegrationTestDatabase } from '../../../database/test-db-guard.js';
import { assertSeededMenu } from '../../../testing/menu-fixture.js';
import { AuthService } from '../../auth/auth.service.js';
import { SessionsService } from '../../sessions/sessions.service.js';
import { OrderAcceptanceService } from '../order-acceptance.service.js';

const PASS = 'DineFlowDemo!2026';
const ORIGIN = 'http://127.0.0.1:8080';
const FORMAT = /^ORD-([01]\d|2[0-3])[0-5]\d[0-5]\d-[1-9]\d\d$/;

type Json = Record<string, unknown> & { error?: { code: string }; id?: string; displayNumber?: string; sessionId?: string };
type Answer = { status: number; body: Json };
type Visit = { id: string; tableId: string; qr: string; phone: Actor };
type Instance = { app: INestApplication; base: string; prisma: PrismaService; acceptance: OrderAcceptanceService };
const key = () => randomBytes(12).toString('hex');

/** Anyone with a cookie jar: a staff member or a phone. Every call names the application instance it goes to. */
class Actor {
  readonly jar = new Map<string, string>();
  async send(to: Instance, method: string, path: string, body?: unknown, idempotencyKey = key()): Promise<Answer> {
    const res = await fetch(`${to.base}${path}`, {
      method,
      headers: {
        'content-type': 'application/json', origin: ORIGIN, 'idempotency-key': idempotencyKey,
        ...(this.jar.size ? { cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join('; ') } : {}),
        'x-csrf-token': this.jar.get('df_csrf') ?? this.jar.get('df_guest_csrf') ?? '',
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    for (const c of res.headers.getSetCookie()) {
      const [name, value] = c.split(';')[0]!.split('=') as [string, string];
      this.jar.set(name, value);
    }
    return { status: res.status, body: (await res.json()) as Json };
  }
}

describe('M3B CP05-C01 order display numbers (PostgreSQL integration)', () => {
  let one: Instance;
  let gate: pg.Client;
  type Dish = { id: string; pricingVersion: number };
  let dish: Dish;
  let otherDish: Dish;
  let restaurantId: string;
  const owner = new Actor();
  const waiter = new Actor();
  const extra: INestApplication[] = [];
  let nextTable = 0;

  async function start(): Promise<Instance> {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    const app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(requestIdMiddleware);
    app.useGlobalFilters(new GlobalHttpExceptionFilter());
    await app.listen(0, '127.0.0.1');
    return {
      app,
      base: `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}/api/v1`,
      prisma: moduleRef.get(PrismaService),
      acceptance: moduleRef.get(OrderAcceptanceService),
    };
  }

  beforeAll(async () => {
    if (!process.env.TEST_DATABASE_URL) throw new Error('TEST_DATABASE_URL must be set to a run-owned disposable database');
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    one = await start();
    await assertSafeIntegrationTestDatabase(one.prisma);
    const seedEnabled = process.env.DEMO_SEED_ENABLED;
    process.env.DEMO_SEED_ENABLED = 'true';
    try {
      await runDemoSeed(one.prisma, PASS);
    } finally {
      if (seedEnabled === undefined) delete process.env.DEMO_SEED_ENABLED;
      else process.env.DEMO_SEED_ENABLED = seedEnabled;
    }
    await assertSeededMenu(one.prisma);
    one.app.get(AuthService).resetRateLimiter();
    for (const [who, role] of [[owner, 'owner'], [waiter, 'waiter']] as const) {
      expect((await who.send(one, 'POST', '/auth/login', { login: `${role}@ramanam.demo`, password: PASS })).status).toBe(200);
    }
    dish = await one.prisma.menuItem.findFirstOrThrow({ where: { externalKey: 'ram-item-rasam' }, select: { id: true, pricingVersion: true } });
    otherDish = await one.prisma.menuItem.findFirstOrThrow({ where: { name: 'Plain Dosa' }, select: { id: true, pricingVersion: true } });
    restaurantId = (await one.prisma.restaurant.findUniqueOrThrow({ where: { slug: 'ramanam' } })).id;
    gate = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
    await gate.connect();
  }, 180_000);
  afterEach(async () => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    one.acceptance.setTestFailureHook(null);
    await gate.query('ROLLBACK');
    await Promise.all(extra.splice(0).map((app) => app.close()));
  });
  /** Leaves the shared database as this file found it: its open visits would otherwise get in the way of files that use the first table. */
  async function removeEverythingMade() {
    const p = one.prisma;
    const tables = { restaurantId, tableNumber: { startsWith: 'ON' } };
    const visit = { table: tables };
    await p.kitchenTask.deleteMany({ where: { orderItem: { order: { session: visit } } } });
    await p.billItem.deleteMany({ where: { bill: { session: visit } } });
    await p.orderItem.deleteMany({ where: { order: { session: visit } } });
    await p.order.deleteMany({ where: { session: visit } });
    await p.bill.deleteMany({ where: { session: visit } });
    await p.guestCredential.deleteMany({ where: { session: visit } });
    await p.guestBootstrap.deleteMany({ where: { session: visit } });
    await p.waiterAssignment.deleteMany({ where: { session: visit } });
    await p.diningSession.deleteMany({ where: visit });
    await p.restaurantTable.deleteMany({ where: tables });
    await p.staffSession.deleteMany({ where: { expiresAt: { gte: new Date(Date.UTC(2028, 0, 1)) } } });
  }
  afterAll(async () => {
    try {
      if (restaurantId) await removeEverythingMade();
    } finally {
      await gate?.end();
      await one?.app.close();
    }
  });

  async function openVisit(): Promise<Visit> {
    one.app.get(SessionsService).resetRateLimiter();
    const area = await one.prisma.diningArea.findFirstOrThrow({ where: { name: 'Main Hall' } });
    const table = await owner.send(one, 'POST', '/admin/tables', { areaId: area.id, tableNumber: `ON${++nextTable}`, capacity: 4 });
    const { id: primaryWaiterId } = await one.prisma.user.findFirstOrThrow({ where: { login: 'waiter@ramanam.demo' } });
    const visit = await waiter.send(one, 'POST', '/staff/sessions', { tableId: table.body.id, guestCount: 2, primaryWaiterId });
    expect([table.status, visit.status]).toEqual([201, 201]);
    const place = { qrId: table.body.qrIdentifier as string, observedSessionId: visit.body.id! };
    const phone = new Actor();
    expect((await phone.send(one, 'POST', '/guest/sessions/bootstrap', place)).status).toBe(200);
    expect((await phone.send(one, 'POST', '/guest/sessions/claim', place)).status).toBe(200);
    return { id: visit.body.id!, tableId: table.body.id!, qr: place.qrId, phone };
  }
  const items = (quantity = 1, of = dish) => [{ menuItemId: of.id, quantity, expectedPricingVersion: of.pricingVersion }];
  const guest = (v: Visit, k = key(), to = one, quantity = 1, of = dish) =>
    v.phone.send(to, 'POST', '/guest/orders', { qrId: v.qr, observedSessionId: v.id, items: items(quantity, of) }, k);
  const pos = (v: Visit, k = key(), to = one, quantity = 1) => waiter.send(to, 'POST', `/staff/sessions/${v.id}/pos-orders`, { items: items(quantity) }, k);

  /** From here on every order starts from the same number. */
  let day = 0;
  const holdRandom = () => vi.spyOn(Math, 'random').mockReturnValue(0.5);
  function sameMoment() {
    // Another day each time, at a time of its own, so that the tests do not use up each other's numbers.
    const at = Date.UTC(2027, 0, 1 + ++day, 10, day, 0);
    vi.useFakeTimers({ toFake: ['Date'], now: at });
    holdRandom();
    const time = `10${String(day).padStart(2, '0')}`;
    return { at, first: `ORD-${time}00-550`, number: (second: number, n: number) => `ORD-${time}${String(second).padStart(2, '0')}-${n}` };
  }
  /** The visits, phones and sign-ins were made at the real time and must still be valid at the held one. */
  const keepSignedIn = async () => {
    const later = new Date(Date.UTC(2028, 0, 1));
    await one.prisma.staffSession.updateMany({ data: { expiresAt: later } });
    await one.prisma.guestCredential.updateMany({ where: { status: 'APPROVED' }, data: { expiresAt: later } });
  };
  const visits = async (n: number) => {
    const made: Visit[] = [];
    for (let i = 0; i < n; i += 1) made.push(await openVisit());
    await keepSignedIn();
    return made;
  };
  const numberOf = (a: Answer) => a.body.displayNumber;
  /** Everything one visit has: orders with their number and source, items, tasks, bill lines, total, order events and their deliveries, audit entries. */
  async function ledger(v: Visit) {
    const p = one.prisma;
    const orders = await p.order.findMany({ where: { sessionId: v.id }, orderBy: [{ submittedAt: 'asc' }, { displayNumber: 'asc' }], include: { items: true } });
    const ids = orders.map((o) => o.id);
    const events = await p.operationalEvent.findMany({ where: { aggregateId: { in: ids } }, include: { outbox: true } });
    return {
      orders: orders.map((o) => `${o.displayNumber} ${o.source} ${o.decisionStatus}`),
      items: orders.reduce((s, o) => s + o.items.length, 0),
      tasks: await p.kitchenTask.count({ where: { orderItem: { orderId: { in: ids } } } }),
      charges: await p.billItem.count({ where: { orderItem: { orderId: { in: ids } } } }),
      total: Number((await p.bill.findUniqueOrThrow({ where: { sessionId: v.id } })).totalMinor),
      events: events.length,
      deliveries: events.filter((e) => e.outbox).length,
      audit: await p.auditLog.count({ where: { targetId: { in: ids } } }),
    };
  }

  it.each([
    ['guest and guest', guest, guest],
    ['guest and POS', guest, pos],
    ['POS and guest', pos, guest],
    ['POS and POS', pos, pos],
  ] as const)('regression: %s, two visits, one moment: both are placed, each with its own number', async (_name, first, second) => {
    const [a, b] = await visits(2);
    const t = sameMoment();
    const answers = [await first(a!), await second(b!)];
    expect(answers.map((x) => x.status)).toEqual([201, 201]);
    expect(answers.map(numberOf)).toEqual([t.first, t.number(0, 551)]);
    expect(answers.map((x) => x.body.sessionId)).toEqual([a!.id, b!.id]);
  });

  it('a number used on an earlier day is skipped and stays as it is', async () => {
    const [a, b] = await visits(2);
    const t = sameMoment();
    expect(numberOf(await pos(a!))).toBe(t.first);
    const old = await one.prisma.order.findFirstOrThrow({ where: { displayNumber: t.first } });
    vi.setSystemTime(t.at + 86_400_000);
    expect(numberOf(await pos(b!))).toBe(t.number(0, 551));
    expect(await one.prisma.order.findUniqueOrThrow({ where: { id: old.id } })).toEqual(old);
  });

  it('an order still being written is not waited for, and nothing is lost when it is given up', async () => {
    const [a, b, c] = await visits(3);
    const t = sameMoment();
    // The first POS order has its number and is stopped at its kitchen task; a guest's order needs no task. It is for another
    // dish, because orders for the same dish wait for each other's hold on the menu, which has nothing to do with numbers.
    await gate.query('BEGIN');
    await gate.query('LOCK TABLE kitchen_tasks IN SHARE MODE');
    one.acceptance.setTestFailureHook((stage) => {
      if (stage === 'AFTER_KITCHEN_TASK') throw new Error('given up');
    });
    const stopped = pos(a!);
    await expect.poll(async () => Number((await one.prisma.$queryRaw<Array<{ n: bigint }>>`SELECT count(*) AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`)[0]!.n), { timeout: 4_000, interval: 10 }).toBe(1);
    const meanwhile = await Promise.race([guest(b!, key(), one, 1, otherDish), new Promise<null>((done) => setTimeout(() => done(null), 2_000))]);
    await gate.query('COMMIT');
    expect((await stopped).status).toBe(500);
    expect(meanwhile && [meanwhile.status, numberOf(meanwhile)]).toEqual([201, t.number(0, 551)]);
    expect(await ledger(a!)).toEqual({ orders: [], items: 0, tasks: 0, charges: 0, total: 0, events: 0, deliveries: 0, audit: 0 });
    one.acceptance.setTestFailureHook(null);
    expect(numberOf(await pos(c!)), 'the number given up is free again').toBe(t.first);
  });

  it('many at once, guests and POS, through two application instances: all placed, all different, all where they belong', async () => {
    const all = await visits(8);
    const two = await start();
    extra.push(two.app);
    const t = sameMoment();
    const requests = all.flatMap((v, i) => [guest(v, key(), i % 2 ? one : two), pos(v, key(), i % 2 ? two : one), guest(v, key(), two), pos(v, key(), one)]);
    const answers = await Promise.all(requests);
    expect(answers.map((x) => x.status)).toEqual(Array(32).fill(201));
    const numbers = answers.map((x) => numberOf(x)!);
    expect(new Set(numbers).size).toBe(32);
    expect(numbers.every((n) => FORMAT.test(n))).toBe(true);
    expect(Math.max(...numbers.map((n) => Number(n.slice(-3))))).toBeLessThan(550 + 2 * 32);
    expect(answers.map((x) => x.body.sessionId)).toEqual(all.flatMap((v) => Array(4).fill(v.id)));
    for (const v of all) {
      // Two waiting guest orders and two accepted POS orders of one Rasam each: 2 x 16000 + 2 x 400 + 2 x 400.
      expect(await ledger(v)).toMatchObject({ items: 4, tasks: 2, charges: 2, total: 33600, events: 4, deliveries: 4, audit: 4 });
    }
    expect(t.first.slice(0, 10)).toBe(numbers[0]!.slice(0, 10));
  });

  it('a newly started application continues where the last one stopped', async () => {
    const [a, b] = await visits(2);
    const before = await start();
    const t = sameMoment();
    expect(numberOf(await pos(a!, key(), before))).toBe(t.first);
    await before.app.close();
    vi.mocked(Math.random).mockRestore(); // NestJS names its modules with it
    const after = await start();
    extra.push(after.app);
    holdRandom();
    expect(numberOf(await pos(b!, key(), after))).toBe(t.number(0, 551));
  });

  it.each([['guest', guest], ['POS', pos]] as const)('%s: a repeated request is the same order with the same number; another key is another order', async (_name, send) => {
    const [a] = await visits(1);
    const t = sameMoment();
    const k = key();
    const same = await Promise.all([send(a!, k), send(a!, k), send(a!, k)]);
    const again = await send(a!, k);
    expect([...same, again].map((x) => [x.status, x.body.id, numberOf(x)])).toEqual(Array(4).fill([201, again.body.id, t.first]));
    const once = await ledger(a!);
    expect(once.orders).toHaveLength(1);
    expect((await send(a!, k, one, 2)).body.error?.code).toBe('IDEMPOTENCY_CONFLICT');
    expect(await ledger(a!)).toEqual(once);
    const other = await send(a!, key());
    expect([other.status, numberOf(other), other.body.id === again.body.id]).toEqual([201, t.number(0, 551), false]);
    const accepted = send === pos;
    expect(await ledger(a!)).toMatchObject({ items: 2, tasks: accepted ? 2 : 0, charges: accepted ? 2 : 0, total: accepted ? 33600 : 0, events: 2, deliveries: 2, audit: 2 });
  });

  /** Fills numbers of the held second and, if asked, of the one after it with finished orders of an earlier visit. */
  const fill = (v: Visit, t: ReturnType<typeof sameMoment>, seconds: number) =>
    gate.query(
      `INSERT INTO orders (id, restaurant_id, session_id, display_number, source, submitted_by_staff_id, decision_status, updated_at)
       SELECT gen_random_uuid(), $1, $2, $3 || lpad(s::text, 2, '0') || '-' || n, 'POS', (SELECT id FROM users WHERE login = 'waiter@ramanam.demo'), 'REJECTED', now()
       FROM generate_series(0, $4::int - 1) s, generate_series(100, 999) n`,
      [restaurantId, v.id, t.first.slice(0, 8), seconds],
    );
  /** Another open transaction also holds this many of the stored numbers: still taken, but refused in one step instead of two. Trying hundreds takes seconds. */
  const alsoHold = async (v: Visit, count: number) => {
    await gate.query('BEGIN');
    const held = await gate.query(
      `SELECT pg_advisory_xact_lock($2, hashtext(restaurant_id || ':' || display_number)) FROM (SELECT * FROM orders WHERE session_id = $1 ORDER BY display_number LIMIT $3) o`,
      [v.id, 0x0d1f_0001, count],
    );
    expect(held.rowCount).toBe(count);
  };

  it('goes on into the next second when all 900 numbers of one are used', async () => {
    const [old, a] = await visits(2);
    const t = sameMoment();
    await fill(old!, t, 1);
    await alsoHold(old!, 600);
    const answer = await pos(a!);
    expect([answer.status, numberOf(answer)]).toEqual([201, t.number(1, 550)]);
  });

  it('says so, and stores nothing, when it finds no free number', async () => {
    const [old, a] = await visits(2);
    const t = sameMoment();
    await fill(old!, t, 2);
    await alsoHold(old!, 1800);
    const answer = await pos(a!);
    expect([answer.status, answer.body.error?.code]).toEqual([503, 'ORDER_NUMBER_UNAVAILABLE']);
    expect(await ledger(a!)).toEqual({ orders: [], items: 0, tasks: 0, charges: 0, total: 0, events: 0, deliveries: 0, audit: 0 });
    expect(await one.prisma.idempotencyRecord.count({ where: { operation: `staff.pos_orders.create:${a!.id}` } })).toBe(0);
  });

  it('keeps the format, and the database still refuses a duplicate from anywhere else', async () => {
    const [a] = await visits(1);
    const placed = [await guest(a!), await pos(a!)].map((x) => numberOf(x)!);
    for (const n of placed) expect(n).toMatch(FORMAT);
    const copy = one.prisma.$executeRaw`UPDATE orders SET display_number = ${placed[0]!} WHERE display_number = ${placed[1]!}`;
    await expect(copy).rejects.toThrow(/orders_restaurant_id_display_number_key|23505|Unique constraint/);
  });
});
