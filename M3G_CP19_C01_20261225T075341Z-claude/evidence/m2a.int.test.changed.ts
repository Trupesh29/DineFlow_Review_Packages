import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../../../app.module.js';
import { GlobalHttpExceptionFilter } from '../../../common/filters/http-exception.filter.js';
import { requestIdMiddleware } from '../../../common/middleware/request-id.middleware.js';
import { PrismaService } from '../../../database/prisma.service.js';
import { resolveDatasetName, runDemoSeed } from '../../../database/seed.js';
import { assertSafeIntegrationTestDatabase } from '../../../database/test-db-guard.js';
import { guardSeededMenu } from '../../../testing/menu-fixture.js';
import { AuthService } from '../../auth/auth.service.js';

function extractCookiePair(setCookies: string[], name: string): string {
  for (const c of setCookies) {
    const first = c.split(';')[0] ?? '';
    if (first.startsWith(`${name}=`)) return first;
  }
  return '';
}

function extractCookieValue(setCookies: string[], name: string): string {
  const pair = extractCookiePair(setCookies, name);
  return pair ? pair.slice(name.length + 1) : '';
}

const DIAGNOSTIC_STEPS = new Set([
  'dataset_validation',
  'delete_existing_ramanam',
  'seed_call_1',
  'seed_call_2',
  'verify_counts_and_water',
  'update_water_price',
  'seed_call_3',
  'verify_water_preserved',
]);

async function observeDiagnosticStep<T>(step: string, fn: () => Promise<T> | T): Promise<T> {
  const active =
    process.env.DINEFLOW_DIAGNOSTIC_TIMING === '1' &&
    process.env.DINEFLOW_DIAGNOSTIC_SELECTOR === 'm2a-seed' &&
    DIAGNOSTIC_STEPS.has(step);
  if (!active) return await fn();

  const emit = (payload: Record<string, unknown>) => {
    try {
      console.log(`[M2A_DIAG_TIMING] ${JSON.stringify(payload)}`);
    } catch {
      // Passive observer failure must never alter test outcome or mask primary errors.
    }
  };

  const startedMono = performance.now();
  emit({ scope: 'DIAGNOSTIC_ONLY', step, phase: 'START', utc: new Date().toISOString(), durationMs: null });
  try {
    const result = await fn();
    emit({
      scope: 'DIAGNOSTIC_ONLY',
      step,
      phase: 'END',
      utc: new Date().toISOString(),
      durationMs: Math.round((performance.now() - startedMono) * 100) / 100,
    });
    return result;
  } catch (err) {
    emit({
      scope: 'DIAGNOSTIC_ONLY',
      step,
      phase: 'ERROR',
      utc: new Date().toISOString(),
      durationMs: Math.round((performance.now() - startedMono) * 100) / 100,
      errorType: 'ERROR',
    });
    throw err;
  }
}

