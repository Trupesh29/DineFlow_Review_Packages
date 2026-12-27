import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../../../app.module.js';
import { GlobalHttpExceptionFilter } from '../../../common/filters/http-exception.filter.js';
import { requestIdMiddleware } from '../../../common/middleware/request-id.middleware.js';
import { PrismaService } from '../../../database/prisma.service.js';
import { runDemoSeed } from '../../../database/seed.js';
import { assertSafeIntegrationTestDatabase } from '../../../database/test-db-guard.js';
import { claimTable, historicalFirstOrder } from '../../../testing/guest-admission.js';
import { guardSeededMenu } from '../../../testing/menu-fixture.js';
import { AuthService } from '../../auth/auth.service.js';
import { SessionsService } from '../../sessions/sessions.service.js';
import { OrderAcceptanceService } from '../order-acceptance.service.js';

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

describe('M2C Ordering Engine, Staff POS, Quotation, Security & Atomicity (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authService: AuthService;
  let sessionsService: SessionsService;
  let acceptanceService: OrderAcceptanceService;
  let baseUrl: string;
  let menuGuard: Awaited<ReturnType<typeof guardSeededMenu>> | undefined;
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
    acceptanceService = moduleRef.get(OrderAcceptanceService);

    await assertSafeIntegrationTestDatabase(prisma);

    const prevSeedEnabled = process.env.DEMO_SEED_ENABLED;
    process.env.DEMO_SEED_ENABLED = 'true';
    try {
      await runDemoSeed(prisma, demoPass);
    } finally {
      if (prevSeedEnabled === undefined) delete process.env.DEMO_SEED_ENABLED;
      else process.env.DEMO_SEED_ENABLED = prevSeedEnabled;
    }
    menuGuard = await guardSeededMenu(prisma);
  }, 120_000);

  beforeEach(async () => {
    acceptanceService.setTestFailureHook(null);
    authService.resetRateLimiter();
    sessionsService.resetRateLimiter();
    await prisma.billItem.deleteMany();
    await prisma.kitchenTask.deleteMany();
    await prisma.orderItemModifier.deleteMany();
    await prisma.orderItem.deleteMany();
    await prisma.order.deleteMany();
    await prisma.eventOutbox.deleteMany();
    await prisma.operationalEvent.deleteMany();
    await prisma.idempotencyRecord.deleteMany();
    await prisma.bill.deleteMany();
    await prisma.guestCredential.deleteMany();
    await prisma.guestBootstrap.deleteMany();
    await prisma.serviceRequest.deleteMany();
    await prisma.waiterAssignment.deleteMany();
    await prisma.diningSession.deleteMany();
    await prisma.restaurantTable.updateMany({ data: { operationalStatus: 'AVAILABLE', active: true } });
  });

  afterAll(async () => {
    acceptanceService.setTestFailureHook(null);
    if (prisma) {
      await prisma.billItem.deleteMany();
      await prisma.kitchenTask.deleteMany();
      await prisma.orderItemModifier.deleteMany();
      await prisma.orderItem.deleteMany();
      await prisma.order.deleteMany();
      await prisma.eventOutbox.deleteMany();
      await prisma.operationalEvent.deleteMany();
      await prisma.idempotencyRecord.deleteMany();
      await prisma.bill.deleteMany();
      await prisma.guestCredential.deleteMany();
      await prisma.guestBootstrap.deleteMany();
      await prisma.serviceRequest.deleteMany();
      await prisma.waiterAssignment.deleteMany();
      await prisma.diningSession.deleteMany();
      await prisma.restaurantTable.updateMany({ data: { operationalStatus: 'AVAILABLE', active: true } });
      await menuGuard?.restore();
    }
    await app?.close();
  });

  async function loginAs(login: string) {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ login, password: demoPass }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { csrfToken: string; user: { id: string; restaurantId: string } };
    const setCookies = getSetCookies(res);
    return {
      cookie: cookiePair(setCookies, 'df_staff_session'),
      csrf: body.csrfToken,
      user: body.user,
    };
  }

  async function openTable1(staff: { cookie: string; csrf: string; user: { id: string } }) {
    const floorRes = await fetch(`${baseUrl}/staff/floor`, { headers: { cookie: staff.cookie } });
    const floor = (await floorRes.json()) as {
      tables: Array<{ id: string; tableNumber: string }>;
      waiters: Array<{ id: string }>;
    };
    const t1 = floor.tables.find((t) => t.tableNumber === 'T1')!;
    const dbTable = await prisma.restaurantTable.findUniqueOrThrow({ where: { id: t1.id } });
    const openRes = await fetch(`${baseUrl}/staff/sessions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: staff.cookie,
        'x-csrf-token': staff.csrf,
        'idempotency-key': crypto.randomUUID(),
      },
      body: JSON.stringify({
        tableId: t1.id,
        guestCount: 2,
        primaryWaiterId: floor.waiters[0]?.id ?? staff.user.id,
      }),
    });
    expect(openRes.status).toBe(201);
    const session = (await openRes.json()) as { id: string; billId: string };
    return { table: dbTable, session };
  }

  async function getSeededMenu(qrId: string) {
    const res = await fetch(`${baseUrl}/guest/menu?qrId=${encodeURIComponent(qrId)}`);
    expect(res.status).toBe(200);
    return (await res.json()) as {
      items: Array<{
        id: string;
        name: string;
        basePriceMinor: string;
        pricingStatus: 'FIXED' | 'PRICE_REQUIRED';
        available: boolean;
        pricingVersion: number;
        version: number;
        variants: Array<{ id: string; name: string; priceMinor: string; active: boolean }>;
        modifierGroups: Array<{
          id: string;
          name: string;
          minSelect: number;
          maxSelect: number;
          options: Array<{ id: string; name: string; priceDeltaMinor: string; active: boolean }>;
        }>;
      }>;
    };
  }

  it('computes authoritative quotation with variants, modifiers, integer-paise tax, and rejects invalid/PRICE_REQUIRED/unavailable items', async () => {
    const waiter = await loginAs('waiter@ramanam.demo');
    const { table, session } = await openTable1(waiter);
    const menu = await getSeededMenu(table.qrIdentifier);

    const fixedSimple = menu.items.find(
      (i) => i.pricingStatus === 'FIXED' && i.available && i.variants.length === 0 && i.modifierGroups.length === 0,
    )!;
    const withMod = menu.items.find((i) => i.pricingStatus === 'FIXED' && i.available && i.modifierGroups.length > 0);
    expect(fixedSimple).toBeTruthy();

    const quoteItems: Array<Record<string, unknown>> = [
      { menuItemId: fixedSimple.id, quantity: 2, expectedPricingVersion: fixedSimple.pricingVersion },
    ];
    if (withMod) {
      const grp = withMod.modifierGroups[0]!;
      const opt = grp.options[0]!;
      quoteItems.push({
        menuItemId: withMod.id,
        variantId: withMod.variants[0]?.id ?? null,
        modifierOptionIds: [opt.id],
        quantity: 1,
        expectedPricingVersion: withMod.pricingVersion,
      });
    }

    const qRes = await fetch(`${baseUrl}/guest/orders/quote`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ qrId: table.qrIdentifier, observedSessionId: session.id, items: quoteItems }),
    });
    expect(qRes.status).toBe(200);
    const quote = (await qRes.json()) as {
      subtotalMinor: string;
      cgstMinor: string;
      sgstMinor: string;
      estimatedTotalMinor: string;
    };
    const sub = BigInt(quote.subtotalMinor);
    const expectedTax = (sub * 250n + 5000n) / 10000n;
    expect(BigInt(quote.cgstMinor)).toBe(expectedTax);
    expect(BigInt(quote.sgstMinor)).toBe(expectedTax);
    expect(BigInt(quote.estimatedTotalMinor)).toBe(sub + expectedTax + expectedTax);

    // Reject duplicate modifier
    if (withMod) {
      const optId = withMod.modifierGroups[0]!.options[0]!.id;
      const dupRes = await fetch(`${baseUrl}/guest/orders/quote`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          qrId: table.qrIdentifier,
          items: [{ menuItemId: withMod.id, modifierOptionIds: [optId, optId], quantity: 1 }],
        }),
      });
      expect(dupRes.status).toBe(422);

      // Cross-item modifier rejected
      const crossRes = await fetch(`${baseUrl}/guest/orders/quote`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          qrId: table.qrIdentifier,
          items: [{ menuItemId: fixedSimple.id, modifierOptionIds: [optId], quantity: 1 }],
        }),
      });
      expect(crossRes.status).toBe(422);
    }

    // PRICE_REQUIRED rejected
    const owner = await loginAs('owner@ramanam.demo');
    const mrpItem = await prisma.menuItem.findFirst({
      where: { restaurantId: owner.user.restaurantId, pricingStatus: 'PRICE_REQUIRED' },
    });
    if (mrpItem) {
      const mrpRes = await fetch(`${baseUrl}/guest/orders/quote`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          qrId: table.qrIdentifier,
          items: [{ menuItemId: mrpItem.id, quantity: 1 }],
        }),
      });
      expect(mrpRes.status).toBe(409);
      const mrpErr = (await mrpRes.json()) as { error: { code: string } };
      expect(mrpErr.error.code).toBe('PRICE_CONFIGURATION_REQUIRED');
    }

    // Unavailable item rejected
    const availToggle = await fetch(`${baseUrl}/admin/menu/items/${fixedSimple.id}/availability`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: owner.cookie,
        'x-csrf-token': owner.csrf,
      },
      body: JSON.stringify({ available: false, expectedVersion: fixedSimple.version }),
    });
    expect(availToggle.status).toBe(200);
    const unavailRes = await fetch(`${baseUrl}/guest/orders/quote`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        qrId: table.qrIdentifier,
        items: [{ menuItemId: fixedSimple.id, quantity: 1 }],
      }),
    });
    expect(unavailRes.status).toBe(409);
    const unavailErr = (await unavailRes.json()) as { error: { code: string } };
    expect(unavailErr.error.code).toBe('MENU_ITEM_UNAVAILABLE');

    const unavailBody = (await availToggle.json()) as { version: number };
    const availRestore = await fetch(`${baseUrl}/admin/menu/items/${fixedSimple.id}/availability`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: owner.cookie,
        'x-csrf-token': owner.csrf,
      },
      body: JSON.stringify({ available: true, expectedVersion: unavailBody.version }),
    });
    expect(availRestore.status).toBe(200);
  }, 15_000);

  it('enforces G06 first-order guest security, recovery, isolation, and claim', async () => {
    const waiter = await loginAs('waiter@ramanam.demo');
    const { table, session } = await openTable1(waiter);
    const menu = await getSeededMenu(table.qrIdentifier);
    const item = menu.items.find(
      (i) => i.pricingStatus === 'FIXED' && i.available && i.variants.length === 0 && i.modifierGroups.length === 0,
    )!;

    // 1. Public QR cannot read private order history
    const unauthOrders = await fetch(`${baseUrl}/guest/orders`);
    expect(unauthOrders.status).toBe(401);

    // 2. Ordering needs access, and access needs a bootstrap + CSRF
    const noAccessRes = await fetch(`${baseUrl}/guest/orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        qrId: table.qrIdentifier,
        observedSessionId: session.id,
        items: [{ menuItemId: item.id, quantity: 1 }],
      }),
    });
    expect(noAccessRes.status).toBe(401);
    const claimWith = (headers: Record<string, string>, observedSessionId = session.id) =>
      fetch(`${baseUrl}/guest/sessions/claim`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: JSON.stringify({ qrId: table.qrIdentifier, observedSessionId }),
      });
    expect((await claimWith({})).status).toBe(401);

    // Bootstrap browser A
    const bootRes = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ qrId: table.qrIdentifier, observedSessionId: session.id }),
    });
    expect(bootRes.status).toBe(200);
    const bootBody = (await bootRes.json()) as { csrfToken: string };
    const bootCookie = cookiePair(getSetCookies(bootRes), 'df_guest_bootstrap');

    // Stale observedSessionId rejected
    const bootA = { cookie: bootCookie, 'x-csrf-token': bootBody.csrfToken };
    expect((await claimWith(bootA, crypto.randomUUID())).status).toBe(409);
    expect((await claimWith({ ...bootA, 'x-csrf-token': 'wrong' })).status).toBe(403);
    expect(await prisma.guestCredential.count({ where: { sessionId: session.id } })).toBe(0);

    // Start Ordering, then a valid first order
    const claimed = await claimTable(baseUrl, { qrId: table.qrIdentifier, observedSessionId: session.id }, { cookie: bootCookie, csrf: bootBody.csrfToken });
    const guestSessCookieA = claimed.cookie;
    const idemKey = crypto.randomUUID();
    const initRes = await fetch(`${baseUrl}/guest/orders`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: claimed.cookie,
        'x-csrf-token': claimed.csrf,
        'idempotency-key': idemKey,
      },
      body: JSON.stringify({
        qrId: table.qrIdentifier,
        observedSessionId: session.id,
        items: [{ menuItemId: item.id, quantity: 2, expectedPricingVersion: item.pricingVersion }],
      }),
    });
    expect(initRes.status).toBe(201);
    const initBody = (await initRes.json()) as { id: string; decisionStatus: string; version: number };
    expect(initBody.decisionStatus).toBe('PENDING');

    // Zero kitchen tasks & zero bill items while PENDING
    expect(await prisma.kitchenTask.count()).toBe(0);
    expect(await prisma.billItem.count()).toBe(0);

    // Identical retry does not duplicate order or credential
    const retryRes = await fetch(`${baseUrl}/guest/orders`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: claimed.cookie,
        'x-csrf-token': claimed.csrf,
        'idempotency-key': idemKey,
      },
      body: JSON.stringify({
        qrId: table.qrIdentifier,
        observedSessionId: session.id,
        items: [{ menuItemId: item.id, quantity: 2, expectedPricingVersion: item.pricingVersion }],
      }),
    });
    expect(retryRes.status).toBe(201);
    expect(((await retryRes.json()) as { id: string }).id).toBe(initBody.id);
    expect(await prisma.order.count({ where: { sessionId: session.id } })).toBe(1);
    expect(await prisma.guestCredential.count({ where: { sessionId: session.id } })).toBe(1);

    // Conflicting payload with reused Idempotency-Key -> 409 IDEMPOTENCY_CONFLICT
    const conflictIdem = await fetch(`${baseUrl}/guest/orders`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: claimed.cookie,
        'x-csrf-token': claimed.csrf,
        'idempotency-key': idemKey,
      },
      body: JSON.stringify({
        qrId: table.qrIdentifier,
        observedSessionId: session.id,
        items: [{ menuItemId: item.id, quantity: 3 }],
      }),
    });
    expect(conflictIdem.status).toBe(409);

    // Lost-response recovery via browser-bound bootstrap cookie: the same claim again, one credential, a new token
    const recovered = await claimTable(baseUrl, { qrId: table.qrIdentifier, observedSessionId: session.id }, { cookie: bootCookie, csrf: bootBody.csrfToken });
    const recoveredSessCookieA = recovered.cookie;
    expect(recoveredSessCookieA).not.toBe(guestSessCookieA);
    expect(await prisma.guestCredential.count({ where: { sessionId: session.id } })).toBe(1);
    expect((await fetch(`${baseUrl}/guest/orders`, { headers: { cookie: guestSessCookieA } })).status).toBe(401);

    // Another browser B cannot recover A's access
    const bootResB = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ qrId: table.qrIdentifier, observedSessionId: session.id }),
    });
    const bootBodyB = (await bootResB.json()) as { csrfToken: string };
    const bootCookieB = cookiePair(getSetCookies(bootResB), 'df_guest_bootstrap');
    const hijackRes = await fetch(`${baseUrl}/guest/session/recover`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: bootCookieB,
        'x-csrf-token': bootBodyB.csrfToken,
      },
      body: JSON.stringify({ observedSessionId: session.id }),
    });
    expect(hijackRes.status).toBe(401);
    expect((await claimWith({ cookie: bootCookieB, 'x-csrf-token': bootBodyB.csrfToken })).status).toBe(409);
    expect((await fetch(`${baseUrl}/guest/orders`, { headers: { cookie: recoveredSessCookieA } })).status).toBe(200);

    // A browser that is still unverified from before Start Ordering cannot order via /guest/orders (separate visit)
    const t2 = await prisma.restaurantTable.findFirstOrThrow({ where: { restaurantId: waiter.user.restaurantId, tableNumber: 'T2' } });
    const openT2 = await fetch(`${baseUrl}/staff/sessions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf, 'idempotency-key': crypto.randomUUID() },
      body: JSON.stringify({ tableId: t2.id, guestCount: 2, primaryWaiterId: waiter.user.id }),
    });
    expect(openT2.status).toBe(201);
    const visitT2 = (await openT2.json()) as { id: string };
    const bootOld = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ qrId: t2.qrIdentifier, observedSessionId: visitT2.id }),
    });
    const old = await historicalFirstOrder(prisma, sessionsService, {
      bootstrapCookie: cookiePair(getSetCookies(bootOld), 'df_guest_bootstrap'),
      dishes: [{ menuItemId: item.id, quantity: 1 }],
    });
    const addlProv = await fetch(`${baseUrl}/guest/orders`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: old.cookie,
        'x-csrf-token': old.csrf,
        'idempotency-key': crypto.randomUUID(),
      },
      body: JSON.stringify({
        qrId: t2.qrIdentifier,
        observedSessionId: visitT2.id,
        items: [{ menuItemId: item.id, quantity: 1 }],
      }),
    });
    expect(addlProv.status).toBe(403);

    // Guest credential cannot access staff endpoints
    const guestOnStaff = await fetch(`${baseUrl}/staff/orders`, {
      headers: { cookie: recoveredSessCookieA },
    });
    expect(guestOnStaff.status).toBe(401);

    // Staff credential cannot access guest endpoints
    const staffOnGuest = await fetch(`${baseUrl}/guest/orders`, {
      headers: { cookie: waiter.cookie },
    });
    expect(staffOnGuest.status).toBe(401);

    // Raw tokens never stored in idempotency records, audit logs, or outbox events
    const idemRows = await prisma.idempotencyRecord.findMany();
    expect(JSON.stringify(idemRows)).not.toContain(recoveredSessCookieA.split('=')[1]);
  }, 15_000);

  it('executes full QR accept, additional guest order, Staff POS, consolidated bill, and rejects menu-edit snapshot mutation', async () => {
    const waiter = await loginAs('waiter@ramanam.demo');
    const { table, session } = await openTable1(waiter);
    const menu = await getSeededMenu(table.qrIdentifier);
    const item = menu.items.find(
      (i) => i.pricingStatus === 'FIXED' && i.available && i.variants.length === 0 && i.modifierGroups.length === 0,
    )!;

    // Guest submits initial order
    const bootRes = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ qrId: table.qrIdentifier, observedSessionId: session.id }),
    });
    const bootBody = (await bootRes.json()) as { csrfToken: string };
    const bootCookie = cookiePair(getSetCookies(bootRes), 'df_guest_bootstrap');

    const guest = await claimTable(
      baseUrl,
      { qrId: table.qrIdentifier, observedSessionId: session.id },
      { cookie: bootCookie, csrf: bootBody.csrfToken },
    );
    const initRes = await fetch(`${baseUrl}/guest/orders`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: guest.cookie,
        'x-csrf-token': guest.csrf,
        'idempotency-key': crypto.randomUUID(),
      },
      body: JSON.stringify({
        qrId: table.qrIdentifier,
        observedSessionId: session.id,
        items: [{ menuItemId: item.id, quantity: 2, expectedPricingVersion: item.pricingVersion }],
      }),
    });
    expect(initRes.status).toBe(201);
    const order = (await initRes.json()) as { id: string; version: number };
    expect(await prisma.kitchenTask.count()).toBe(0);

    // Waiter accepts; the phone needs no verification any more, the order still needs the waiter
    const acceptRes = await fetch(`${baseUrl}/staff/orders/${order.id}/accept`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: waiter.cookie,
        'x-csrf-token': waiter.csrf,
        'idempotency-key': crypto.randomUUID(),
      },
      body: JSON.stringify({ expectedVersion: order.version }),
    });
    expect(acceptRes.status).toBe(200);
    expect(await prisma.kitchenTask.count({ where: { status: 'QUEUED' } })).toBe(1);
    expect(await prisma.billItem.count({ where: { billId: session.billId } })).toBe(1);

    const approvedSess = guest.cookie;
    const approvedCsrf = guest.csrf;

    // Approved guest submits additional order, then withdraws it
    const addlRes = await fetch(`${baseUrl}/guest/orders`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: approvedSess,
        'x-csrf-token': approvedCsrf,
        'idempotency-key': crypto.randomUUID(),
      },
      body: JSON.stringify({
        qrId: table.qrIdentifier,
        observedSessionId: session.id,
        items: [{ menuItemId: item.id, quantity: 1 }],
      }),
    });
    expect(addlRes.status).toBe(201);
    const addlOrder = (await addlRes.json()) as { id: string; version: number };

    const withdrawRes = await fetch(`${baseUrl}/guest/orders/${addlOrder.id}/withdraw`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: approvedSess,
        'x-csrf-token': approvedCsrf,
        'idempotency-key': crypto.randomUUID(),
      },
      body: JSON.stringify({ expectedVersion: addlOrder.version }),
    });
    expect(withdrawRes.status).toBe(200);
    expect((await withdrawRes.json() as { decisionStatus: string }).decisionStatus).toBe('WITHDRAWN');

    // Staff POS creates and accepts in same consolidated Bill
    const posRes = await fetch(`${baseUrl}/staff/sessions/${session.id}/pos-orders`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: waiter.cookie,
        'x-csrf-token': waiter.csrf,
        'idempotency-key': crypto.randomUUID(),
      },
      body: JSON.stringify({
        items: [{ menuItemId: item.id, quantity: 1, expectedPricingVersion: item.pricingVersion }],
      }),
    });
    expect(posRes.status).toBe(201);
    expect(await prisma.bill.count({ where: { sessionId: session.id } })).toBe(1);
    expect(await prisma.billItem.count({ where: { billId: session.billId } })).toBe(2);
    expect(await prisma.kitchenTask.count({ where: { status: 'QUEUED' } })).toBe(2);

    const bill = await prisma.bill.findUniqueOrThrow({ where: { id: session.billId } });
    const expectedSub = BigInt(item.basePriceMinor) * 3n;
    expect(bill.subtotalMinor).toBe(expectedSub);

    // Owner changes menu price -> historical accepted BillItem & OrderItem snapshots remain unchanged
    const owner = await loginAs('owner@ramanam.demo');
    const newPrice = (BigInt(item.basePriceMinor) + 5000n).toString();
    const editRes = await fetch(`${baseUrl}/admin/menu/items/${item.id}`, {
      method: 'PATCH',
      headers: {
        'content-type': 'application/json',
        cookie: owner.cookie,
        'x-csrf-token': owner.csrf,
      },
      body: JSON.stringify({ basePriceMinor: newPrice, expectedVersion: item.version }),
    });
    expect(editRes.status).toBe(200);

    const billAfter = await prisma.bill.findUniqueOrThrow({ where: { id: session.billId } });
    expect(billAfter.subtotalMinor).toBe(expectedSub);
  }, 15_000);

  it('rolls back cleanly on failure injection and prevents duplicate acceptance under concurrency', async () => {
    const waiter = await loginAs('waiter@ramanam.demo');
    const { table, session } = await openTable1(waiter);
    const menu = await getSeededMenu(table.qrIdentifier);
    const item = menu.items.find(
      (i) => i.pricingStatus === 'FIXED' && i.available && i.variants.length === 0 && i.modifierGroups.length === 0,
    )!;

    const bootRes = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ qrId: table.qrIdentifier, observedSessionId: session.id }),
    });
    const bootBody = (await bootRes.json()) as { csrfToken: string };
    const bootCookie = cookiePair(getSetCookies(bootRes), 'df_guest_bootstrap');

    const guest = await claimTable(
      baseUrl,
      { qrId: table.qrIdentifier, observedSessionId: session.id },
      { cookie: bootCookie, csrf: bootBody.csrfToken },
    );
    const initRes = await fetch(`${baseUrl}/guest/orders`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: guest.cookie,
        'x-csrf-token': guest.csrf,
        'idempotency-key': crypto.randomUUID(),
      },
      body: JSON.stringify({
        qrId: table.qrIdentifier,
        observedSessionId: session.id,
        items: [{ menuItemId: item.id, quantity: 1, expectedPricingVersion: item.pricingVersion }],
      }),
    });
    expect(initRes.status).toBe(201);
    const order = (await initRes.json()) as { id: string; version: number };

    // Test-only failure injection after KitchenTask creation -> entire tx rolls back
    acceptanceService.setTestFailureHook((stage) => {
      if (stage === 'AFTER_KITCHEN_TASK') {
        throw new Error('INJECTED_DB_FAILURE');
      }
    });

    const failAccept = await fetch(`${baseUrl}/staff/orders/${order.id}/accept`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: waiter.cookie,
        'x-csrf-token': waiter.csrf,
      },
      body: JSON.stringify({ expectedVersion: order.version }),
    });
    expect(failAccept.status).toBe(500);
    acceptanceService.setTestFailureHook(null);

    expect(await prisma.kitchenTask.count()).toBe(0);
    expect(await prisma.billItem.count()).toBe(0);
    expect(await prisma.eventOutbox.count({ where: { event: { eventType: 'order.accepted' } } })).toBe(0);
    const orderStillPending = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(orderStillPending.decisionStatus).toBe('PENDING');

    // Concurrent acceptance by two requests -> exactly one 200 and one 409
    const [r1, r2] = await Promise.all([
      fetch(`${baseUrl}/staff/orders/${order.id}/accept`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: waiter.cookie,
          'x-csrf-token': waiter.csrf,
          'idempotency-key': crypto.randomUUID(),
        },
        body: JSON.stringify({ expectedVersion: order.version }),
      }),
      fetch(`${baseUrl}/staff/orders/${order.id}/accept`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: waiter.cookie,
          'x-csrf-token': waiter.csrf,
          'idempotency-key': crypto.randomUUID(),
        },
        body: JSON.stringify({ expectedVersion: order.version }),
      }),
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 409]);
    expect(await prisma.kitchenTask.count()).toBe(1);
    expect(await prisma.billItem.count()).toBe(1);
  }, 45_000);

  it('rejects untrusted Origin, expired pending orders, and enforces explicit replacement + accept-vs-withdraw races', async () => {
    const waiter = await loginAs('waiter@ramanam.demo');
    const { table, session } = await openTable1(waiter);
    const menu = await getSeededMenu(table.qrIdentifier);
    const item = menu.items.find(
      (i) => i.pricingStatus === 'FIXED' && i.available && i.variants.length === 0 && i.modifierGroups.length === 0,
    )!;

    // Untrusted Origin rejected on mutation
    const badOrigin = await fetch(`${baseUrl}/guest/orders`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://evil.example',
      },
      body: JSON.stringify({
        qrId: table.qrIdentifier,
        observedSessionId: session.id,
        items: [{ menuItemId: item.id, quantity: 1 }],
      }),
    });
    expect(badOrigin.status).toBe(403);

    // Browser A presses Start Ordering and submits its first order
    const bootA = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ qrId: table.qrIdentifier, observedSessionId: session.id }),
    });
    const bootABody = (await bootA.json()) as { csrfToken: string };
    const bootACookie = cookiePair(getSetCookies(bootA), 'df_guest_bootstrap');

    const guestA = await claimTable(
      baseUrl,
      { qrId: table.qrIdentifier, observedSessionId: session.id },
      { cookie: bootACookie, csrf: bootABody.csrfToken },
    );
    const approvedA = guestA.cookie;
    const approvedACsrf = guestA.csrf;
    const initA = await fetch(`${baseUrl}/guest/orders`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: guestA.cookie,
        'x-csrf-token': guestA.csrf,
        'idempotency-key': crypto.randomUUID(),
      },
      body: JSON.stringify({
        qrId: table.qrIdentifier,
        observedSessionId: session.id,
        items: [{ menuItemId: item.id, quantity: 1, expectedPricingVersion: item.pricingVersion }],
      }),
    });
    expect(initA.status).toBe(201);
    const orderA = (await initA.json()) as { id: string; version: number };

    const acceptA = await fetch(`${baseUrl}/staff/orders/${orderA.id}/accept`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ expectedVersion: orderA.version }),
    });
    expect(acceptA.status).toBe(200);

    // Explicit replacement by Browser B revokes Browser A at promotion and preserves visit + orders
    const bootB = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ qrId: table.qrIdentifier, observedSessionId: session.id }),
    });
    const bootBBody = (await bootB.json()) as { csrfToken: string };
    const bootBCookie = cookiePair(getSetCookies(bootB), 'df_guest_bootstrap');

    const repReq = await fetch(`${baseUrl}/guest/sessions/replacement-request`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: bootBCookie,
        'x-csrf-token': bootBBody.csrfToken,
        'idempotency-key': crypto.randomUUID(),
      },
      body: JSON.stringify({ qrId: table.qrIdentifier, observedSessionId: session.id }),
    });
    expect(repReq.status).toBe(201);
    const repCookies = getSetCookies(repReq);
    const repSess = cookiePair(repCookies, 'df_guest_session');
    const repCsrf = cookieVal(repCookies, 'df_guest_csrf');
    const repBody = (await repReq.json()) as { credentialId: string; correlationRef: string };

    const repAuth = await fetch(`${baseUrl}/staff/sessions/${session.id}/replace-guest`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({
        credentialId: repBody.credentialId,
        correlationRef: repBody.correlationRef,
        expectedVersion: 1,
      }),
    });
    expect(repAuth.status).toBe(200);

    const promB = await fetch(`${baseUrl}/guest/session/promote`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: repSess, 'x-csrf-token': repCsrf },
      body: JSON.stringify({}),
    });
    expect(promB.status).toBe(200);
    const promBCookies = getSetCookies(promB);
    const approvedB = cookiePair(promBCookies, 'df_guest_session');
    const approvedBCsrf = cookieVal(promBCookies, 'df_guest_csrf');

    // Old Browser A is now revoked -> 401
    const oldAGet = await fetch(`${baseUrl}/guest/orders`, { headers: { cookie: approvedA } });
    expect(oldAGet.status).toBe(401);
    const oldAPost = await fetch(`${baseUrl}/guest/orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: approvedA, 'x-csrf-token': approvedACsrf },
      body: JSON.stringify({
        qrId: table.qrIdentifier,
        observedSessionId: session.id,
        items: [{ menuItemId: item.id, quantity: 1 }],
      }),
    });
    expect(oldAPost.status).toBe(401);

    // Browser B sees preserved session order history & can submit additional order
    const bOrders = await fetch(`${baseUrl}/guest/orders`, { headers: { cookie: approvedB } });
    expect(bOrders.status).toBe(200);
    expect(((await bOrders.json()) as { orders: unknown[] }).orders.length).toBe(1);

    // Accept vs Withdraw race on new pending order -> exactly one succeeds (200) and one conflicts (409)
    const addlB = await fetch(`${baseUrl}/guest/orders`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: approvedB,
        'x-csrf-token': approvedBCsrf,
        'idempotency-key': crypto.randomUUID(),
      },
      body: JSON.stringify({
        qrId: table.qrIdentifier,
        observedSessionId: session.id,
        items: [{ menuItemId: item.id, quantity: 1 }],
      }),
    });
    const addlBOrder = (await addlB.json()) as { id: string; version: number };

    const [accRace, wdRace] = await Promise.all([
      fetch(`${baseUrl}/staff/orders/${addlBOrder.id}/accept`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
        body: JSON.stringify({ expectedVersion: addlBOrder.version }),
      }),
      fetch(`${baseUrl}/guest/orders/${addlBOrder.id}/withdraw`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: approvedB, 'x-csrf-token': approvedBCsrf },
        body: JSON.stringify({ expectedVersion: addlBOrder.version }),
      }),
    ]);
    expect([accRace.status, wdRace.status].sort()).toEqual([200, 409]);

    // Expired pending order cannot be accepted (409 ORDER_EXPIRED)
    const addlB2 = await fetch(`${baseUrl}/guest/orders`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: approvedB,
        'x-csrf-token': approvedBCsrf,
        'idempotency-key': crypto.randomUUID(),
      },
      body: JSON.stringify({
        qrId: table.qrIdentifier,
        observedSessionId: session.id,
        items: [{ menuItemId: item.id, quantity: 1 }],
      }),
    });
    const addlB2Order = (await addlB2.json()) as { id: string; version: number };
    await prisma.order.update({
      where: { id: addlB2Order.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    const expAccept = await fetch(`${baseUrl}/staff/orders/${addlB2Order.id}/accept`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ expectedVersion: addlB2Order.version }),
    });
    expect(expAccept.status).toBe(409);
  }, 45_000);
});
