/** M3-I-QR-01 to 04: permanent table locators, guest addresses and safe rotation (F-NEW-05). */
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../../../app.module.js';
import { GlobalHttpExceptionFilter } from '../../../common/filters/http-exception.filter.js';
import { requestIdMiddleware } from '../../../common/middleware/request-id.middleware.js';
import { PrismaService } from '../../../database/prisma.service.js';
import { runDemoSeed } from '../../../database/seed.js';
import { assertSafeIntegrationTestDatabase } from '../../../database/test-db-guard.js';
import { AuthService } from '../../auth/auth.service.js';
import { OutboxDispatcherService } from '../../outbox/outbox.dispatcher.js';

const PASS = 'DineFlowDemo!2026';
type Actor = { cookie: string; csrf: string };
type Table = { id: string; tableNumber: string; qrIdentifier: string; qrPath: string; qrUrl: string | null; version: number };
type Answer = { status: number; body: { error?: { code: string }; [key: string]: unknown } };

describe('M3B CP02 table QR management (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let baseUrl: string;
  let owner: Actor;
  let waiter: Actor;
  /** A second connection that can hold a table row, so tests decide who goes first. */
  let gate: pg.Client;
  let nextTable = 0;

  beforeAll(async () => {
    if (!process.env.TEST_DATABASE_URL) throw new Error('TEST_DATABASE_URL must be set to a run-owned disposable database');
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(requestIdMiddleware);
    app.useGlobalFilters(new GlobalHttpExceptionFilter());
    await app.listen(0, '127.0.0.1');
    baseUrl = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}/api/v1`;
    prisma = moduleRef.get(PrismaService);
    await assertSafeIntegrationTestDatabase(prisma);
    const seedEnabled = process.env.DEMO_SEED_ENABLED;
    process.env.DEMO_SEED_ENABLED = 'true';
    try {
      await runDemoSeed(prisma, PASS);
    } finally {
      if (seedEnabled === undefined) delete process.env.DEMO_SEED_ENABLED;
      else process.env.DEMO_SEED_ENABLED = seedEnabled;
    }
    moduleRef.get(AuthService).resetRateLimiter();
    owner = await signIn('owner');
    waiter = await signIn('waiter');
    gate = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
    await gate.connect();
  }, 180_000);

  beforeEach(() => {
    delete process.env.GUEST_PUBLIC_BASE_URL;
    delete process.env.GUEST_PUBLIC_ADDRESS_PERMANENT;
  });
  afterEach(async () => {
    await gate.query('ROLLBACK');
  });
  afterAll(async () => {
    await gate?.end();
    await app?.close();
  });

  async function signIn(role: string): Promise<Actor> {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ login: `${role}@ramanam.demo`, password: PASS }),
    });
    expect(res.status).toBe(200);
    const cookies = res.headers.getSetCookie().map((c) => c.split(';')[0]!);
    return { cookie: cookies.join('; '), csrf: cookies.find((c) => c.startsWith('df_csrf='))!.slice(8) };
  }
  async function call(method: string, path: string, actor: Actor | null, body?: unknown): Promise<Answer> {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        ...(actor ? { cookie: actor.cookie, 'x-csrf-token': actor.csrf } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: res.status, body: (await res.json()) as Answer['body'] };
  }
  const config = async () => (await call('GET', '/admin/config', owner)).body as unknown as { tables: Table[]; guestAddress: unknown };
  const current = async (id: string) => (await config()).tables.find((t) => t.id === id)!;
  /** Every test gets its own table, so no test depends on another. */
  async function newTable(): Promise<Table> {
    const area = await prisma.diningArea.findFirstOrThrow({ where: { name: 'Main Hall' } });
    const res = await call('POST', '/admin/tables', owner, { areaId: area.id, tableNumber: `QR${++nextTable}`, capacity: 4 });
    expect(res.status).toBe(201);
    return res.body as unknown as Table;
  }
  async function openVisit(table: Table): Promise<Answer> {
    const { id } = await prisma.user.findFirstOrThrow({ where: { login: 'waiter@ramanam.demo' } });
    return call('POST', '/staff/sessions', waiter, { tableId: table.id, guestCount: 2, primaryWaiterId: id });
  }
  const rotate = (table: Table, actor: Actor | null = owner, extra: Record<string, unknown> = {}) =>
    call('POST', `/admin/tables/${table.id}/rotate-qr`, actor, { expectedVersion: table.version, ...extra });
  const scan = (qr: string) => call('GET', `/guest/tables/${qr}`, null);

  /** Everything a refused rotation must leave exactly as it was. */
  async function everything() {
    const tables = [
      'restaurant_tables', 'dining_sessions', 'guest_credentials', 'guest_bootstraps', 'orders', 'order_items', 'kitchen_tasks',
      'service_requests', 'bills', 'bill_items', 'payments', 'receipts', 'audit_logs', 'event_outbox',
    ];
    const out: Record<string, string> = {};
    for (const t of tables) {
      const { rows } = await gate.query(
        `SELECT count(*) || ':' || md5(coalesce(string_agg(x::text, '|' ORDER BY x::text), '')) AS h FROM ${t} x`,
      );
      out[t] = rows[0].h;
    }
    return out;
  }
  const waiting = async () =>
    Number((await gate.query(`SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`)).rows[0].count);
  /** Holds the table row, queues the requests strictly in the given order, then lets them through. */
  async function inOrder(table: Table, ...requests: Array<() => Promise<Answer>>): Promise<Answer[]> {
    await gate.query('BEGIN');
    await gate.query('SELECT id FROM restaurant_tables WHERE id = $1 FOR UPDATE', [table.id]);
    const answers: Array<Promise<Answer>> = [];
    for (const request of requests) {
      answers.push(request());
      await expect.poll(waiting, { timeout: 10_000, interval: 20 }).toBe(answers.length);
    }
    await gate.query('COMMIT');
    return Promise.all(answers);
  }

  it('CP02-R-01 with the snapshot helper as it was', async () => {
    const dispatcher = app.get(OutboxDispatcherService);
    const row = async (id: string) => (await gate.query('SELECT to_jsonb(o) AS r FROM event_outbox o JOIN operational_events e ON e.id = o.event_id WHERE e.aggregate_id = $1', [id])).rows[0].r as Record<string, unknown>;
    const moved = (a: Record<string, unknown>, b: Record<string, unknown>) => Object.keys(b).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
    await dispatcher.setPollingPaused(true);
    const table = await newTable();
    const visit = (await openVisit(table)).body.id as string;
    const fresh = await current(table.id);
    const [before, rowBefore] = [await everything(), await row(visit)];
    const refused = await rotate(fresh);
    const [between, rowBetween] = [await everything(), await row(visit)];
    const summary = await dispatcher.dispatchPending(500, { allowWhilePaused: true });
    const [after, rowAfter] = [await everything(), await row(visit)];
    await gate.query('BEGIN');
    await gate.query("UPDATE operational_events SET payload = '{\"tampered\": true}', event_type = 'session.closed' WHERE aggregate_id = $1", [visit]);
    const tampered = await everything();
    await gate.query('ROLLBACK');
    console.log('PROBE ' + JSON.stringify({ rotation: [refused.status, refused.body.error?.code], changedByRotation: moved(before, between), rowColumnsChangedByRotation: moved(rowBefore, rowBetween), dispatcher: summary, changedByDispatcher: moved(between, after), before: before.event_outbox, after: after.event_outbox, rowColumnsChangedByDispatcher: moved(rowBetween, rowAfter), values: Object.fromEntries(moved(rowBetween, rowAfter).map((k) => [k, [rowBetween[k], rowAfter[k]]])), allColumns: Object.keys(rowAfter), oldHelperNoticesChangedTypeAndPayload: moved(after, tampered).length > 0 }));
    await dispatcher.setPollingPaused(false);
    expect(after).toEqual(before);
  });
});