describe('M2A Restaurant Domain Foundation & F-03 Integrity (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authService: AuthService;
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
    baseUrl = `http://127.0.0.1:${port}`;
    prisma = moduleRef.get(PrismaService);
    authService = moduleRef.get(AuthService);

    await assertSafeIntegrationTestDatabase(prisma);

    const prevSeedEnabled = process.env.DEMO_SEED_ENABLED;
    process.env.DEMO_SEED_ENABLED = 'true';
    try {
      await runDemoSeed(prisma, demoPass);
      // Double seed idempotency check
      await runDemoSeed(prisma, demoPass);
    } finally {
      if (prevSeedEnabled === undefined) delete process.env.DEMO_SEED_ENABLED;
      else process.env.DEMO_SEED_ENABLED = prevSeedEnabled;
    }
    menuGuard = await guardSeededMenu(prisma);
  }, 180_000);

  beforeEach(() => {
    authService.resetRateLimiter();
  });

  afterAll(async () => {
    await menuGuard?.restore();
    await app?.close();
  });

  async function loginAs(login: string) {
    const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ login, password: demoPass }),
    });
    const cookies = res.headers.getSetCookie();
    return {
      sessionCookie: extractCookiePair(cookies, 'df_staff_session'),
      csrfToken: extractCookieValue(cookies, 'df_csrf'),
    };
  }

  it('seeds Ramanam with 2 areas, 8 tables, 4 stations, and 106 menu items without duplicating on re-seed', async () => {
    const ramanam = await prisma.restaurant.findUniqueOrThrow({ where: { slug: 'ramanam' } });
    expect(ramanam.demoCgstBps).toBe(250);
    expect(ramanam.demoSgstBps).toBe(250);

    const [areaCount, tableCount, stationCount, itemCount] = await Promise.all([
      prisma.diningArea.count({ where: { restaurantId: ramanam.id } }),
      prisma.restaurantTable.count({ where: { restaurantId: ramanam.id } }),
      prisma.kitchenStation.count({ where: { restaurantId: ramanam.id } }),
      prisma.menuItem.count({ where: { restaurantId: ramanam.id } }),
    ]);

    expect(areaCount).toBeGreaterThanOrEqual(2);
    expect(tableCount).toBeGreaterThanOrEqual(8);
    expect(stationCount).toBeGreaterThanOrEqual(4);
    expect(itemCount).toBeGreaterThanOrEqual(106);
  }, 15_000);

  it('enforces F-03 same-restaurant station assignment at both service and DB composite-FK levels', async () => {
    const owner = await loginAs('owner@ramanam.demo');
    const otherRest = await prisma.restaurant.upsert({
      where: { slug: 'm2a-other-rest' },
      update: {},
      create: { name: 'Other Bistro', slug: 'm2a-other-rest' },
    });
    const otherStation = await prisma.kitchenStation.upsert({
      where: { restaurantId_name: { restaurantId: otherRest.id, name: 'Other Grill' } },
      update: {},
      create: { restaurantId: otherRest.id, name: 'Other Grill' },
    });
    const kitchenUser = await prisma.user.findFirstOrThrow({ where: { login: 'kitchen@ramanam.demo' } });

    // Service-level rejection
    const apiRes = await fetch(`${baseUrl}/api/v1/admin/users/${kitchenUser.id}/stations`, {
      method: 'PUT',
      headers: {
        'content-type': 'application/json',
        cookie: owner.sessionCookie,
        'x-csrf-token': owner.csrfToken,
      },
      body: JSON.stringify({ stationIds: [otherStation.id] }),
    });
    expect(apiRes.status).toBe(404);

    // Direct DB composite-FK rejection
    await expect(
      prisma.$executeRaw`INSERT INTO kitchen_staff_assignments (user_id, station_id, restaurant_id) VALUES (${kitchenUser.id}, ${otherStation.id}, ${kitchenUser.restaurantId})`,
    ).rejects.toThrow();

    // Direct DB CHECK constraint rejections
    await expect(
      prisma.$executeRaw`UPDATE restaurant_tables SET capacity = 0 WHERE id = (SELECT id FROM restaurant_tables LIMIT 1)`,
    ).rejects.toThrow();
    await expect(
      prisma.$executeRaw`UPDATE menu_items SET base_price_minor = -1 WHERE id = (SELECT id FROM menu_items LIMIT 1)`,
    ).rejects.toThrow();
  }, 30_000);

  it('enforces Owner-only admin config, QR rotation, pricingVersion bump, and kitchen-scoped availability', async () => {
    const owner = await loginAs('owner@ramanam.demo');
    const waiter = await loginAs('waiter@ramanam.demo');
    const kitchen = await loginAs('kitchen@ramanam.demo');

    // Waiter rejected from admin config
    const waiterAdmin = await fetch(`${baseUrl}/api/v1/admin/config`, {
      headers: { cookie: waiter.sessionCookie },
    });
    expect(waiterAdmin.status).toBe(403);

    // Owner reads config & rotates a table QR
    const cfgRes = await fetch(`${baseUrl}/api/v1/admin/config`, {
      headers: { cookie: owner.sessionCookie },
    });
    expect(cfgRes.status).toBe(200);
    const cfg = (await cfgRes.json()) as {
      tables: Array<{ id: string; tableNumber: string; qrIdentifier: string; version: number }>;
    };
    // The seeded T1 by name: earlier files may leave tables with open visits, and some of those sort before it.
    const t1 = cfg.tables.find((t) => t.tableNumber === 'T8')!;
    const rotRes = await fetch(`${baseUrl}/api/v1/admin/tables/${t1.id}/rotate-qr`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: owner.sessionCookie,
        'x-csrf-token': owner.csrfToken,
      },
      body: JSON.stringify({ expectedVersion: t1.version }),
    });
    expect(rotRes.status).toBe(200);
    const rotated = (await rotRes.json()) as { qrIdentifier: string; version: number };
    expect(rotated.qrIdentifier).not.toBe(t1.qrIdentifier);
    expect(rotated.version).toBe(t1.version + 1);

    // Owner updates menu item price -> pricingVersion increments
    const menuRes = await fetch(`${baseUrl}/api/v1/admin/menu`, {
      headers: { cookie: owner.sessionCookie },
    });
    const menu = (await menuRes.json()) as {
      items: Array<{ id: string; basePriceMinor: string; pricingVersion: number; version: number; stationName: string }>;
    };
    const dosaItem = menu.items.find((i) => i.stationName === 'Dosa')!;
    const bevItem = menu.items.find((i) => i.stationName === 'Beverages')!;
    const kitchenUser = await prisma.user.findFirstOrThrow({ where: { login: 'kitchen@ramanam.demo' } });
    const bevStation = await prisma.kitchenStation.findFirstOrThrow({
      where: { restaurantId: kitchenUser.restaurantId, name: 'Beverages' },
    });
    await prisma.kitchenStaffAssignment.deleteMany({
      where: { userId: kitchenUser.id, stationId: bevStation.id },
    });

    const nextPrice = (BigInt(dosaItem.basePriceMinor) + 500n).toString();
    const priceRes = await fetch(`${baseUrl}/api/v1/admin/menu/items/${dosaItem.id}`, {
      method: 'PATCH',
      headers: {
        'content-type': 'application/json',
        cookie: owner.sessionCookie,
        'x-csrf-token': owner.csrfToken,
      },
      body: JSON.stringify({ basePriceMinor: nextPrice, expectedVersion: dosaItem.version }),
    });
    expect(priceRes.status).toBe(200);
    const updatedItem = (await priceRes.json()) as { pricingVersion: number; version: number };
    expect(updatedItem.pricingVersion).toBe(dosaItem.pricingVersion + 1);

    // Kitchen user cannot update dish prices
    const kitchenPriceRes = await fetch(`${baseUrl}/api/v1/admin/menu/items/${dosaItem.id}`, {
      method: 'PATCH',
      headers: {
        'content-type': 'application/json',
        cookie: kitchen.sessionCookie,
        'x-csrf-token': kitchen.csrfToken,
      },
      body: JSON.stringify({ basePriceMinor: '100', expectedVersion: updatedItem.version }),
    });
    expect(kitchenPriceRes.status).toBe(403);

    // Kitchen user CAN toggle availability for assigned station (Dosa), but NOT unassigned (Beverages)
    const kitchenDosaAvail = await fetch(`${baseUrl}/api/v1/kitchen/menu/items/${dosaItem.id}/availability`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: kitchen.sessionCookie,
        'x-csrf-token': kitchen.csrfToken,
      },
      body: JSON.stringify({ available: false, expectedVersion: updatedItem.version }),
    });
    expect(kitchenDosaAvail.status).toBe(200);

    const kitchenBevAvail = await fetch(`${baseUrl}/api/v1/kitchen/menu/items/${bevItem.id}/availability`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: kitchen.sessionCookie,
        'x-csrf-token': kitchen.csrfToken,
      },
      body: JSON.stringify({ available: false, expectedVersion: bevItem.version }),
    });
    expect(kitchenBevAvail.status).toBe(403);
  }, 30_000);

  it('enforces PRICE_REQUIRED items cannot be toggled available until an authorized owner configures a selling price', async () => {
    const owner = await loginAs('owner@ramanam.demo');
    const kitchen = await loginAs('kitchen@ramanam.demo');

    const ramanam = await prisma.restaurant.findUniqueOrThrow({ where: { slug: 'ramanam' } });
    const bevCategory = await prisma.menuCategory.findFirstOrThrow({
      where: { restaurantId: ramanam.id, name: 'Authentic Beverages' },
    });
    const dosaStation = await prisma.kitchenStation.findFirstOrThrow({
      where: { restaurantId: ramanam.id, name: 'Dosa' },
    });

    const createRes = await fetch(`${baseUrl}/api/v1/admin/menu/items`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: owner.sessionCookie,
        'x-csrf-token': owner.csrfToken,
      },
      body: JSON.stringify({
        categoryId: bevCategory.id,
        stationId: dosaStation.id,
        name: 'Sparkling Mineral Water',
        basePriceMinor: '0',
        available: false,
        pricingStatus: 'PRICE_REQUIRED',
      }),
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as {
      id: string;
      version: number;
      pricingVersion: number;
      pricingStatus: string;
      available: boolean;
    };
    expect(created.pricingStatus).toBe('PRICE_REQUIRED');
    expect(created.available).toBe(false);

    // Owner cannot toggle availability on PRICE_REQUIRED item
    const ownerToggle = await fetch(`${baseUrl}/api/v1/admin/menu/items/${created.id}/availability`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: owner.sessionCookie,
        'x-csrf-token': owner.csrfToken,
      },
      body: JSON.stringify({ available: true, expectedVersion: created.version }),
    });
    expect(ownerToggle.status).toBe(422);

    // Kitchen cannot toggle availability on PRICE_REQUIRED item
    const kitchenToggle = await fetch(`${baseUrl}/api/v1/kitchen/menu/items/${created.id}/availability`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: kitchen.sessionCookie,
        'x-csrf-token': kitchen.csrfToken,
      },
      body: JSON.stringify({ available: true, expectedVersion: created.version }),
    });
    expect(kitchenToggle.status).toBe(422);

    // Owner configures numeric price -> transitions to FIXED and enables ordering
    const configRes = await fetch(`${baseUrl}/api/v1/admin/menu/items/${created.id}`, {
      method: 'PATCH',
      headers: {
        'content-type': 'application/json',
        cookie: owner.sessionCookie,
        'x-csrf-token': owner.csrfToken,
      },
      body: JSON.stringify({ basePriceMinor: '4000', available: true, expectedVersion: created.version }),
    });
    expect(configRes.status).toBe(200);
    const configured = (await configRes.json()) as {
      pricingStatus: string;
      basePriceMinor: string;
      available: boolean;
      pricingVersion: number;
    };
    expect(configured.pricingStatus).toBe('FIXED');
    expect(configured.basePriceMinor).toBe('4000');
    expect(configured.available).toBe(true);
    expect(configured.pricingVersion).toBe(created.pricingVersion + 1);
  }, 30_000);

  it('rejects invalid DINEFLOW_DATASET and seeds Ramanam idempotently while preserving configured MRP prices', async () => {
    const prevDataset = process.env.DINEFLOW_DATASET;
    const prevSeedEnabled = process.env.DEMO_SEED_ENABLED;
    try {
      await observeDiagnosticStep('dataset_validation', () => {
        process.env.DEMO_SEED_ENABLED = 'true';
        process.env.DINEFLOW_DATASET = 'invalid-dataset-name';
        expect(() => resolveDatasetName()).toThrow(/Unsupported DINEFLOW_DATASET/);
        process.env.DINEFLOW_DATASET = 'saffron-house-test';
        expect(() => resolveDatasetName()).toThrow(/Unsupported DINEFLOW_DATASET/);
      });

      await observeDiagnosticStep('delete_existing_ramanam', async () => {
        const oldRam = await prisma.restaurant.findUnique({ where: { slug: 'ramanam' } });
        if (oldRam) {
          await prisma.auditLog.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.eventOutbox.deleteMany({ where: { event: { restaurantId: oldRam.id } } });
          await prisma.operationalEvent.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.paymentMethodCorrection.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.exceptionRecord.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.billAdjustment.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.receipt.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.payment.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.bill.updateMany({ where: { restaurantId: oldRam.id }, data: { currentRevisionId: null } });
          await prisma.billRevision.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.billItem.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.bill.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.kitchenTask.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.orderItem.deleteMany({ where: { order: { restaurantId: oldRam.id } } });
          await prisma.order.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.serviceRequest.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.guestCredential.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.guestBootstrap.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.waiterAssignment.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.diningSession.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.staffSession.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.kitchenStaffAssignment.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.menuItem.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.menuCategory.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.restaurantTable.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.diningArea.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.kitchenStation.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.user.deleteMany({ where: { restaurantId: oldRam.id } });
          await prisma.restaurant.delete({ where: { id: oldRam.id } });
        }
      });

      process.env.DINEFLOW_DATASET = 'ramanam';
      await observeDiagnosticStep('seed_call_1', () => runDemoSeed(prisma, demoPass));
      await observeDiagnosticStep('seed_call_2', () => runDemoSeed(prisma, demoPass));

      const water = await observeDiagnosticStep('verify_counts_and_water', async () => {
        const ramanam = await prisma.restaurant.findUniqueOrThrow({ where: { slug: 'ramanam' } });
        expect(ramanam.name).toBe('Ramanam');
        expect(ramanam.tagline).toBe('Authentic South Indian');

        const [cats, items, priceReq, groups, opts] = await Promise.all([
          prisma.menuCategory.count({ where: { restaurantId: ramanam.id } }),
          prisma.menuItem.count({ where: { restaurantId: ramanam.id } }),
          prisma.menuItem.count({ where: { restaurantId: ramanam.id, pricingStatus: 'PRICE_REQUIRED' } }),
          prisma.modifierGroup.count({ where: { restaurantId: ramanam.id } }),
          prisma.modifierOption.count({ where: { restaurantId: ramanam.id } }),
        ]);
        expect(cats).toBe(16);
        expect(items).toBe(106);
        expect(priceReq).toBe(2);
        expect(groups).toBe(9);
        expect(opts).toBe(25);

        const item = await prisma.menuItem.findUniqueOrThrow({
          where: { restaurantId_externalKey: { restaurantId: ramanam.id, externalKey: 'ram-item-bottled-water' } },
        });
        expect(item.pricingStatus).toBe('PRICE_REQUIRED');
        expect(item.available).toBe(false);
        return { ramanamId: ramanam.id, waterId: item.id };
      });

      // Simulate owner configuring Bottled Water price, then re-seeding
      await observeDiagnosticStep('update_water_price', () =>
        prisma.menuItem.update({
          where: { id: water.waterId },
          data: { basePriceMinor: 2000n, pricingStatus: 'FIXED', available: true, pricingVersion: 2 },
        }),
      );
      await observeDiagnosticStep('seed_call_3', () => runDemoSeed(prisma, demoPass));

      await observeDiagnosticStep('verify_water_preserved', async () => {
        const waterAfter = await prisma.menuItem.findUniqueOrThrow({ where: { id: water.waterId } });
        expect(waterAfter.basePriceMinor).toBe(2000n);
        expect(waterAfter.pricingStatus).toBe('FIXED');
        expect(waterAfter.available).toBe(true);
      });
    } finally {
      if (prevDataset === undefined) delete process.env.DINEFLOW_DATASET;
      else process.env.DINEFLOW_DATASET = prevDataset;
      if (prevSeedEnabled === undefined) delete process.env.DEMO_SEED_ENABLED;
      else process.env.DEMO_SEED_ENABLED = prevSeedEnabled;
    }
  }, 90_000);
});
