import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(new URL('../../../../../../apps/api/package.json', import.meta.url));
require('reflect-metadata');
const { Test } = require('@nestjs/testing');
import { AppModule } from '../../../../../../apps/api/src/app.module.js';
import { GlobalHttpExceptionFilter } from '../../../../../../apps/api/src/common/filters/http-exception.filter.js';
import { requestIdMiddleware } from '../../../../../../apps/api/src/common/middleware/request-id.middleware.js';
import { PrismaService } from '../../../../../../apps/api/src/database/prisma.service.js';
import { runDemoSeed } from '../../../../../../apps/api/src/database/seed.js';
import { assertSafeIntegrationTestDatabase } from '../../../../../../apps/api/src/database/test-db-guard.js';

describe('M2E zero-total finalization policy probe (owned disposable PostgreSQL)', () => {
  let app: any;
  let prisma: PrismaService;
  let baseUrl: string;
const password = process.env.DEMO_STAFF_PASSWORD;
if (!password) throw new Error('Set DEMO_STAFF_PASSWORD for the disposable probe database.');

  beforeAll(async () => {
    if (!process.env.TEST_DATABASE_URL) throw new Error('TEST_DATABASE_URL must be run-owned and disposable');
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    const expressApp = app.getHttpAdapter().getInstance() as { set: (key: string, value: unknown) => void };
    expressApp.set('trust proxy', false);
    app.setGlobalPrefix('api/v1');
    app.use(requestIdMiddleware);
    app.useGlobalFilters(new GlobalHttpExceptionFilter());
    await app.listen(0, '127.0.0.1');
    const addr = app.getHttpServer().address();
    baseUrl = `http://127.0.0.1:${typeof addr === 'string' ? 3000 : addr!.port}/api/v1`;
    prisma = moduleRef.get(PrismaService);
    await assertSafeIntegrationTestDatabase(prisma);
    process.env.DEMO_SEED_ENABLED = 'true';
    process.env.DINEFLOW_DATASET = 'ramanam';
    await runDemoSeed(prisma, password);
  }, 60000);

  afterAll(async () => { await app?.close(); });

  async function login(login: string) {
    const response = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ login, password }),
    });
    expect(response.status).toBe(200);
    const cookies = response.headers.getSetCookie();
    const cookie = cookies.map((value) => value.split(';')[0] ?? '')
      .find((value) => value.startsWith('df_staff_session='));
    const body = await response.json() as { csrfToken: string; user: { id: string } };
    if (!cookie) throw new Error('Staff session cookie missing');
    return { cookie, csrf: body.csrfToken, userId: body.user.id };
  }

  it('allows an empty bill to finalize at zero, then rejects settlement and leaves it FINALIZED without a M2E recovery path', async () => {
    const waiter = await login('waiter@ramanam.demo');
    const cashier = await login('cashier@ramanam.demo');
    const restaurant = await prisma.restaurant.findUniqueOrThrow({ where: { slug: 'ramanam' } });
    const table = await prisma.restaurantTable.findFirstOrThrow({ where: { restaurantId: restaurant.id, tableNumber: 'T8' } });

    const opened = await fetch(`${baseUrl}/staff/sessions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf,
        'idempotency-key': `m2e-zero-open-${Date.now()}`,
      },
      body: JSON.stringify({ tableId: table.id, guestCount: 1, primaryWaiterId: waiter.userId }),
    });
    expect(opened.status).toBe(201);
    const session = await opened.json() as { id: string; billId: string };

    const sessionRow = await prisma.diningSession.findUniqueOrThrow({ where: { id: session.id } });
    const begun = await fetch(`${baseUrl}/billing/sessions/${session.id}/begin-checkout`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf,
        'idempotency-key': `m2e-zero-begin-${Date.now()}`,
      },
      body: JSON.stringify({ expectedVersion: sessionRow.version }),
    });
    expect([200, 201]).toContain(begun.status);
    const beginDetail = await begun.json() as { version: number; totalMinor: string; blockers: unknown[] };
    expect(beginDetail.totalMinor).toBe('0');
    expect(beginDetail.blockers).toHaveLength(0);

    const finalizedResponse = await fetch(`${baseUrl}/billing/bills/${session.billId}/finalize`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf,
        'idempotency-key': `m2e-zero-finalize-${Date.now()}`,
      },
      body: JSON.stringify({ expectedVersion: beginDetail.version }),
    });
    expect([200, 201]).toContain(finalizedResponse.status);
    const finalized = await finalizedResponse.json() as { status: string; totalMinor: string; currentRevisionId: string; canSettle: boolean };
    expect(finalized.status).toBe('FINALIZED');
    expect(finalized.totalMinor).toBe('0');
    expect(finalized.canSettle).toBe(true);

    const rejected = await fetch(`${baseUrl}/billing/bills/${session.billId}/settle`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf,
        'idempotency-key': `m2e-zero-settle-${Date.now()}`,
      },
      body: JSON.stringify({
        billRevisionId: finalized.currentRevisionId, method: 'CASH', amountMinor: '0', cashTenderMinor: '0', outcome: 'CONFIRMED',
      }),
    });
    expect(rejected.status).toBe(400);

    const persisted = await prisma.bill.findUniqueOrThrow({ where: { id: session.billId } });
    expect(persisted.status).toBe('FINALIZED');
    expect(persisted.totalMinor).toBe(0n);
    expect(await prisma.payment.count({ where: { billId: session.billId } })).toBe(0);
    expect(await prisma.receipt.count({ where: { billId: session.billId } })).toBe(0);
    const result = {
      runId: process.env.DINEFLOW_VERIFY_RUN_ID,
      database: new URL(process.env.TEST_DATABASE_URL!).pathname.slice(1),
      sessionOpenHttpStatus: opened.status,
      beginCheckoutHttpStatus: begun.status,
      finalizeHttpStatus: finalizedResponse.status,
      observed: {
        billStatus: persisted.status,
        totalMinor: persisted.totalMinor.toString(),
        canSettle: finalized.canSettle,
        zeroSettlementHttpStatus: rejected.status,
        payments: 0,
        receipts: 0,
        m2eTerminalState: true,
      },
    };
    writeFileSync(
      path.join(path.dirname(fileURLToPath(import.meta.url)), `zero-total-${process.env.DINEFLOW_VERIFY_RUN_ID}.json`),
      `${JSON.stringify(result, null, 2)}\n`,
      'utf8',
    );
    console.log(JSON.stringify({ result: 'CONFIRMED_ZERO_TOTAL_TERMINAL_STATE', ...result }));
  }, 60000);
});
