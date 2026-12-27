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
/**
 * What the outbox dispatcher writes on a row that already exists. It runs in the background and delivers earlier events
 * whenever it likes, so these columns say nothing about the request under test. A test below proves the list is exact.
 */
const DELIVERY_COLUMNS = [
  'status', 'attempts', 'next_attempt_at', 'lease_until', 'lease_owner', 'published_at', 'last_error', 'updated_at',
];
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

  /**
   * Everything a refused rotation must leave exactly as it was. Events are compared whole; their delivery rows without the
   * dispatcher's own bookkeeping, so a new, missing, replaced or re-linked event still shows.
   */
  async function everything() {
    const tables = [
      'restaurant_tables', 'dining_sessions', 'guest_credentials', 'guest_bootstraps', 'orders', 'order_items', 'kitchen_tasks',
      'service_requests', 'bills', 'bill_items', 'payments', 'receipts', 'audit_logs', 'operational_events', 'event_outbox',
    ];
    const out: Record<string, string> = {};
    for (const t of tables) {
      const row = t === 'event_outbox' ? `(to_jsonb(x) - '{${DELIVERY_COLUMNS.join()}}'::text[])` : 'x';
      const { rows } = await gate.query(
        `SELECT count(*) || ':' || md5(coalesce(string_agg(${row}::text, '|' ORDER BY ${row}::text), '')) AS h FROM ${t} x`,
      );
      out[t] = rows[0].h;
    }
    return out;
  }
  const changed = (a: Record<string, unknown>, b: Record<string, unknown>) =>
    Object.keys(b).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).sort();
  /** Runs with background delivery held back, so the test decides when the real dispatcher works. */
  async function deliveringByHand<T>(run: (dispatcher: OutboxDispatcherService) => Promise<T>): Promise<T> {
    const dispatcher = app.get(OutboxDispatcherService);
    await dispatcher.setPollingPaused(true);
    try {
      await dispatcher.dispatchPending(500, { allowWhilePaused: true });
      return await run(dispatcher);
    } finally {
      await dispatcher.setPollingPaused(false);
    }
  }
  /** The one event of a freshly opened visit, and its delivery row as stored. */
  async function openedEvent(visitId: string) {
    const { rows } = await gate.query(
      `SELECT e.id AS "eventId", o.id AS "outboxId", to_jsonb(o) AS delivery
       FROM operational_events e JOIN event_outbox o ON o.event_id = e.id WHERE e.aggregate_id = $1`,
      [visitId],
    );
    expect(rows).toHaveLength(1);
    return rows[0] as { eventId: string; outboxId: string; delivery: Record<string, unknown> };
  }
  const waiting = async () => {
    // Inside a transaction pg_stat_activity otherwise never shows connections opened since it was first read.
    await gate.query('SELECT pg_stat_clear_snapshot()');
    return Number((await gate.query(`SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`)).rows[0].count);
  };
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

  describe('M3-I-QR-02: rotation during an active visit (F-NEW-05)', () => {
    for (const status of ['OPEN', 'CLOSING'] as const) {
      it(`refuses while the visit is ${status} and changes nothing`, async () => {
        const table = await newTable();
        const visit = await openVisit(table);
        expect(visit.status).toBe(201);
        await prisma.diningSession.update({ where: { id: visit.body.id as string }, data: { status } });
        const fresh = await current(table.id); // the owner's page is up to date, so the version alone cannot help
        const before = await everything();
        const res = await rotate(fresh);
        expect(res.status).toBe(409);
        expect(res.body.error?.code).toBe('TABLE_HAS_ACTIVE_VISIT');
        expect(await everything()).toEqual(before);
        expect((await scan(table.qrIdentifier)).status).toBe(200);
      });
    }

    it('refuses even when the guest device of the visit has expired', async () => {
      const table = await newTable();
      const visit = await openVisit(table);
      await prisma.guestCredential.create({
        data: {
          restaurantId: visit.body.restaurantId as string, sessionId: visit.body.id as string, status: 'EXPIRED',
          tokenHash: `expired-${table.id}`, csrfTokenHash: 'x', correlationRef: 'DF-TEST',
          approvedAt: new Date(Date.now() - 9 * 3_600_000), expiresAt: new Date(Date.now() - 3_600_000),
        },
      });
      const before = await everything();
      const res = await rotate(await current(table.id));
      expect([res.status, res.body.error?.code]).toEqual([409, 'TABLE_HAS_ACTIVE_VISIT']);
      expect(await everything()).toEqual(before);
    });
  });

  describe('CP02-R-01: what the before and after comparison can see', () => {
    it('a refused rotation is unchanged even when the dispatcher delivers an earlier event in between', async () => {
      await deliveringByHand(async (dispatcher) => {
        const table = await newTable();
        const visit = await openVisit(table);
        const fresh = await current(table.id);
        const [before, event] = [await everything(), await openedEvent(visit.body.id as string)];
        expect((await rotate(fresh)).body.error?.code).toBe('TABLE_HAS_ACTIVE_VISIT');
        expect((await openedEvent(visit.body.id as string)).delivery, 'rotation itself touches no delivery row').toEqual(event.delivery);
        expect(await dispatcher.dispatchPending(500, { allowWhilePaused: true })).toEqual({ sent: 1, retried: 0, failed: 0 });
        expect((await openedEvent(visit.body.id as string)).delivery.status).toBe('SENT');
        expect(await everything()).toEqual(before);
      });
    });

    it('ignores exactly the columns the dispatcher writes, through claim, retry, lost lease, delivery and giving up', async () => {
      await deliveringByHand(async (dispatcher) => {
        const visits = [await openVisit(await newTable()), await openVisit(await newTable())].map((v) => v.body.id as string);
        const [first, second] = [await openedEvent(visits[0]!), await openedEvent(visits[1]!)];
        const due = (id: string, data: object) => prisma.eventOutbox.update({ where: { id }, data: { nextAttemptAt: new Date(0), ...data } });
        const claim = async () => void (await dispatcher.claimBatch(500));
        const steps: Array<[number, () => Promise<unknown>, string]> = [
          [0, claim, 'LEASED'],
          [0, () => dispatcher.markFailedAttempt(first.outboxId, 'OUTBOX_TRANSPORT_FAILED'), 'PENDING'],
          [0, () => due(first.outboxId, {}).then(claim), 'LEASED'],
          [0, () => prisma.eventOutbox.update({ where: { id: first.outboxId }, data: { leaseUntil: new Date(0) } }).then(() => dispatcher.reclaimExpiredLeases()), 'PENDING'],
          [0, claim, 'LEASED'],
          [0, () => dispatcher.markSent(first.outboxId), 'SENT'],
          [1, () => prisma.eventOutbox.update({ where: { id: second.outboxId }, data: { attempts: 4 } }), 'LEASED'],
          [1, () => dispatcher.markFailedAttempt(second.outboxId, 'OUTBOX_TRANSPORT_FAILED'), 'FAILED'],
        ];
        const before = await everything();
        const written = new Set<string>();
        for (const [visit, step, status] of steps) {
          const was = (await openedEvent(visits[visit]!)).delivery;
          await step();
          const is = (await openedEvent(visits[visit]!)).delivery;
          expect(is.status).toBe(status);
          changed(was, is).forEach((column) => written.add(column));
          expect(await everything(), status).toEqual(before);
        }
        expect([...written].sort()).toEqual([...DELIVERY_COLUMNS].sort());
      });
    });

    it('notices every kind of real change', async () => {
      const table = await newTable();
      const visit = (await openVisit(table)).body.id as string;
      const { eventId } = await openedEvent(visit);
      const copyEvent = `INSERT INTO operational_events
        SELECT (jsonb_populate_record(NULL::operational_events, to_jsonb(e) || jsonb_build_object('id', 'copy-' || e.id))).* FROM operational_events e WHERE e.id = '${eventId}'`;
      const copyDelivery = `INSERT INTO event_outbox
        SELECT (jsonb_populate_record(NULL::event_outbox, to_jsonb(o) || jsonb_build_object('id', 'copy-' || o.id, 'event_id', 'copy-' || o.event_id))).* FROM event_outbox o WHERE o.event_id = '${eventId}'`;
      const event = (set: string) => `UPDATE operational_events SET ${set} WHERE id = '${eventId}'`;
      const both = ['event_outbox', 'operational_events'];
      const changes: Array<[string, string[], string[]]> = [
        ['an added event', [copyEvent, copyDelivery], both],
        ['a deleted event', [`DELETE FROM operational_events WHERE id = '${eventId}'`], both],
        ['the same event replaced under another id, count unchanged', [copyEvent, copyDelivery, `DELETE FROM operational_events WHERE id = '${eventId}'`], both],
        ['a deleted delivery row', [`DELETE FROM event_outbox WHERE event_id = '${eventId}'`], ['event_outbox']],
        ['a delivery row replaced under another id', [`UPDATE event_outbox SET id = 'copy-' || id WHERE event_id = '${eventId}'`], ['event_outbox']],
        ['a delivery row linked to another event', [copyEvent, `UPDATE event_outbox SET event_id = 'copy-' || event_id WHERE event_id = '${eventId}'`], both],
        ['a changed creation time', [`UPDATE event_outbox SET created_at = created_at + interval '1 second' WHERE event_id = '${eventId}'`], ['event_outbox']],
        ['a changed payload', [event("payload = payload || '{\"guestCount\": 3}'")], ['operational_events']],
        ['a changed type', [event("event_type = 'session.closed'")], ['operational_events']],
        ['a changed subject', [event("aggregate_id = 'another'")], ['operational_events']],
        ['a changed version', [event('aggregate_version = aggregate_version + 1')], ['operational_events']],
        ['a changed actor', [event('actor_id = NULL')], ['operational_events']],
        ['a changed locator', [`UPDATE restaurant_tables SET qr_identifier = 'tbl_other' WHERE id = '${table.id}'`], ['restaurant_tables']],
        ['a changed table version', [`UPDATE restaurant_tables SET version = version + 1 WHERE id = '${table.id}'`], ['restaurant_tables']],
        ['a changed visit', [`UPDATE dining_sessions SET status = 'CLOSING' WHERE id = '${visit}'`], ['dining_sessions']],
        ['a changed bill', [`UPDATE bills SET version = version + 1 WHERE session_id = '${visit}'`], ['bills']],
        ['a deleted audit record', [`DELETE FROM audit_logs WHERE target_id = '${table.id}'`], ['audit_logs']],
      ];
      const before = await everything();
      for (const [name, statements, seenIn] of changes) {
        await gate.query('BEGIN');
        for (const statement of statements) expect((await gate.query(statement)).rowCount, name).toBeGreaterThan(0);
        expect(changed(before, await everything()), name).toEqual(seenIn);
        await gate.query('ROLLBACK');
      }
      expect(await everything()).toEqual(before);
    });
  });

  describe('M3-I-QR-03: rotation against opening a visit, both orders', () => {
    it('visit first: rotation is refused and the visit keeps its locator', async () => {
      const table = await newTable();
      const [opened, rotated] = await inOrder(table, () => openVisit(table), () => rotate(table));
      expect(opened!.status).toBe(201);
      expect([rotated!.status, rotated!.body.error?.code]).toEqual([409, 'TABLE_HAS_ACTIVE_VISIT']);
      const now = await current(table.id);
      expect([now.qrIdentifier, now.version], 'only opening the visit touched the table').toEqual([table.qrIdentifier, table.version + 1]);
      expect((await scan(table.qrIdentifier)).body.observedSessionId).toBe(opened!.body.id);
      expect(await prisma.auditLog.count({ where: { targetId: table.id, action: 'admin.table.qr_rotated' } })).toBe(0);
      expect(await prisma.diningSession.count({ where: { tableId: table.id } })).toBe(1);
      await openedEvent(opened!.body.id as string); // exactly one event, for the opening
    });

    it('rotation first: the visit opens on the new locator and the old one is dead', async () => {
      const table = await newTable();
      const [rotated, opened] = await inOrder(table, () => rotate(table), () => openVisit(table));
      expect([rotated!.status, opened!.status]).toEqual([200, 201]);
      const qr = rotated!.body.qrIdentifier as string;
      expect((await current(table.id)).qrIdentifier).toBe(qr);
      expect((await scan(table.qrIdentifier)).status).toBe(404);
      expect((await scan(qr)).body.observedSessionId).toBe(opened!.body.id);
      expect((await call('POST', '/guest/sessions/bootstrap', null, { qrId: table.qrIdentifier })).status).toBe(404);
      expect((await call('POST', '/guest/sessions/bootstrap', null, { qrId: qr })).status).toBe(200);
    });

    it('two rotations from the same page: one succeeds, with one audit record', async () => {
      const table = await newTable();
      const [first, second] = await inOrder(table, () => rotate(table), () => rotate(table));
      expect([first!.status, second!.status]).toEqual([200, 409]);
      expect(second!.body.error?.code).toBe('STALE_VERSION');
      expect((await current(table.id)).qrIdentifier).toBe(first!.body.qrIdentifier);
      expect(await prisma.auditLog.count({ where: { targetId: table.id, action: 'admin.table.qr_rotated' } })).toBe(1);
    });
  });

  describe('rotation when no visit is active', () => {
    it('gives a new locator, retires the old one and records who and why, but never the locator', async () => {
      const table = await newTable();
      const res = await rotate(table, owner, { reason: 'Sticker was stolen' });
      expect(res.status).toBe(200);
      expect(res.body.qrIdentifier).toMatch(/^tbl_[A-Za-z0-9_-]{16}$/);
      expect(res.body.qrIdentifier).not.toBe(table.qrIdentifier);
      expect((await scan(table.qrIdentifier)).status).toBe(404);
      expect((await scan(res.body.qrIdentifier as string)).body.tableNumber).toBe(table.tableNumber);
      const audit = await prisma.auditLog.findFirstOrThrow({ where: { targetId: table.id, action: 'admin.table.qr_rotated' } });
      expect(audit.details).toEqual({ tableNumber: table.tableNumber, reason: 'Sticker was stolen' });
      expect(JSON.stringify(audit)).not.toContain('tbl_');
    });

    it('is refused for everyone but the owner, and without the CSRF token', async () => {
      const table = await newTable();
      const others = await Promise.all(['manager', 'cashier', 'kitchen'].map(signIn));
      const before = await everything();
      for (const actor of [waiter, ...others]) expect((await rotate(table, actor)).status).toBe(403);
      expect((await rotate(table, null)).status).toBe(401);
      expect((await rotate(table, { cookie: 'df_guest_session=anything', csrf: 'x' })).status).toBe(401);
      expect((await rotate(table, { ...owner, csrf: '' })).status).toBe(403);
      expect((await call('POST', `/admin/tables/00000000-0000-4000-8000-000000000000/rotate-qr`, owner, { expectedVersion: 1 })).status).toBe(404);
      for (const reason of ['x', 'y'.repeat(201)]) expect((await rotate(table, owner, { reason })).status).toBe(400);
      expect(await everything()).toEqual(before);
    });
  });

  describe('M3-I-QR-01: locators and guest addresses', () => {
    it('gives each new table its own opaque locator and an address on the guest site', async () => {
      process.env.GUEST_PUBLIC_BASE_URL = 'https://guest.example.test/';
      const [a, b] = [await newTable(), await newTable()];
      expect(a.qrIdentifier).not.toBe(b.qrIdentifier);
      for (const t of [a, b]) {
        expect(t.qrIdentifier).toMatch(/^tbl_[A-Za-z0-9_-]{16}$/);
        expect(t.qrUrl).toBe(`https://guest.example.test/guest/table/${t.qrIdentifier}`);
        expect(t.qrIdentifier).not.toContain(t.tableNumber);
      }
      const cfg = await config();
      expect(cfg.guestAddress).toEqual({ baseUrl: 'https://guest.example.test', testOnly: true });
      expect(new Set(cfg.tables.map((t) => t.qrUrl)).size).toBe(cfg.tables.length);
      process.env.GUEST_PUBLIC_ADDRESS_PERMANENT = 'true';
      expect((await config()).guestAddress).toEqual({ baseUrl: 'https://guest.example.test', testOnly: false });
    });

    it('gives no address, rather than a guessed one, when none is configured', async () => {
      const table = await newTable();
      expect(table.qrUrl).toBeNull();
      const cfg = await config();
      expect(cfg.guestAddress).toBeNull();
      expect(cfg.tables.every((t) => t.qrUrl === null && t.qrPath === `/guest/table/${t.qrIdentifier}`)).toBe(true);
    });

    it('keeps the same locator through a visit, checkout, closure, cleaning and the next visit', async () => {
      const table = await newTable();
      for (const party of [1, 2]) {
        const visit = await openVisit(table);
        expect(visit.status, `party ${party}`).toBe(201);
        const id = visit.body.id as string;
        expect((await scan(table.qrIdentifier)).body.observedSessionId).toBe(id);
        await prisma.diningSession.update({ where: { id }, data: { status: 'CLOSING' } });
        expect((await scan(table.qrIdentifier)).status).toBe(200);
        await prisma.diningSession.update({ where: { id }, data: { status: 'OPEN' } });
        const { version } = await prisma.diningSession.findUniqueOrThrow({ where: { id } });
        expect((await call('POST', `/staff/sessions/${id}/close`, waiter, { departureConfirmed: true, expectedVersion: version })).status).toBe(200);
        expect((await scan(table.qrIdentifier)).body).toMatchObject({ tableStatus: 'CLEANING', hasActiveSession: false });
        expect((await call('POST', `/staff/tables/${table.id}/mark-clean`, waiter, { expectedVersion: (await current(table.id)).version })).status).toBe(200);
      }
      expect((await current(table.id)).qrIdentifier).toBe(table.qrIdentifier);
    });

    it('blocks a disabled table and restores the same locator when it is enabled again', async () => {
      const table = await newTable();
      const off = await call('PATCH', `/admin/tables/${table.id}`, owner, { active: false, expectedVersion: table.version });
      expect([off.status, (await scan(table.qrIdentifier)).status]).toEqual([200, 404]);
      const on = await call('PATCH', `/admin/tables/${table.id}`, owner, { active: true, expectedVersion: off.body.version });
      expect([on.status, on.body.qrIdentifier, (await scan(table.qrIdentifier)).status]).toEqual([200, table.qrIdentifier, 200]);
    });
  });

  describe('M3-I-QR-04: what a scan may reveal', () => {
    it('returns exactly the agreed public fields in every table state, and nothing private', async () => {
      const table = await newTable();
      const seen: string[] = [];
      const check = async () => {
        const res = await scan(table.qrIdentifier);
        expect(Object.keys(res.body).sort()).toEqual([
          'areaName', 'canBrowseMenu', 'hasActiveSession', 'observedSessionId', 'requiresReplacement', 'restaurantName',
          'restaurantTagline', 'sessionStatus', 'tableNumber', 'tableStatus', 'taxPolicy',
        ]);
        const menu = await call('GET', `/guest/menu?qrId=${table.qrIdentifier}`, null);
        expect(Object.keys(menu.body).sort()).toEqual(['categories', 'items', 'restaurantName', 'restaurantTagline', 'tableNumber']);
        seen.push(JSON.stringify([res.body, menu.body]));
      };
      await check();
      const visit = await openVisit(table);
      const sessionId = visit.body.id as string;
      const credential = await prisma.guestCredential.create({
        data: {
          restaurantId: visit.body.restaurantId as string, sessionId, status: 'APPROVED', tokenHash: `token-${table.id}`,
          csrfTokenHash: `csrf-${table.id}`, correlationRef: 'DF-PRIV', approvedAt: new Date(), expiresAt: new Date(Date.now() + 3_600_000),
        },
      });
      await check();
      await prisma.diningSession.update({ where: { id: sessionId }, data: { status: 'CLOSING' } });
      await check();
      const all = seen.join('\n');
      for (const secret of [credential.id, credential.tokenHash, credential.csrfTokenHash, 'DF-PRIV', visit.body.billId as string, table.id]) {
        expect(all).not.toContain(secret);
      }
    });
  });
});
