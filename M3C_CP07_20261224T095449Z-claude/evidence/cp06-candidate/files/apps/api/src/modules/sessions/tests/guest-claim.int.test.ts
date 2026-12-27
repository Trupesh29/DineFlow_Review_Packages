/** M3-S03, S04, I-ACC-01 to 07 and 11: one browser claims an open visit by pressing Start Ordering. */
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
import { SessionsService } from '../sessions.service.js';

const PASS = 'DineFlowDemo!2026';
const ORIGIN = 'http://127.0.0.1:8080';
const HOUR = 3_600_000;
/** Written by the outbox dispatcher whenever it delivers an earlier event; proven exact in qr-management.int.test.ts. */
const DELIVERY_COLUMNS = ['status', 'attempts', 'next_attempt_at', 'lease_until', 'lease_owner', 'published_at', 'last_error', 'updated_at'];

type Staff = { cookie: string; csrf: string };
type Table = { id: string; qr: string; number: string };
type Answer = { status: number; body: { error?: { code: string; message: string; details?: Record<string, number> }; [key: string]: unknown }; cookies: string[]; cacheControl: string | null };
const sha = (raw: string) => createHash('sha256').update(raw).digest('hex');

/** A browser: it keeps its cookies as a real one does, and nothing else. */
class Browser {
  readonly jar = new Map<string, string>();
  constructor(private readonly base: () => string) {}
  get cookie() {
    return [...this.jar].map(([k, v]) => `${k}=${v}`).join('; ');
  }
  /** `keep: false` is an answer the browser never received. */
  async send(method: string, path: string, body?: unknown, options: { csrf?: string; headers?: Record<string, string>; keep?: boolean } = {}): Promise<Answer> {
    const res = await fetch(`${this.base()}${path}`, {
      method,
      headers: {
        'content-type': 'application/json', origin: ORIGIN,
        ...(this.jar.size ? { cookie: this.cookie } : {}),
        'x-csrf-token': options.csrf ?? this.jar.get('df_guest_csrf') ?? '',
        ...options.headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const cookies = res.headers.getSetCookie();
    if (options.keep !== false) {
      for (const c of cookies) {
        const [name, value] = c.split(';')[0]!.split('=') as [string, string];
        this.jar.set(name, value);
      }
    }
    return { status: res.status, body: (await res.json()) as Answer['body'], cookies, cacheControl: res.headers.get('cache-control') };
  }
  bootstrap(table: Table, visit: string) {
    return this.send('POST', '/guest/sessions/bootstrap', { qrId: table.qr, observedSessionId: visit });
  }
  claim(table: Table, visit: string, options: Parameters<Browser['send']>[3] = {}) {
    return this.send('POST', '/guest/sessions/claim', { qrId: table.qr, observedSessionId: visit }, options);
  }
  async start(table: Table, visit: string) {
    expect((await this.bootstrap(table, visit)).status).toBe(200);
    return this.claim(table, visit);
  }
}

describe('M3B CP03 direct guest claim (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let sessions: SessionsService;
  let base: string;
  let owner: Staff;
  let waiter: Staff;
  let cashier: Staff;
  let gate: pg.Client;
  /** Never in a transaction: inside one, pg_stat_activity does not show connections opened since it was first read. */
  let watcher: pg.Client;
  let dish: { id: string; pricingVersion: number };
  let nextTable = 0;
  const sockets: Socket[] = [];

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
    prisma = moduleRef.get(PrismaService);
    sessions = moduleRef.get(SessionsService);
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
    [owner, waiter, cashier] = [await signIn('owner'), await signIn('waiter'), await signIn('cashier')];
    dish = await prisma.menuItem.findFirstOrThrow({ where: { externalKey: 'ram-item-rasam' }, select: { id: true, pricingVersion: true } });
    gate = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
    await gate.connect();
    watcher = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
    await watcher.connect();
  }, 180_000);
  beforeEach(() => {
    sessions.resetRateLimiter();
    trustProxy(false);
  });
  afterEach(async () => {
    vi.useRealTimers();
    sockets.splice(0).forEach((s) => s.disconnect());
    await gate.query('ROLLBACK');
  });
  afterAll(async () => {
    await gate?.end();
    await watcher?.end();
    await app?.close();
  });

  const trustProxy = (value: false | string) =>
    (app.getHttpAdapter().getInstance() as { set: (k: string, v: unknown) => void }).set('trust proxy', value);
  const browser = () => new Browser(() => base);
  async function signIn(role: string): Promise<Staff> {
    const res = await fetch(`${base}/auth/login`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ login: `${role}@ramanam.demo`, password: PASS }),
    });
    const cookies = res.headers.getSetCookie().map((c) => c.split(';')[0]!);
    return { cookie: cookies.join('; '), csrf: cookies.find((c) => c.startsWith('df_csrf='))!.slice(8) };
  }
  async function staff(who: Staff, method: string, path: string, body?: unknown) {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: { 'content-type': 'application/json', cookie: who.cookie, 'x-csrf-token': who.csrf, 'idempotency-key': randomBytes(12).toString('hex') },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: res.status, body: (await res.json()) as Record<string, unknown> & { error?: { code: string } } };
  }
  async function newTable(): Promise<Table> {
    const area = await prisma.diningArea.findFirstOrThrow({ where: { name: 'Main Hall' } });
    const number = `CL${++nextTable}`;
    const res = await staff(owner, 'POST', '/admin/tables', { areaId: area.id, tableNumber: number, capacity: 4 });
    expect(res.status).toBe(201);
    return { id: res.body.id as string, qr: res.body.qrIdentifier as string, number };
  }
  async function open(table: Table): Promise<string> {
    const { id } = await prisma.user.findFirstOrThrow({ where: { login: 'waiter@ramanam.demo' } });
    const res = await staff(waiter, 'POST', '/staff/sessions', { tableId: table.id, guestCount: 2, primaryWaiterId: id });
    expect(res.status).toBe(201);
    return res.body.id as string;
  }
  async function openTable() {
    const table = await newTable();
    return { table, visit: await open(table) };
  }
  const close = async (visit: string) =>
    staff(waiter, 'POST', `/staff/sessions/${visit}/close`, {
      departureConfirmed: true, expectedVersion: (await prisma.diningSession.findUniqueOrThrow({ where: { id: visit } })).version,
    });
  const credentials = (visit: string) => prisma.guestCredential.findMany({ where: { sessionId: visit }, orderBy: { createdAt: 'asc' } });
  const order = (b: Browser, table: Table, visit: string) =>
    b.send('POST', '/guest/orders', { qrId: table.qr, observedSessionId: visit, items: [{ menuItemId: dish.id, quantity: 1, expectedPricingVersion: dish.pricingVersion }] }, { headers: { 'idempotency-key': randomBytes(12).toString('hex') } });
  const PRIVATE = ['/guest/session', '/guest/orders', '/guest/bill', '/guest/receipt', '/guest/service-requests'];

  /** Everything a refused claim must leave exactly as it was. */
  async function everything() {
    const out: Record<string, string> = {};
    for (const t of [
      'restaurant_tables', 'dining_sessions', 'guest_credentials', 'guest_bootstraps', 'waiter_assignments', 'orders', 'order_items', 'kitchen_tasks',
      'service_requests', 'bills', 'bill_items', 'payments', 'receipts', 'idempotency_records', 'audit_logs', 'operational_events', 'event_outbox',
    ]) {
      const row = t === 'event_outbox' ? `(to_jsonb(x) - '{${DELIVERY_COLUMNS.join()}}'::text[])` : 'x';
      const { rows } = await gate.query(`SELECT count(*) || ':' || md5(coalesce(string_agg(${row}::text, '|' ORDER BY ${row}::text), '')) AS h FROM ${t} x`);
      out[t] = rows[0].h;
    }
    return out;
  }
  const changed = (a: Record<string, string>, b: Record<string, string>) => Object.keys(b).filter((k) => a[k] !== b[k]).sort();
  async function refused(attempt: () => Promise<Answer>, status: number, code: string) {
    const before = await everything();
    const res = await attempt();
    expect([res.status, res.body.error?.code]).toEqual([status, code]);
    expect(res.cookies, 'a refusal sets no cookie').toEqual([]);
    expect(changed(before, await everything()), 'a refusal writes nothing').toEqual([]);
    return res;
  }
  const waiting = async () =>
    Number((await watcher.query(`SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`)).rows[0].count);
  /** Holds the visit row, queues the requests strictly in the given order, then lets them through. */
  async function inOrder<T>(visit: string, ...requests: Array<() => Promise<T>>): Promise<T[]> {
    await gate.query('BEGIN');
    await gate.query('SELECT id FROM dining_sessions WHERE id = $1 FOR UPDATE', [visit]);
    const answers: Array<Promise<T>> = [];
    for (const request of requests) {
      answers.push(request());
      await expect.poll(waiting, { timeout: 10_000, interval: 20 }).toBe(answers.length);
    }
    await gate.query('COMMIT');
    return Promise.all(answers);
  }
  /** 'ready' when the server lets this browser into its private room, 'refused' when it is cut off. */
  function connect(b: Browser): Promise<{ outcome: 'ready' | 'refused'; socket: Socket }> {
    const socket = io(new URL(base).origin, {
      path: '/socket.io', transports: ['websocket'], reconnection: false, forceNew: true, extraHeaders: { cookie: b.cookie, origin: ORIGIN },
    });
    sockets.push(socket);
    return new Promise((done) => {
      socket.once('df:ready', () => done({ outcome: 'ready', socket }));
      socket.once('disconnect', () => done({ outcome: 'refused', socket }));
      socket.once('connect_error', () => done({ outcome: 'refused', socket }));
    });
  }

  describe('a successful claim', () => {
    it('gives the pressing browser access, and records exactly one credential, audit entry and event', async () => {
      const { table, visit } = await openTable();
      const guest = browser();
      const boot = await guest.bootstrap(table, visit);
      const before = await everything();
      const res = await guest.claim(table, visit);
      expect(res.status).toBe(200);
      expect(Object.keys(res.body).sort()).toEqual(['csrfToken', 'expiresAt', 'observedSessionId', 'sessionStatus', 'status']);
      expect(res.body).toMatchObject({ status: 'APPROVED', sessionStatus: 'OPEN', observedSessionId: visit });
      expect(res.cacheControl).toContain('no-store');

      const token = guest.jar.get('df_guest_session')!;
      expect(res.cookies.find((c) => c.startsWith('df_guest_session='))).toMatch(/HttpOnly/i);
      expect(res.cookies.every((c) => /SameSite=Lax/i.test(c) && /Path=\//.test(c))).toBe(true);
      expect(JSON.stringify(res.body)).not.toContain(token);

      const [cred, ...more] = await credentials(visit);
      expect(more).toEqual([]);
      expect(cred).toMatchObject({ status: 'APPROVED', isReplacement: false, approvedByUserId: null, revokedAt: null, tokenHash: sha(token), csrfTokenHash: sha(res.body.csrfToken as string) });
      expect(cred!.expiresAt.getTime() - cred!.approvedAt!.getTime()).toBe(8 * HOUR);
      expect(cred!.bootstrapId).toBe((await prisma.guestBootstrap.findFirstOrThrow({ where: { sessionId: visit } })).id);

      expect(changed(before, await everything())).toEqual(['audit_logs', 'event_outbox', 'guest_credentials', 'operational_events']);
      const audit = await prisma.auditLog.findMany({ where: { targetId: cred!.id } });
      expect(audit.map((a) => [a.action, a.actorType, a.actorId, a.details])).toEqual([['guest.device.claimed', 'GUEST', cred!.id, { sessionId: visit }]]);
      const events = await prisma.operationalEvent.findMany({ where: { aggregateId: cred!.id }, include: { outbox: true } });
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({ eventType: 'guest.approved', aggregateType: 'guestCredential', aggregateVersion: 1, payload: { sessionId: visit }, actorType: 'GUEST', actorId: cred!.id });
      expect(events[0]!.outbox).not.toBeNull();
      const written = JSON.stringify([audit, events]);
      for (const secret of [token, res.body.csrfToken as string, boot.body.csrfToken as string, guest.jar.get('df_guest_bootstrap')!, cred!.tokenHash, table.qr]) {
        expect(written).not.toContain(secret);
      }
    });

    it('needs no waiter, but every guest order still does, and staff POS works beside it', async () => {
      const { table, visit } = await openTable();
      const guest = browser();
      expect((await guest.start(table, visit)).status).toBe(200);
      const sent = await order(guest, table, visit);
      expect([sent.status, sent.body.decisionStatus]).toEqual([201, 'PENDING']);
      const tasks = () => prisma.kitchenTask.count({ where: { orderItem: { order: { sessionId: visit } } } });
      expect(await tasks()).toBe(0);
      const accepted = await staff(waiter, 'POST', `/staff/orders/${sent.body.id}/accept`, { expectedVersion: sent.body.version });
      expect([accepted.status, accepted.body.decisionStatus]).toEqual([200, 'ACCEPTED']);
      expect(await tasks()).toBe(1);
      const pos = await staff(waiter, 'POST', `/staff/sessions/${visit}/pos-orders`, { items: [{ menuItemId: dish.id, quantity: 1, expectedPricingVersion: dish.pricingVersion }] });
      expect(pos.status).toBe(201);
      expect(((await guest.send('GET', '/guest/orders')).body.orders as unknown[]).length).toBe(2);
      // Two Rasam at 16000 paise with 2.5% + 2.5%: 32000 + 800 + 800.
      expect((await prisma.bill.findFirstOrThrow({ where: { sessionId: visit } })).totalMinor).toBe(33600n);
    });

    it('scanning, reading the menu and bootstrapping never claim anything', async () => {
      const { table, visit } = await openTable();
      const guest = browser();
      await guest.send('GET', `/guest/tables/${table.qr}`);
      await guest.send('GET', `/guest/menu?qrId=${table.qr}`);
      await guest.bootstrap(table, visit);
      expect(await credentials(visit)).toEqual([]);
      for (const path of PRIVATE) expect((await guest.send('GET', path)).status, path).toBe(401);
    });
  });

  describe('M3-S03: only one browser per visit', () => {
    it('the first of two wins, in whichever order they arrive', async () => {
      for (const reversed of [false, true]) {
        const { table, visit } = await openTable();
        const pair = [browser(), browser()];
        for (const b of pair) await b.bootstrap(table, visit);
        const [first, second] = reversed ? [pair[1]!, pair[0]!] : [pair[0]!, pair[1]!];
        const [won, lost] = await inOrder(visit, () => first.claim(table, visit), () => second.claim(table, visit));
        expect([won!.status, lost!.status, lost!.body.error?.code]).toEqual([200, 409, 'TABLE_ALREADY_CLAIMED']);
        expect(lost!.cookies).toEqual([]);
        const rows = await credentials(visit);
        expect(rows.map((c) => [c.status, c.tokenHash])).toEqual([['APPROVED', sha(first.jar.get('df_guest_session')!)]]);
      }
    });

    it('one of ten wins and nothing is left behind by the others', async () => {
      const { table, visit } = await openTable();
      const crowd = Array.from({ length: 10 }, browser);
      for (const b of crowd) await b.bootstrap(table, visit);
      const answers = await Promise.all(crowd.map((b) => b.claim(table, visit)));
      expect(answers.map((a) => a.status).sort()).toEqual([200, ...Array(9).fill(409)]);
      expect(new Set(answers.filter((a) => a.status === 409).map((a) => a.body.error?.code))).toEqual(new Set(['TABLE_ALREADY_CLAIMED']));
      const rows = await credentials(visit);
      expect(rows).toHaveLength(1);
      expect(await prisma.auditLog.count({ where: { action: 'guest.device.claimed', details: { path: ['sessionId'], equals: visit } } })).toBe(1);
      expect(await prisma.operationalEvent.count({ where: { eventType: 'guest.approved', aggregateId: rows[0]!.id } })).toBe(1);
    });

    it('M3-I-ACC-01: the database refuses a second holder even without the service, and the service turns that into a plain 409', async () => {
      const { table, visit } = await openTable();
      await browser().start(table, visit);
      const [row] = await credentials(visit);
      const insert = `INSERT INTO guest_credentials SELECT (jsonb_populate_record(NULL::guest_credentials, to_jsonb(c) || '{"id":"second","token_hash":"second"}')).* FROM guest_credentials c WHERE id = '${row!.id}'`;
      await expect(gate.query(insert)).rejects.toMatchObject({ code: '23505', constraint: 'one_approved_credential_per_session' });

      // A row the service cannot see until its own insert collides with it.
      const other = await openTable();
      const guest = browser();
      await guest.bootstrap(other.table, other.visit);
      await gate.query('BEGIN');
      await gate.query(insert.replace("'{\"id\":\"second\",\"token_hash\":\"second\"}'", `'{"id":"hidden","token_hash":"hidden","session_id":"${other.visit}","bootstrap_id":null}'`));
      const answer = guest.claim(other.table, other.visit);
      await expect.poll(waiting, { timeout: 10_000, interval: 20 }).toBe(1);
      await gate.query('COMMIT');
      const res = await answer;
      expect([res.status, res.body.error?.code, res.cookies]).toEqual([409, 'TABLE_ALREADY_CLAIMED', []]);
      expect((await credentials(other.visit)).map((c) => c.id)).toEqual(['hidden']);
      expect(await prisma.auditLog.count({ where: { action: 'guest.device.claimed', details: { path: ['sessionId'], equals: other.visit } } })).toBe(0);
    });

    it('the losing browser keeps the menu and nothing else, over HTTP and over the socket', async () => {
      const { table, visit } = await openTable();
      const [holder, other] = [browser(), browser()];
      await holder.start(table, visit);
      await order(holder, table, visit);
      const lost = await other.start(table, visit);
      expect(lost.body.error?.message).not.toMatch(/expired|DF-|\d{2}:\d{2}/);
      expect((await other.send('GET', `/guest/menu?qrId=${table.qr}`)).status).toBe(200);
      for (const path of PRIVATE) {
        expect((await other.send('GET', path)).status, path).toBe(401);
        expect((await holder.send('GET', path)).status, path).toBe(path === '/guest/receipt' ? 404 : 200);
      }
      expect((await order(other, table, visit)).status).toBe(401);
      expect((await connect(holder)).outcome).toBe('ready');
      expect((await connect(other)).outcome).toBe('refused');
      const seen = await other.send('GET', `/guest/tables/${table.qr}`);
      expect(seen.body.requiresReplacement).toBe(true);
      expect(JSON.stringify(seen.body)).not.toContain((await credentials(visit))[0]!.id);
    });
  });

  describe('the same browser', () => {
    it('M3-I-ACC-02: repeats a claim whose answer was lost, without a second credential', async () => {
      const { table, visit } = await openTable();
      const guest = browser();
      await guest.bootstrap(table, visit);
      const unseen = await guest.claim(table, visit, { keep: false });
      expect(unseen.status).toBe(200);
      const lostToken = unseen.cookies.find((c) => c.startsWith('df_guest_session='))!.split(';')[0]!;
      const [before] = await credentials(visit);
      const again = await guest.claim(table, visit);
      expect([again.status, again.body.expiresAt]).toEqual([200, unseen.body.expiresAt]);
      const rows = await credentials(visit);
      expect(rows.map((c) => c.id)).toEqual([before!.id]);
      expect(rows[0]!.recoveryExpiresAt).toEqual(before!.recoveryExpiresAt); // repeating does not extend the window
      expect((await guest.send('GET', '/guest/session')).body.status).toBe('APPROVED');
      expect((await fetch(`${base}/guest/session`, { headers: { cookie: lostToken } })).status).toBe(401);
      expect(await prisma.operationalEvent.count({ where: { eventType: 'guest.approved', aggregateId: before!.id } })).toBe(1);
    });

    it('cannot repeat it after five minutes: only staff can help then', async () => {
      const { table, visit } = await openTable();
      const guest = browser();
      await guest.bootstrap(table, visit);
      await guest.claim(table, visit, { keep: false });
      await prisma.guestCredential.updateMany({ where: { sessionId: visit }, data: { recoveryExpiresAt: new Date(Date.now() - 1000) } });
      await refused(() => guest.claim(table, visit), 409, 'TABLE_ALREADY_CLAIMED');
    });

    it('two tabs pressing at once end with one credential that works', async () => {
      const { table, visit } = await openTable();
      const guest = browser();
      await guest.bootstrap(table, visit);
      const [a, b] = await inOrder(visit, () => guest.claim(table, visit), () => guest.claim(table, visit));
      expect([a!.status, b!.status]).toEqual([200, 200]);
      expect(await credentials(visit)).toHaveLength(1);
    });

    it('gets working access back when another tab replaced its bootstrap, by showing the credential it holds', async () => {
      const { table, visit } = await openTable();
      const guest = browser();
      await guest.start(table, visit);
      const [before] = await credentials(visit);
      await guest.bootstrap(table, visit); // the second tab: this also overwrites the readable CSRF cookie
      expect((await order(guest, table, visit)).body.error?.code).toBe('CSRF_INVALID');
      const again = await guest.claim(table, visit);
      expect([again.status, again.body.expiresAt]).toEqual([200, before!.expiresAt.toISOString()]);
      const rows = await credentials(visit);
      expect(rows.map((c) => c.id)).toEqual([before!.id]);
      // The first tab may have reads under way with this token: they must not be refused. Only the CSRF value is new.
      expect([rows[0]!.tokenHash, sha(guest.jar.get('df_guest_session')!)]).toEqual([before!.tokenHash, before!.tokenHash]);
      expect(rows[0]!.csrfTokenHash).not.toBe(before!.csrfTokenHash);
      expect((await order(guest, table, visit)).status).toBe(201);
    });

    it('stays signed in across refreshes and is not affected by others trying', async () => {
      const { table, visit } = await openTable();
      const guest = browser();
      await guest.start(table, visit);
      for (let i = 0; i < 3; i++) {
        await browser().start(table, visit);
        expect((await guest.send('GET', '/guest/session')).body).toMatchObject({ status: 'APPROVED', observedSessionId: visit });
      }
    });
  });

  describe('M3-I-ACC-03: only the visit the page shows, and only while it is open', () => {
    it('refuses during checkout, after closing, before opening and for the previous party', async () => {
      const { table, visit } = await openTable();
      const guest = browser();
      await guest.bootstrap(table, visit);
      await prisma.diningSession.update({ where: { id: visit }, data: { status: 'CLOSING' } });
      await refused(() => guest.claim(table, visit), 409, 'SESSION_NOT_OPEN');
      await prisma.diningSession.update({ where: { id: visit }, data: { status: 'OPEN' } });
      expect((await close(visit)).status).toBe(200);
      await refused(() => guest.claim(table, visit), 409, 'SESSION_NOT_OPEN');

      const { version } = await prisma.restaurantTable.findUniqueOrThrow({ where: { id: table.id } });
      expect((await staff(waiter, 'POST', `/staff/tables/${table.id}/mark-clean`, { expectedVersion: version })).status).toBe(200);
      expect((await guest.bootstrap(table, visit)).body.error?.code).toBe('SESSION_NOT_OPEN');
      const next = await open(table);
      await refused(() => guest.claim(table, next), 409, 'STALE_VISIT_CONTEXT'); // an old bootstrap cannot be aimed at the next party
      await refused(() => guest.claim(table, visit), 409, 'SESSION_NOT_OPEN');
      expect(await credentials(next)).toEqual([]);
    });

    it('refuses an unknown, disabled or foreign table code', async () => {
      const { table, visit } = await openTable();
      const elsewhere = await openTable();
      const guest = browser();
      await guest.bootstrap(table, visit);
      await refused(() => guest.claim({ ...table, qr: 'tbl_unknown' }, visit), 404, 'INVALID_QR');
      await refused(() => guest.claim(elsewhere.table, visit), 409, 'STALE_VISIT_CONTEXT');
      await prisma.restaurantTable.update({ where: { id: table.id }, data: { active: false } });
      await refused(() => guest.claim(table, visit), 404, 'INVALID_QR');
    });

    it('keeps the table code fixed while claimed', async () => {
      const { table, visit } = await openTable();
      await browser().start(table, visit);
      const { version } = await prisma.restaurantTable.findUniqueOrThrow({ where: { id: table.id } });
      expect((await staff(owner, 'POST', `/admin/tables/${table.id}/rotate-qr`, { expectedVersion: version })).body.error?.code).toBe('TABLE_HAS_ACTIVE_VISIT');
    });
  });

  describe('M3-I-ACC-04: forged and incomplete requests', () => {
    it('refuses them all and writes nothing', async () => {
      const { table, visit } = await openTable();
      const guest = browser();
      const boot = await guest.bootstrap(table, visit);
      const csrf = boot.body.csrfToken as string;
      const stranger = browser();
      await refused(() => stranger.claim(table, visit, { csrf }), 401, 'BOOTSTRAP_REQUIRED');
      stranger.jar.set('df_guest_bootstrap', randomBytes(32).toString('base64url'));
      await refused(() => stranger.claim(table, visit, { csrf }), 401, 'BOOTSTRAP_EXPIRED');
      const second = browser();
      await second.bootstrap(table, visit);
      await refused(() => second.claim(table, visit, { csrf }), 403, 'CSRF_INVALID'); // another browser's token
      await refused(() => guest.claim(table, visit, { csrf: '' }), 403, 'CSRF_INVALID');
      await refused(() => guest.claim(table, visit, { headers: { origin: 'https://evil.example' } }), 403, 'UNTRUSTED_ORIGIN');
      const bad: unknown[] = [{}, { qrId: table.qr }, { qrId: table.qr, observedSessionId: 'x' }, { qrId: '', observedSessionId: visit }, { qrId: table.qr, observedSessionId: visit, tableId: table.id }];
      for (const body of bad) await refused(() => guest.send('POST', '/guest/sessions/claim', body), 400, 'VALIDATION_ERROR');
      for (const data of [{ expiresAt: new Date(Date.now() - 1000) }, { expiresAt: new Date(Date.now() + HOUR), revokedAt: new Date() }]) {
        await prisma.guestBootstrap.updateMany({ where: { tokenHash: sha(guest.jar.get('df_guest_bootstrap')!) }, data });
        await refused(() => guest.claim(table, visit), 401, 'BOOTSTRAP_EXPIRED');
      }
      expect(await credentials(visit)).toEqual([]);
    });

    it('re-reads the bootstrap once it is its turn', async () => {
      const { table, visit } = await openTable();
      const guest = browser();
      await guest.bootstrap(table, visit);
      await gate.query('BEGIN');
      await gate.query('SELECT id FROM dining_sessions WHERE id = $1 FOR UPDATE', [visit]);
      const answer = guest.claim(table, visit);
      await expect.poll(waiting, { timeout: 10_000, interval: 20 }).toBe(1);
      await gate.query('UPDATE guest_bootstraps SET revoked_at = now() WHERE session_id = $1', [visit]);
      await gate.query('COMMIT');
      expect((await answer).body.error?.code).toBe('BOOTSTRAP_EXPIRED');
      expect(await credentials(visit)).toEqual([]);
    });
  });

  describe('M3-S04: claim against closing the visit', () => {
    it('claim first: closing ends the access at once, on the socket too', async () => {
      const { table, visit } = await openTable();
      const guest = browser();
      await guest.bootstrap(table, visit);
      const [claimed, closed] = await inOrder<{ status: number }>(visit, () => guest.claim(table, visit), () => close(visit));
      expect([claimed!.status, closed!.status]).toEqual([200, 200]);
      expect((await credentials(visit)).map((c) => c.status)).toEqual(['REVOKED']);
      for (const path of PRIVATE) expect((await guest.send('GET', path)).status, path).toBe(401);
      expect((await connect(guest)).outcome).toBe('refused');
      await refused(() => guest.claim(table, visit), 401, 'BOOTSTRAP_EXPIRED');
    });

    it('closing first: the claim is refused and leaves no credential', async () => {
      const { table, visit } = await openTable();
      const guest = browser();
      await guest.bootstrap(table, visit);
      const [closed, claimed] = await inOrder<{ status: number; body: { error?: { code: string } } }>(visit, () => close(visit), () => guest.claim(table, visit));
      expect([closed!.status, claimed!.status, claimed!.body.error?.code]).toEqual([200, 409, 'SESSION_NOT_OPEN']);
      expect(await credentials(visit)).toEqual([]);
    });
  });

  describe('M3-I-ACC-07: an expired device keeps its place until staff release it', () => {
    it.each(['noticed', 'not yet noticed'])('refuses everyone, the same browser included (expiry %s)', async (how) => {
      const { table, visit } = await openTable();
      const guest = browser();
      const csrf = (await guest.bootstrap(table, visit)).body.csrfToken as string;
      expect((await guest.claim(table, visit)).status).toBe(200);
      await prisma.guestCredential.updateMany({ where: { sessionId: visit }, data: { expiresAt: new Date(Date.now() - 1000) } });
      if (how === 'noticed') expect((await guest.send('GET', '/guest/session')).status).toBe(401);
      const other = browser();
      await other.bootstrap(table, visit);
      await refused(() => other.claim(table, visit), 409, 'TABLE_ALREADY_CLAIMED');
      await refused(() => guest.claim(table, visit, { csrf }), 409, 'TABLE_ALREADY_CLAIMED');
      expect((await other.send('GET', `/guest/tables/${table.qr}`)).body.requiresReplacement).toBe(true);

      const [holder] = await credentials(visit);
      const release = await staff(waiter, 'POST', `/staff/sessions/${visit}/revoke-guest`, { credentialId: holder!.id, reason: 'Guest changed phone', expectedVersion: holder!.version });
      expect(release.status).toBe(200);
      expect((await other.send('GET', `/guest/tables/${table.qr}`)).body.requiresReplacement).toBe(false);
      await refused(() => guest.claim(table, visit), 401, 'BOOTSTRAP_EXPIRED'); // the released bootstrap is dead
      expect((await other.claim(table, visit)).status).toBe(200);
      expect((await credentials(visit)).map((c) => c.status)).toEqual(['REVOKED', 'APPROVED']);
    });
  });

  describe('M3-I-ACC-05 and 06: the retired first-order admission beside direct claims', () => {
    const firstOrder = (b: Browser, table: Table, visit: string, key: string) =>
      b.send('POST', '/guest/orders/initial', { qrId: table.qr, observedSessionId: visit, items: [{ menuItemId: dish.id, quantity: 1, expectedPricingVersion: dish.pricingVersion }] }, { headers: { 'idempotency-key': key } });

    it('is closed for every visit, claimed or not, also after expiry and release', async () => {
      const { table, visit } = await openTable();
      const other = browser();
      await other.bootstrap(table, visit);
      await refused(() => firstOrder(other, table, visit, 'k0'), 410, 'CLAIM_REQUIRED');
      await browser().start(table, visit);
      const [holder] = await credentials(visit);
      await refused(() => firstOrder(other, table, visit, 'k1'), 410, 'CLAIM_REQUIRED');
      await prisma.guestCredential.update({ where: { id: holder!.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
      await refused(() => firstOrder(other, table, visit, 'k2'), 410, 'CLAIM_REQUIRED');
      await staff(waiter, 'POST', `/staff/sessions/${visit}/revoke-guest`, { credentialId: holder!.id, reason: 'Guest left', expectedVersion: holder!.version });
      await refused(() => firstOrder(other, table, visit, 'k3'), 410, 'CLAIM_REQUIRED');
    });

    it('never turns an unverified credential into access, repeats no stored answer, and its check still works after a claim', async () => {
      const { table, visit } = await openTable();
      const [old, guest] = [browser(), browser()];
      await old.bootstrap(table, visit);
      const bootCsrf = old.jar.get('df_guest_csrf')!;
      const first = await historicalFirstOrder(prisma, sessions, {
        bootstrapCookie: `df_guest_bootstrap=${old.jar.get('df_guest_bootstrap')}`,
        dishes: [{ menuItemId: dish.id, quantity: 1 }],
        idempotencyKey: 'inflight',
      });
      old.jar.set('df_guest_session', first.cookie.split('=')[1]!);
      old.jar.set('df_guest_csrf', first.csrf);
      expect((await guest.start(table, visit)).status).toBe(200);
      expect((await credentials(visit)).map((c) => c.status)).toEqual(['PROVISIONAL', 'APPROVED']);
      expect((await old.send('GET', '/guest/session')).body.status).toBe('PROVISIONAL');
      await refused(() => old.send('POST', '/guest/session/promote', {}), 410, 'CLAIM_REQUIRED');
      expect((await old.send('GET', '/guest/bill')).status).toBe(403);
      const body = { qrId: table.qr, observedSessionId: visit, items: [{ menuItemId: dish.id, quantity: 1, expectedPricingVersion: dish.pricingVersion }] };
      await refused(() => old.send('POST', '/guest/orders/initial', body, { csrf: bootCsrf, headers: { 'idempotency-key': 'inflight' } }), 410, 'CLAIM_REQUIRED');
      const check = await old.send('POST', '/guest/orders/initial/reconcile', { observedSessionId: visit }, { csrf: bootCsrf, headers: { 'idempotency-key': 'inflight' } });
      expect([check.body.outcome, (check.body.order as { id: string }).id]).toEqual(['COMMITTED', first.orderId]);
      const never = await old.send('POST', '/guest/orders/initial/reconcile', { observedSessionId: visit }, { csrf: bootCsrf, headers: { 'idempotency-key': 'never-sent' } });
      expect(never.body.outcome).toBe('NOT_COMMITTED');
    });
  });

  describe('M3-I-ACC-11: limits (D-11: 40 a minute per address, 10 a minute per table)', () => {
    type Target = { table: Table; visit: string };
    /** One new browser per claim, each with its own bootstrap, stored directly because bootstrapping has a limit of its own. */
    async function newcomers(targets: Target[]) {
      const { restaurantId } = await prisma.restaurantTable.findFirstOrThrow();
      const made = targets.map((target) => ({ target, token: randomBytes(16).toString('hex'), csrf: randomBytes(16).toString('hex') }));
      await prisma.guestBootstrap.createMany({
        data: made.map((m) => ({ restaurantId, sessionId: m.target.visit, tokenHash: sha(m.token), csrfTokenHash: sha(m.csrf), expiresAt: new Date(Date.now() + HOUR) })),
      });
      return made.map((m) => (ip: string) => {
        const b = browser();
        b.jar.set('df_guest_bootstrap', m.token);
        return b.claim(m.target.table, m.target.visit, { csrf: m.csrf, headers: { 'x-forwarded-for': ip } });
      });
    }
    /** One after another, so that the order of the answers means something. */
    async function claims(n: number, target: Target, ip: string) {
      const out: Answer[] = [];
      for (const go of await newcomers(Array<Target>(n).fill(target))) out.push(await go(ip));
      return out;
    }
    /** All at once, spread over the tables. */
    const flood = async (n: number, targets: Target[], ip: (i: number) => string) =>
      Promise.all((await newcomers(Array.from({ length: n }, (_, i) => targets[i % targets.length]!))).map((go, i) => go(ip(i))));
    const openTables = (n: number) => Promise.all(Array.from({ length: n }, openTable));

    it('allows ten attempts on one table, then asks to wait, without touching other tables or staff', async () => {
      const [one, two] = [await openTable(), await openTable()];
      const answers = await claims(11, one, '203.0.113.1');
      expect(answers.map((a) => a.status)).toEqual([200, ...Array(9).fill(409), 429]);
      const limited = answers[10]!;
      expect(limited.body.error?.code).toBe('RATE_LIMITED');
      expect(limited.body.error?.details?.retryAfterSeconds).toBeGreaterThan(0);
      expect(limited.body.error?.details?.retryAfterSeconds).toBeLessThanOrEqual(60);
      expect((await claims(1, two, '203.0.113.1'))[0]!.status).toBe(200);
      const pos = await staff(waiter, 'POST', `/staff/sessions/${one.visit}/pos-orders`, { items: [{ menuItemId: dish.id, quantity: 1, expectedPricingVersion: dish.pricingVersion }] });
      expect(pos.status).toBe(201);
      vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 61_000 });
      expect((await claims(1, one, '203.0.113.1'))[0]!.status, 'the limit ends by itself').toBe(409);
    });

    it('lets the rightful browser recover while others have used up the table', async () => {
      const target = await openTable();
      const guest = browser();
      await guest.bootstrap(target.table, target.visit);
      await guest.claim(target.table, target.visit, { keep: false });
      expect((await claims(10, target, '203.0.113.9')).at(-1)!.status).toBe(429);
      expect((await guest.claim(target.table, target.visit)).status).toBe(200);
    });

    it('allows forty a minute behind one address: a full room on shared Wi-Fi', async () => {
      const [late, ...tables] = await openTables(6);
      const statuses = (await flood(40, tables, () => '203.0.113.2')).map((a) => a.status);
      expect(statuses.filter((s) => s === 429)).toEqual([]);
      expect(statuses.filter((s) => s === 200)).toHaveLength(5);
      expect((await claims(1, late!, '203.0.113.2'))[0]!.status).toBe(429);
    });

    it('believes a forwarded address only from a trusted proxy', async () => {
      const [fresh, forged, ...tables] = await openTables(10);
      await flood(40, tables, (i) => `198.51.100.${i}`); // a new invented address each time
      expect((await claims(1, fresh!, '198.51.100.99'))[0]!.status).toBe(429);
      trustProxy('loopback');
      expect((await claims(1, fresh!, '198.51.100.99'))[0]!.status).toBe(200);
      await flood(39, tables, (i) => `10.0.0.${i}, 198.51.100.99`); // the client's own prefix is ignored
      expect((await claims(1, forged!, '10.0.0.77, 198.51.100.99'))[0]!.status).toBe(429);
    });
  });

  it('notices the changes these checks rely on noticing', async () => {
    const { table, visit } = await openTable();
    await browser().start(table, visit);
    const [cred] = await credentials(visit);
    const before = await everything();
    const cases: Array<[string, string[]]> = [
      [`INSERT INTO guest_credentials SELECT (jsonb_populate_record(NULL::guest_credentials, to_jsonb(c) || '{"id":"dup","token_hash":"dup","status":"PROVISIONAL"}')).* FROM guest_credentials c WHERE id = '${cred!.id}'`, ['guest_credentials']],
      [`UPDATE guest_credentials SET token_hash = 'other' WHERE id = '${cred!.id}'`, ['guest_credentials']],
      [`UPDATE guest_bootstraps SET revoked_at = now() WHERE session_id = '${visit}'`, ['guest_bootstraps']],
      [`UPDATE operational_events SET payload = '{"token":"leak"}' WHERE aggregate_id = '${cred!.id}'`, ['operational_events']],
      [`UPDATE audit_logs SET details = '{"token":"leak"}' WHERE target_id = '${cred!.id}'`, ['audit_logs']],
      [`DELETE FROM event_outbox WHERE event_id = (SELECT id FROM operational_events WHERE aggregate_id = '${cred!.id}')`, ['event_outbox']],
    ];
    for (const [statement, seen] of cases) {
      await gate.query('BEGIN');
      expect((await gate.query(statement)).rowCount).toBe(1);
      expect(changed(before, await everything()), statement).toEqual(seen);
      await gate.query('ROLLBACK');
    }
    void cashier;
  });
});
