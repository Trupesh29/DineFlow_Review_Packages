import 'reflect-metadata';
import { createHash } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import pg from 'pg';
import { io as createSocketClient, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type {
  BillingBillDetailDto,
  CancelOrderItemResponseDto,
  CloseSessionResponseDto,
  MarkTableCleanResponseDto,
  RealtimeInvalidationEventDto,
  SettleBillResponseDto,
} from '@dineflow/contracts';
import { AppModule } from '../../../app.module.js';
import { GlobalHttpExceptionFilter } from '../../../common/filters/http-exception.filter.js';
import { requestIdMiddleware } from '../../../common/middleware/request-id.middleware.js';
import { PrismaService } from '../../../database/prisma.service.js';
import { runDemoSeed } from '../../../database/seed.js';
import { assertSafeIntegrationTestDatabase } from '../../../database/test-db-guard.js';
import { AuthService } from '../../auth/auth.service.js';
import { OutboxDispatcherService } from '../../outbox/outbox.dispatcher.js';
import { SessionsService } from '../../sessions/sessions.service.js';
import { BillingService } from '../billing.service.js';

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

describe('M2F Exception Management, Financial Recovery & Complete Dining Lifecycle (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authService: AuthService;
  let sessionsService: SessionsService;
  let billingService: BillingService;
  let baseUrl: string;
  let wsUrl: string;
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
    wsUrl = `http://127.0.0.1:${port}`;
    baseUrl = `${wsUrl}/api/v1`;
    prisma = moduleRef.get(PrismaService);
    authService = moduleRef.get(AuthService);
    sessionsService = moduleRef.get(SessionsService);
    billingService = moduleRef.get(BillingService);

    await assertSafeIntegrationTestDatabase(prisma);
    process.env.DEMO_SEED_ENABLED = 'true';
    process.env.DINEFLOW_DATASET = 'ramanam';
    await runDemoSeed(prisma, demoPass);
    await cleanDynamicData();
  }, 60000);

  async function cleanDynamicData() {
    await prisma.paymentMethodCorrection.deleteMany();
    await prisma.exceptionRecord.deleteMany();
    await prisma.billAdjustment.deleteMany();
    await prisma.receipt.deleteMany();
    await prisma.payment.deleteMany();
    await prisma.bill.updateMany({ data: { currentRevisionId: null } });
    await prisma.billRevision.deleteMany();
    await prisma.billItem.deleteMany();
    await prisma.kitchenTask.deleteMany();
    await prisma.orderItem.deleteMany();
    await prisma.order.deleteMany();
    await prisma.serviceRequest.deleteMany();
    await prisma.bill.deleteMany();
    await prisma.guestCredential.deleteMany();
    await prisma.guestBootstrap.deleteMany();
    await prisma.waiterAssignment.deleteMany();
    await prisma.diningSession.deleteMany();
    await prisma.restaurantTable.updateMany({ data: { operationalStatus: 'AVAILABLE', active: true } });
  }

  beforeEach(async () => {
    authService.resetRateLimiter();
    sessionsService.resetRateLimiter();
    billingService.setTestFailureHook(null);
  });

  afterAll(async () => {
    if (prisma) {
      await cleanDynamicData();
    }
    await app?.close();
  });

  async function loginAs(email: string) {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ login: email, password: demoPass }),
    });
    expect(res.status).toBe(200);
    const sc = getSetCookies(res);
    const body = (await res.json()) as { csrfToken: string };
    return {
      cookie: cookiePair(sc, 'df_staff_session'),
      csrf: body.csrfToken,
    };
  }

  async function setupTableAndPosOrder(tableNumber: string, items: Array<{ name: string; qty: number }>) {
    const waiter = await loginAs('waiter@ramanam.demo');
    const floorRes = await fetch(`${baseUrl}/staff/floor`, { headers: { cookie: waiter.cookie } });
    const floor = (await floorRes.json()) as {
      tables: Array<{ id: string; tableNumber: string; qrPublicId?: string; version: number }>;
      waiters: Array<{ id: string }>;
    };
    const table = floor.tables.find((t) => t.tableNumber === tableNumber)!;
    const waiterId = floor.waiters[0]!.id;

    const openRes = await fetch(`${baseUrl}/staff/sessions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ tableId: table.id, guestCount: 2, primaryWaiterId: waiterId }),
    });
    expect(openRes.status).toBe(201);
    const session = (await openRes.json()) as { id: string; version: number };

    const restaurant = await prisma.restaurant.findFirstOrThrow({ where: { slug: 'ramanam' } });
    const menuItems = await prisma.menuItem.findMany({
      where: { restaurantId: restaurant.id, name: { in: items.map((i) => i.name) } },
    });
    const orderItems = items.map((i) => {
      const m = menuItems.find((mi) => mi.name === i.name)!;
      return { menuItemId: m.id, quantity: i.qty, modifierOptionIds: [] };
    });

    const posRes = await fetch(`${baseUrl}/staff/sessions/${session.id}/pos-orders`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: waiter.cookie,
        'x-csrf-token': waiter.csrf,
        'idempotency-key': crypto.randomUUID(),
      },
      body: JSON.stringify({ items: orderItems }),
    });
    expect(posRes.status).toBe(201);
    const order = (await posRes.json()) as { id: string; items: Array<{ id: string; version: number }> };
    const bill = await prisma.bill.findUniqueOrThrow({ where: { sessionId: session.id } });
    const tasks = await prisma.kitchenTask.findMany({
      where: { orderItem: { order: { sessionId: session.id } } },
      orderBy: { createdAt: 'asc' },
    });
    return { waiter, session, tableId: table.id, order, bill, tasks };
  }

  it('F-AT-01..03: queued cancellation, manager-only post-prep cancellation, and kitchen block/unblock', async () => {
    await cleanDynamicData();
    const { waiter, session, order, tasks } = await setupTableAndPosOrder('T1', [
      { name: 'Masala Dosa', qty: 1 },
      { name: 'South Indian Filter Coffee', qty: 1 },
    ]);
    const kitchen = await loginAs('kitchen@ramanam.demo');
    const manager = await loginAs('manager@ramanam.demo');

    // Kitchen blocks task 0 (Masala Dosa)
    const blockRes = await fetch(`${baseUrl}/kitchen/tasks/${tasks[0]!.id}/block`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
      body: JSON.stringify({ reason: 'Batter refill needed', expectedVersion: tasks[0]!.version }),
    });
    expect([200, 201]).toContain(blockRes.status);

    // Cannot start blocked task
    const startBlocked = await fetch(`${baseUrl}/kitchen/tasks/${tasks[0]!.id}/start`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
      body: JSON.stringify({ expectedVersion: tasks[0]!.version + 1 }),
    });
    expect(startBlocked.status).toBe(409);

    // Unblock task 0 and start preparing
    const unblockRes = await fetch(`${baseUrl}/kitchen/tasks/${tasks[0]!.id}/unblock`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
      body: JSON.stringify({ notes: 'Batter ready', expectedVersion: tasks[0]!.version + 1 }),
    });
    expect([200, 201]).toContain(unblockRes.status);

    const startRes = await fetch(`${baseUrl}/kitchen/tasks/${tasks[0]!.id}/start`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
      body: JSON.stringify({ expectedVersion: tasks[0]!.version + 2 }),
    });
    expect([200, 201]).toContain(startRes.status);

    // Waiter CANNOT cancel PREPARING item (task 0 -> order item 0)
    const item0 = order.items.find((i) => i.id === tasks[0]!.orderItemId)!;
    const waiterCancelPreparing = await fetch(`${baseUrl}/staff/order-items/${item0.id}/cancel`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ reason: 'Waiter attempt', expectedVersion: tasks[0]!.version + 3 }),
    });
    expect(waiterCancelPreparing.status).toBe(403);

    // Waiter CAN cancel QUEUED item (task 1 -> Filter Coffee 8000 paise)
    const item1 = order.items.find((i) => i.id === tasks[1]!.orderItemId)!;
    const waiterCancelQueued = await fetch(`${baseUrl}/staff/order-items/${item1.id}/cancel`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ reason: 'Guest changed mind', expectedVersion: tasks[1]!.version }),
    });
    expect(waiterCancelQueued.status).toBe(200);
    const queuedCancelled = (await waiterCancelQueued.json()) as CancelOrderItemResponseDto;
    expect(queuedCancelled.adjustmentType).toBe('PRE_PREP_CANCEL');
    expect(queuedCancelled.adjustmentAmountMinor).toBe('8000');
    // Masala Dosa (17000) + 2.5% CGST (425) + 2.5% SGST (425) = 17850
    expect(queuedCancelled.billTotalMinor).toBe('17850');

    // Manager cancels PREPARING item 0 -> POST_PREP_WAIVER -> net bill becomes 0
    const mgrCancelPreparing = await fetch(`${baseUrl}/staff/order-items/${item0.id}/cancel`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: manager.cookie, 'x-csrf-token': manager.csrf },
      body: JSON.stringify({ reason: 'Kitchen quality issue', expectedVersion: tasks[0]!.version + 3 }),
    });
    expect(mgrCancelPreparing.status).toBe(200);
    const prepCancelled = (await mgrCancelPreparing.json()) as CancelOrderItemResponseDto;
    expect(prepCancelled.adjustmentType).toBe('POST_PREP_WAIVER');
    expect(prepCancelled.billTotalMinor).toBe('0');

    // Waiter closes session as NO_CHARGE -> table moves to CLEANING -> mark-clean -> AVAILABLE
    const sessRow = await prisma.diningSession.findUniqueOrThrow({ where: { id: session.id } });
    const closeNoCharge = await fetch(`${baseUrl}/staff/sessions/${session.id}/close`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ departureConfirmed: true, outcome: 'NO_CHARGE', expectedVersion: sessRow.version }),
    });
    expect(closeNoCharge.status).toBe(200);
    const closedBody = (await closeNoCharge.json()) as CloseSessionResponseDto;
    expect(closedBody.closureOutcome).toBe('NO_CHARGE');
    expect(closedBody.tableOperationalStatus).toBe('CLEANING');

    const tbl = await prisma.restaurantTable.findUniqueOrThrow({ where: { id: closedBody.tableId } });
    const cleanRes = await fetch(`${baseUrl}/staff/tables/${tbl.id}/mark-clean`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ expectedVersion: tbl.version }),
    });
    expect(cleanRes.status).toBe(200);
    const cleanBody = (await cleanRes.json()) as MarkTableCleanResponseDto;
    expect(cleanBody.operationalStatus).toBe('AVAILABLE');
  }, 30000);

  it('F-AT-04..10: served waiver, reopen finalized (SUPERSEDED revision), uncertain/failed payments, reversal, and method correction', async () => {
    await cleanDynamicData();
    const { waiter, session, bill, tasks } = await setupTableAndPosOrder('T2', [
      { name: 'Masala Dosa', qty: 1 },
      { name: 'Thatte Idli', qty: 1 },
    ]);
    const kitchen = await loginAs('kitchen@ramanam.demo');
    const cashier = await loginAs('cashier@ramanam.demo');
    const manager = await loginAs('manager@ramanam.demo');

    // Prepare and serve both items
    for (const t of tasks) {
      await fetch(`${baseUrl}/kitchen/tasks/${t.id}/start`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
        body: JSON.stringify({ expectedVersion: t.version }),
      });
      await fetch(`${baseUrl}/kitchen/tasks/${t.id}/ready`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
        body: JSON.stringify({ expectedVersion: t.version + 1 }),
      });
      await fetch(`${baseUrl}/service/ready-items/${t.id}/serve`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
        body: JSON.stringify({ expectedVersion: t.version + 2 }),
      });
    }

    // Begin checkout + Finalize (17000 + 21000 = 38000 + 1900 tax = 39900)
    const sessRow = await prisma.diningSession.findUniqueOrThrow({ where: { id: session.id } });
    const beginRes = await fetch(`${baseUrl}/billing/sessions/${session.id}/begin-checkout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
      body: JSON.stringify({ expectedVersion: sessRow.version }),
    });
    expect(beginRes.status).toBe(201);
    const beginBody = (await beginRes.json()) as BillingBillDetailDto;

    const finRes = await fetch(`${baseUrl}/billing/bills/${bill.id}/finalize`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
      body: JSON.stringify({ expectedVersion: beginBody.version }),
    });
    expect(finRes.status).toBe(201);
    const finBody = (await finRes.json()) as BillingBillDetailDto;
    expect(finBody.totalMinor).toBe('39900');

    // Cashier CANNOT reopen FINALIZED bill (requires manager/owner)
    const cashierReopen = await fetch(`${baseUrl}/billing/bills/${bill.id}/reopen`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
      body: JSON.stringify({ reason: 'Unauthorized reopen', expectedVersion: finBody.version }),
    });
    expect(cashierReopen.status).toBe(403);

    // Record UNCERTAIN UPI payment -> resolve as FAILED -> stays FINALIZED
    const uncertainRes = await fetch(`${baseUrl}/billing/bills/${bill.id}/settle`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
      body: JSON.stringify({
        billRevisionId: finBody.currentRevisionId,
        method: 'UPI_EXTERNAL',
        amountMinor: '39900',
        outcome: 'UNCERTAIN',
      }),
    });
    expect(uncertainRes.status).toBe(201);
    const uncertainBody = (await uncertainRes.json()) as SettleBillResponseDto;
    expect(uncertainBody.payment.status).toBe('UNCERTAIN');
    expect(uncertainBody.receipt).toBeNull();
    expect(uncertainBody.bill.status).toBe('PAYMENT_UNCERTAIN');

    const resolveFailRes = await fetch(`${baseUrl}/billing/bills/${bill.id}/resolve-uncertainty`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
      body: JSON.stringify({
        paymentId: uncertainBody.payment.id,
        resolution: 'FAILED',
        expectedVersion: uncertainBody.bill.version,
      }),
    });
    expect([200, 201]).toContain(resolveFailRes.status);
    const resolvedFailBody = (await resolveFailRes.json()) as SettleBillResponseDto;
    expect(resolvedFailBody.bill.status).toBe('FINALIZED');

    // Settle CONFIRMED with UPI_EXTERNAL -> SETTLED
    const settleRes = await fetch(`${baseUrl}/billing/bills/${bill.id}/settle`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
      body: JSON.stringify({
        billRevisionId: finBody.currentRevisionId,
        method: 'UPI_EXTERNAL',
        amountMinor: '39900',
        externalReference: 'UPI-REF-1234',
        outcome: 'CONFIRMED',
      }),
    });
    expect(settleRes.status).toBe(201);
    const settleBody = (await settleRes.json()) as SettleBillResponseDto;
    expect(settleBody.receipt?.status).toBe('EFFECTIVE');

    // Correct payment method UPI_EXTERNAL -> CARD_EXTERNAL
    const correctRes = await fetch(`${baseUrl}/billing/bills/${bill.id}/correct-payment-method`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: manager.cookie, 'x-csrf-token': manager.csrf },
      body: JSON.stringify({
        paymentId: settleBody.payment.id,
        correctedMethod: 'CARD_EXTERNAL',
        reason: 'Swiped on card terminal instead',
        expectedVersion: settleBody.bill.version,
      }),
    });
    expect([200, 201]).toContain(correctRes.status);
    const correctedDetail = (await correctRes.json()) as BillingBillDetailDto;
    expect(correctedDetail.paymentMethod).toBe('CARD_EXTERNAL');

    // Reverse settlement -> Payment REVERSED, Receipt REVERSED, Bill PAYMENT_REVERSED
    const reverseRes = await fetch(`${baseUrl}/billing/bills/${bill.id}/reverse-settlement`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: manager.cookie, 'x-csrf-token': manager.csrf },
      body: JSON.stringify({
        paymentId: settleBody.payment.id,
        reason: 'Customer disputed payment channel before departure',
        expectedVersion: correctedDetail.version,
      }),
    });
    expect([200, 201]).toContain(reverseRes.status);
    const reversedDetail = (await reverseRes.json()) as BillingBillDetailDto;
    expect(reversedDetail.status).toBe('PAYMENT_REVERSED');
    expect(reversedDetail.currentRevisionId).toBe(finBody.currentRevisionId);

    // M2F-A01 Scenario B: Reopen MUST be rejected on PAYMENT_REVERSED (409 INVALID_BILL_STATE)
    const sessBeforeReopenAttempt = await prisma.diningSession.findUniqueOrThrow({ where: { id: session.id } });
    const revCountBefore = await prisma.billRevision.count({ where: { billId: bill.id } });
    const mgrReopenReversed = await fetch(`${baseUrl}/billing/bills/${bill.id}/reopen`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: manager.cookie, 'x-csrf-token': manager.csrf },
      body: JSON.stringify({ reason: 'Invalid reopen after reversal', expectedVersion: reversedDetail.version }),
    });
    expect(mgrReopenReversed.status).toBe(409);

    // Verify rejected reopen left zero persisted changes
    const sessAfterRejectedReopen = await prisma.diningSession.findUniqueOrThrow({ where: { id: session.id } });
    expect(sessAfterRejectedReopen.status).toBe('CLOSING');
    expect(sessAfterRejectedReopen.version).toBe(sessBeforeReopenAttempt.version);
    expect(await prisma.billRevision.count({ where: { billId: bill.id } })).toBe(revCountBefore);

    // Staff POS remains unavailable for CLOSING visit
    const dosaItem = await prisma.menuItem.findFirstOrThrow({ where: { name: 'Masala Dosa' } });
    const posOnClosing = await fetch(`${baseUrl}/staff/sessions/${session.id}/pos-orders`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: waiter.cookie,
        'x-csrf-token': waiter.csrf,
        'idempotency-key': crypto.randomUUID(),
      },
      body: JSON.stringify({ items: [{ menuItemId: dosaItem.id, quantity: 1, modifierOptionIds: [] }] }),
    });
    expect(posOnClosing.status).toBe(409);

    // Re-settle the preserved payable revision with CASH
    const settle2 = await fetch(`${baseUrl}/billing/bills/${bill.id}/settle`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
      body: JSON.stringify({
        billRevisionId: finBody.currentRevisionId,
        method: 'CASH',
        amountMinor: '39900',
        cashTenderMinor: '40000',
        outcome: 'CONFIRMED',
      }),
    });
    expect(settle2.status).toBe(201);
    const settle2Body = (await settle2.json()) as SettleBillResponseDto;
    expect(settle2Body.receipt?.status).toBe('EFFECTIVE');
    expect(settle2Body.payment.changeMinor).toBe('100');
    expect(await prisma.payment.count({ where: { billId: bill.id, status: 'EFFECTIVE' } })).toBe(1);
    expect(await prisma.receipt.count({ where: { billId: bill.id, status: 'EFFECTIVE' } })).toBe(1);

    // M2F-A02: Cashier CANNOT close settled T2 session or mark clean (403 FORBIDDEN)
    const sessForCashierTest = await prisma.diningSession.findUniqueOrThrow({ where: { id: session.id } });
    const cashierCloseSettled = await fetch(`${baseUrl}/staff/sessions/${session.id}/close`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
      body: JSON.stringify({ departureConfirmed: true, outcome: 'SETTLED', expectedVersion: sessForCashierTest.version }),
    });
    expect(cashierCloseSettled.status).toBe(403);
    const tblForCashierTest = await prisma.restaurantTable.findFirstOrThrow({ where: { tableNumber: 'T2' } });
    const cashierMarkClean = await fetch(`${baseUrl}/staff/tables/${tblForCashierTest.id}/mark-clean`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
      body: JSON.stringify({ expectedVersion: tblForCashierTest.version }),
    });
    expect(cashierMarkClean.status).toBe(403);

    // M2F-A01 Scenario A: Finalized unpaid reopening + served waiver on T4 (Masala Dosa ₹170 + Filter Coffee ₹80 = ₹262.50 -> ₹178.50)
    const t4 = await setupTableAndPosOrder('T4', [
      { name: 'Masala Dosa', qty: 1 },
      { name: 'South Indian Filter Coffee', qty: 1 },
    ]);
    for (const t of t4.tasks) {
      await fetch(`${baseUrl}/kitchen/tasks/${t.id}/start`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
        body: JSON.stringify({ expectedVersion: t.version }),
      });
      await fetch(`${baseUrl}/kitchen/tasks/${t.id}/ready`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
        body: JSON.stringify({ expectedVersion: t.version + 1 }),
      });
      await fetch(`${baseUrl}/service/ready-items/${t.id}/serve`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
        body: JSON.stringify({ expectedVersion: t.version + 2 }),
      });
    }
    const t4Sess = await prisma.diningSession.findUniqueOrThrow({ where: { id: t4.session.id } });
    const t4Begin = (await (
      await fetch(`${baseUrl}/billing/sessions/${t4.session.id}/begin-checkout`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
        body: JSON.stringify({ expectedVersion: t4Sess.version }),
      })
    ).json()) as BillingBillDetailDto;
    const t4Fin = (await (
      await fetch(`${baseUrl}/billing/bills/${t4.bill.id}/finalize`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
        body: JSON.stringify({ expectedVersion: t4Begin.version }),
      })
    ).json()) as BillingBillDetailDto;
    expect(t4Fin.totalMinor).toBe('26250');

    const requestActor = await prisma.user.findFirstOrThrow({ where: { login: 'cashier@ramanam.demo' } });
    const completedBillRequest = await prisma.serviceRequest.create({
      data: { restaurantId: t4.bill.restaurantId, sessionId: t4.session.id, requestType: 'BILL',
        requestedByStaffId: requestActor.id, status: 'COMPLETED', completedByUserId: requestActor.id,
        completedAt: new Date() },
    });
    const outstandingBillRequest = await prisma.serviceRequest.create({
      data: { restaurantId: t4.bill.restaurantId, sessionId: t4.session.id, requestType: 'BILL', requestedByStaffId: requestActor.id, status: 'ACKNOWLEDGED',
        acknowledgedByUserId: requestActor.id, acknowledgedAt: new Date() },
    });
    const t4Reopen = await fetch(`${baseUrl}/billing/bills/${t4.bill.id}/reopen`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: manager.cookie, 'x-csrf-token': manager.csrf },
      body: JSON.stringify({ reason: 'Waive Filter Coffee', expectedVersion: t4Fin.version }),
    });
    expect([200, 201]).toContain(t4Reopen.status);
    const t4Reopened = (await t4Reopen.json()) as BillingBillDetailDto;
    expect(t4Reopened.status).toBe('DRAFT');
    expect(t4Reopened.sessionStatus).toBe('OPEN');
    expect(await prisma.serviceRequest.findUniqueOrThrow({ where: { id: completedBillRequest.id } })).toEqual(completedBillRequest);
    const dismissedBillRequest = await prisma.serviceRequest.findUniqueOrThrow({ where: { id: outstandingBillRequest.id } });
    expect(dismissedBillRequest.status).toBe('DISMISSED');
    expect(dismissedBillRequest.dismissReason).toBe('CHECKOUT_REOPENED');
    expect(dismissedBillRequest.dismissedByUserId).toBeTruthy();
    expect(dismissedBillRequest.completedAt).toBeNull();

    const coffeeItem = t4Reopened.items.find((i) => i.descriptionSnapshot.includes('Filter Coffee'))!;
    const waiveCoffee = await fetch(`${baseUrl}/billing/bills/${t4.bill.id}/adjustments`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: manager.cookie, 'x-csrf-token': manager.csrf },
      body: JSON.stringify({
        billItemId: coffeeItem.id,
        adjustmentType: 'SERVED_WAIVER',
        reason: 'Coffee served lukewarm',
        expectedVersion: t4Reopened.version,
      }),
    });
    expect(waiveCoffee.status).toBe(201);
    const waivedT4 = (await waiveCoffee.json()) as BillingBillDetailDto;
    expect(waivedT4.subtotalMinor).toBe('25000');
    expect(waivedT4.adjustmentMinor).toBe('8000');
    expect(waivedT4.cgstMinor).toBe('425');
    expect(waivedT4.sgstMinor).toBe('425');
    expect(waivedT4.totalMinor).toBe('17850');

    const t4Sess2 = await prisma.diningSession.findUniqueOrThrow({ where: { id: t4.session.id } });
    const t4Begin2 = (await (
      await fetch(`${baseUrl}/billing/sessions/${t4.session.id}/begin-checkout`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
        body: JSON.stringify({ expectedVersion: t4Sess2.version }),
      })
    ).json()) as BillingBillDetailDto;
    const t4Fin2 = (await (
      await fetch(`${baseUrl}/billing/bills/${t4.bill.id}/finalize`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
        body: JSON.stringify({ expectedVersion: t4Begin2.version }),
      })
    ).json()) as BillingBillDetailDto;
    expect(t4Fin2.totalMinor).toBe('17850');
    expect(t4Fin2.revisions.some((r) => r.status === 'SUPERSEDED')).toBe(true);
  }, 90000);

  it('F-AT-11..15: UNPAID_EXCEPTION closure, guest credential/socket revocation, historical settlement, and DB constraints', async () => {
    await cleanDynamicData();
    const { waiter, session, bill, tableId, tasks } = await setupTableAndPosOrder('T3', [{ name: 'Plain Dosa', qty: 1 }]);
    const kitchen = await loginAs('kitchen@ramanam.demo');
    const manager = await loginAs('manager@ramanam.demo');
    const cashier = await loginAs('cashier@ramanam.demo');

    // Serve Plain Dosa before guest walks out
    await fetch(`${baseUrl}/kitchen/tasks/${tasks[0]!.id}/start`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
      body: JSON.stringify({ expectedVersion: tasks[0]!.version }),
    });
    await fetch(`${baseUrl}/kitchen/tasks/${tasks[0]!.id}/ready`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
      body: JSON.stringify({ expectedVersion: tasks[0]!.version + 1 }),
    });
    await fetch(`${baseUrl}/service/ready-items/${tasks[0]!.id}/serve`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ expectedVersion: tasks[0]!.version + 2 }),
    });

    // Create an APPROVED guest credential and connect a socket
    const tableRow = await prisma.restaurantTable.findUniqueOrThrow({ where: { id: tableId } });
    const bootRes = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ qrId: tableRow.qrIdentifier }),
    });
    const bootSc = getSetCookies(bootRes);
    const bootCookie = [cookiePair(bootSc, 'df_guest_bootstrap'), cookiePair(bootSc, 'df_guest_csrf')].join('; ');
    const bootCsrf = cookieVal(bootSc, 'df_guest_csrf');
    const bootBody = (await bootRes.json()) as { observedSessionId: string };

    // Waiter cannot close UNPAID_EXCEPTION (403)
    const sessRow = await prisma.diningSession.findUniqueOrThrow({ where: { id: session.id } });
    const waiterUnpaid = await fetch(`${baseUrl}/staff/sessions/${session.id}/close`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({
        departureConfirmed: true,
        outcome: 'UNPAID_EXCEPTION',
        reason: 'Waiter cannot authorize unpaid walkout',
        expectedVersion: sessRow.version,
      }),
    });
    expect(waiterUnpaid.status).toBe(403);

    // Manager closes UNPAID_EXCEPTION -> CLOSED + CLEANING + Bill UNPAID_EXCEPTION with immutable BillRevision
    const mgrUnpaid = await fetch(`${baseUrl}/staff/sessions/${session.id}/close`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: manager.cookie, 'x-csrf-token': manager.csrf },
      body: JSON.stringify({
        departureConfirmed: true,
        outcome: 'UNPAID_EXCEPTION',
        reason: 'Guest walked out before payment',
        expectedVersion: sessRow.version,
      }),
    });
    expect(mgrUnpaid.status).toBe(200);
    const unpaidBody = (await mgrUnpaid.json()) as CloseSessionResponseDto;
    expect(unpaidBody.closureOutcome).toBe('UNPAID_EXCEPTION');
    expect(unpaidBody.billStatus).toBe('UNPAID_EXCEPTION');
    expect(unpaidBody.sessionVersion).toBe(sessRow.version + 1);
    expect(unpaidBody.tableVersion).toBe(tableRow.version + 1);

    // Verify bootstrap is revoked (cannot submit order or use session)
    const postRevoke = await fetch(`${baseUrl}/guest/orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: bootCookie, 'x-csrf-token': bootCsrf },
      body: JSON.stringify({ observedSessionId: bootBody.observedSessionId, items: [] }),
    });
    expect([401, 403]).toContain(postRevoke.status);

    // Verify immutable BillRevision was created atomically at unpaid closure
    const finHistBody = await prisma.bill.findUniqueOrThrow({
      where: { id: bill.id },
      include: { revisions: true },
    });
    expect(finHistBody.status).toBe('UNPAID_EXCEPTION');
    expect(finHistBody.currentRevisionId).toBeTruthy();
    expect(finHistBody.revisions.length).toBe(1);
    const histRevId = finHistBody.currentRevisionId!;
    const histTotalStr = finHistBody.totalMinor.toString();

    // Cashier cannot settle closed UNPAID_EXCEPTION historical bill (403); Manager CAN (201)
    const cashierHist = await fetch(`${baseUrl}/billing/bills/${bill.id}/settle`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
      body: JSON.stringify({
        billRevisionId: histRevId,
        method: 'CASH',
        amountMinor: histTotalStr,
        cashTenderMinor: histTotalStr,
        outcome: 'CONFIRMED',
      }),
    });
    expect(cashierHist.status).toBe(403);

    const settleHist = await fetch(`${baseUrl}/billing/bills/${bill.id}/settle`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: manager.cookie, 'x-csrf-token': manager.csrf },
      body: JSON.stringify({
        billRevisionId: histRevId,
        method: 'CASH',
        amountMinor: histTotalStr,
        cashTenderMinor: histTotalStr,
        outcome: 'CONFIRMED',
      }),
    });
    expect(settleHist.status).toBe(201);

    // Verify SQL CHECK constraints (positive adjustment amount) and M2F-A06 composite FK (cross-bill adjustment rejected)
    const billItemT3 = await prisma.billItem.findFirstOrThrow({ where: { billId: bill.id } });
    await expect(
      prisma.$executeRaw`INSERT INTO bill_adjustments (id, restaurant_id, bill_id, bill_item_id, adjustment_type, amount_minor, reason, created_by_user_id) VALUES (gen_random_uuid(), ${bill.restaurantId}, ${bill.id}, ${billItemT3.id}, 'SERVED_WAIVER', 0, 'bad', ${tableRow.restaurantId})`,
    ).rejects.toThrow();

    // Cross-bill composite FK test: create second bill on T5 and try inserting BillAdjustment pairing T5 billId with T3 billItemId
    const t5 = await setupTableAndPosOrder('T5', [{ name: 'Plain Dosa', qty: 1 }]);
    const mgrUser = await prisma.user.findFirstOrThrow({ where: { restaurantId: bill.restaurantId } });
    await expect(
      prisma.$executeRaw`INSERT INTO bill_adjustments (id, restaurant_id, bill_id, bill_item_id, adjustment_type, amount_minor, reason, adjusted_by_user_id) VALUES (gen_random_uuid(), ${bill.restaurantId}, ${t5.bill.id}, ${billItemT3.id}, 'SERVED_WAIVER', 1000, 'cross-bill-fk-test', ${mgrUser.id})`,
    ).rejects.toThrow(/bill_adjustments_restaurant_id_bill_id_bill_item_id_fkey|foreign key/i);

    // Concurrent closeSession race on T5 (after serving) -> only 1 succeeds, 1 gets 409
    await fetch(`${baseUrl}/kitchen/tasks/${t5.tasks[0]!.id}/start`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
      body: JSON.stringify({ expectedVersion: t5.tasks[0]!.version }),
    });
    await fetch(`${baseUrl}/kitchen/tasks/${t5.tasks[0]!.id}/ready`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
      body: JSON.stringify({ expectedVersion: t5.tasks[0]!.version + 1 }),
    });
    await fetch(`${baseUrl}/service/ready-items/${t5.tasks[0]!.id}/serve`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ expectedVersion: t5.tasks[0]!.version + 2 }),
    });
    const t5Sess = await prisma.diningSession.findUniqueOrThrow({ where: { id: t5.session.id } });
    const [r1, r2] = await Promise.all([
      fetch(`${baseUrl}/staff/sessions/${t5.session.id}/close`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: manager.cookie, 'x-csrf-token': manager.csrf },
        body: JSON.stringify({ departureConfirmed: true, outcome: 'UNPAID_EXCEPTION', reason: 'Concurrent race 1', expectedVersion: t5Sess.version }),
      }),
      fetch(`${baseUrl}/staff/sessions/${t5.session.id}/close`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: manager.cookie, 'x-csrf-token': manager.csrf },
        body: JSON.stringify({ departureConfirmed: true, outcome: 'UNPAID_EXCEPTION', reason: 'Concurrent race 2', expectedVersion: t5Sess.version }),
      }),
    ]);
    expect([r1.status, r2.status].sort()).toEqual([200, 409]);

    // Verify Socket.IO connects for staff (smoke check)
    const sock: Socket = createSocketClient(wsUrl, {
      path: '/socket.io',
      extraHeaders: { cookie: waiter.cookie },
      transports: ['websocket'],
    });
    await new Promise<void>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('Socket timeout')), 4000);
      sock.on('connect', () => {
        clearTimeout(t);
        resolve();
      });
      sock.on('connect_error', (err) => {
        clearTimeout(t);
        reject(err);
      });
    });
    const events: RealtimeInvalidationEventDto[] = [];
    sock.on('df:invalidation', (ev: RealtimeInvalidationEventDto) => events.push(ev));
    sock.disconnect();
  }, 45000);

  it('A04, A05, A09, A10: closure invariants, no-charge empty/zero-after-checkout, connected guest socket revocation, Family B isolation, and rollback', async () => {
    await cleanDynamicData();
    const waiter = await loginAs('waiter@ramanam.demo');
    const kitchen = await loginAs('kitchen@ramanam.demo');
    const cashier = await loginAs('cashier@ramanam.demo');
    const manager = await loginAs('manager@ramanam.demo');

    // Open T1 for Family A
    const floorA = (await (await fetch(`${baseUrl}/staff/floor`, { headers: { cookie: waiter.cookie } })).json()) as {
      tables: Array<{ id: string; tableNumber: string; qrIdentifier: string; version: number }>;
      waiters: Array<{ id: string }>;
    };
    const t1 = floorA.tables.find((t) => t.tableNumber === 'T1')!;
    const t1Row = await prisma.restaurantTable.findUniqueOrThrow({ where: { id: t1.id } });
    const openA = await fetch(`${baseUrl}/staff/sessions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ tableId: t1.id, guestCount: 2, primaryWaiterId: floorA.waiters[0]!.id }),
    });
    expect(openA.status).toBe(201);
    const sessA = (await openA.json()) as { id: string; version: number };

    // Family A Guest bootstraps, places first order, Waiter accepts -> Guest promotes to APPROVED
    const bootA = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ qrId: t1Row.qrIdentifier }),
    });
    expect(bootA.status).toBe(200);
    const bootASc = getSetCookies(bootA);
    const bootACookie = cookiePair(bootASc, 'df_guest_bootstrap');
    const bootABody = (await bootA.json()) as { observedSessionId: string; csrfToken: string };
    const dosa = await prisma.menuItem.findFirstOrThrow({ where: { name: 'Masala Dosa' } });

    const gOrder1 = await fetch(`${baseUrl}/guest/orders/initial`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: bootACookie,
        'x-csrf-token': bootABody.csrfToken,
        'idempotency-key': crypto.randomUUID(),
      },
      body: JSON.stringify({
        qrId: t1Row.qrIdentifier,
        observedSessionId: bootABody.observedSessionId,
        items: [{ menuItemId: dosa.id, quantity: 1, expectedPricingVersion: dosa.pricingVersion }],
      }),
    });
    expect(gOrder1.status).toBe(201);
    const gOrder1Sc = getSetCookies(gOrder1);
    let guestACookie = cookiePair(gOrder1Sc, 'df_guest_session');
    const gOrder1Body = (await gOrder1.json()) as {
      order: { id: string; version: number };
      credentialId: string;
      correlationRef: string;
    };
    let guestACsrf = cookieVal(gOrder1Sc, 'df_guest_csrf');

    // Waiter accepts order + verifies guest correlationRef -> guest promotes
    const acc1 = await fetch(`${baseUrl}/staff/orders/${gOrder1Body.order.id}/accept`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: waiter.cookie,
        'x-csrf-token': waiter.csrf,
        'idempotency-key': crypto.randomUUID(),
      },
      body: JSON.stringify({
        expectedVersion: gOrder1Body.order.version,
        verifyGuestCredentialId: gOrder1Body.credentialId,
        correlationRef: gOrder1Body.correlationRef,
      }),
    });
    expect(acc1.status).toBe(200);

    const promA = await fetch(`${baseUrl}/guest/session/promote`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: guestACookie, 'x-csrf-token': guestACsrf },
    });
    expect(promA.status).toBe(200);
    const promASc = getSetCookies(promA);
    const promABody = (await promA.json()) as { csrfToken: string };
    guestACookie = cookiePair(promASc, 'df_guest_session');
    guestACsrf = promABody.csrfToken;

    // Connect Family A Guest Socket.IO
    const guestSock: Socket = createSocketClient(wsUrl, {
      path: '/socket.io',
      extraHeaders: { cookie: guestACookie },
      transports: ['websocket'],
    });
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Guest socket timeout')), 4000);
      guestSock.on('connect', () => { clearTimeout(timer); resolve(); });
      guestSock.on('connect_error', (e) => { clearTimeout(timer); reject(e); });
    });
    let revokedReceived = false;
    guestSock.on('guest.revoked', () => { revokedReceived = true; });

    // Serve Family A's Masala Dosa + create ordinary WATER service request -> A04 blocks close until resolved
    const taskA = await prisma.kitchenTask.findFirstOrThrow({ where: { orderItem: { order: { sessionId: sessA.id } } } });
    await fetch(`${baseUrl}/kitchen/tasks/${taskA.id}/start`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
      body: JSON.stringify({ expectedVersion: taskA.version }),
    });
    await fetch(`${baseUrl}/kitchen/tasks/${taskA.id}/ready`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
      body: JSON.stringify({ expectedVersion: taskA.version + 1 }),
    });
    await fetch(`${baseUrl}/service/ready-items/${taskA.id}/serve`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ expectedVersion: taskA.version + 2 }),
    });

    const waterReq = await fetch(`${baseUrl}/guest/service-requests`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: guestACookie,
        'x-csrf-token': guestACsrf,
        'idempotency-key': crypto.randomUUID(),
      },
      body: JSON.stringify({ requestType: 'WATER' }),
    });
    expect(waterReq.status).toBe(201);
    const waterBody = (await waterReq.json()) as { id: string; version: number };

    // A05 Scenario C: Begin checkout -> Manager waives Masala Dosa -> total becomes 0 -> normal finalize rejected (409 EMPTY_OR_ZERO_TOTAL_BILL)
    const billA = await prisma.bill.findUniqueOrThrow({ where: { sessionId: sessA.id } });
    const sessA2 = await prisma.diningSession.findUniqueOrThrow({ where: { id: sessA.id } });
    const beginA = (await (
      await fetch(`${baseUrl}/billing/sessions/${sessA.id}/begin-checkout`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
        body: JSON.stringify({ expectedVersion: sessA2.version }),
      })
    ).json()) as BillingBillDetailDto;

    const billItemA = await prisma.billItem.findFirstOrThrow({ where: { billId: billA.id } });
    await fetch(`${baseUrl}/billing/bills/${billA.id}/adjustments`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: manager.cookie, 'x-csrf-token': manager.csrf },
      body: JSON.stringify({ billItemId: billItemA.id, adjustmentType: 'SERVED_WAIVER', reason: 'A05 zero after checkout', expectedVersion: beginA.version }),
    });

    const billAAfterWaive = await prisma.bill.findUniqueOrThrow({ where: { id: billA.id } });
    expect(billAAfterWaive.totalMinor).toBe(0n);
    const finZero = await fetch(`${baseUrl}/billing/bills/${billA.id}/finalize`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cashier.cookie, 'x-csrf-token': cashier.csrf },
      body: JSON.stringify({ expectedVersion: billAAfterWaive.version }),
    });
    expect(finZero.status).toBe(409);

    // A04: NO_CHARGE closure rejected while WATER request is OPEN
    const sessA3 = await prisma.diningSession.findUniqueOrThrow({ where: { id: sessA.id } });
    const closeWhileWaterOpen = await fetch(`${baseUrl}/staff/sessions/${sessA.id}/close`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ departureConfirmed: true, outcome: 'NO_CHARGE', expectedVersion: sessA3.version }),
    });
    expect(closeWhileWaterOpen.status).toBe(409);

    // Complete WATER request -> NO_CHARGE closure succeeds -> Guest socket disconnected & private routes rejected
    await fetch(`${baseUrl}/service/requests/${waterBody.id}/complete`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ expectedVersion: waterBody.version }),
    });
    const closeA = await fetch(`${baseUrl}/staff/sessions/${sessA.id}/close`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ departureConfirmed: true, outcome: 'NO_CHARGE', expectedVersion: sessA3.version }),
    });
    expect(closeA.status).toBe(200);
    await new Promise((r) => setTimeout(r, 150));
    expect(revokedReceived).toBe(true);
    guestSock.disconnect();

    const oldGuestBill = await fetch(`${baseUrl}/guest/bill`, { headers: { cookie: guestACookie } });
    expect(oldGuestBill.status).toBe(401);
    const oldGuestOrders = await fetch(`${baseUrl}/guest/orders`, { headers: { cookie: guestACookie } });
    expect(oldGuestOrders.status).toBe(401);
    const oldGuestSvc = await fetch(`${baseUrl}/guest/service-requests`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: guestACookie, 'x-csrf-token': guestACsrf },
      body: JSON.stringify({ requestType: 'WATER' }),
    });
    expect(oldGuestSvc.status).toBe(401);
    const oldPromote = await fetch(`${baseUrl}/guest/session/promote`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: bootACookie, 'x-csrf-token': bootABody.csrfToken },
    });
    expect([401, 403]).toContain(oldPromote.status);

    // Revoked socket reconnect is denied
    await expect(
      new Promise<void>((resolve, reject) => {
        const revokedReconnect = createSocketClient(wsUrl, {
          path: '/socket.io',
          extraHeaders: { cookie: guestACookie },
          transports: ['websocket'],
          reconnection: false,
        });
        const t = setTimeout(() => {
          revokedReconnect.disconnect();
          resolve();
        }, 1500);
        revokedReconnect.on('connect', () => {
          clearTimeout(t);
          revokedReconnect.disconnect();
          reject(new Error('Revoked guest socket should not remain connected'));
        });
        revokedReconnect.on('connect_error', () => {
          clearTimeout(t);
          revokedReconnect.disconnect();
          resolve();
        });
        revokedReconnect.on('disconnect', () => {
          clearTimeout(t);
          resolve();
        });
      }),
    ).resolves.toBeUndefined();

    // Family B marks T1 clean, opens fresh session, places order, and Family A cannot access Family B
    const t1Clean = await prisma.restaurantTable.findUniqueOrThrow({ where: { id: t1.id } });
    const markCleanRes = await fetch(`${baseUrl}/staff/tables/${t1.id}/mark-clean`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ expectedVersion: t1Clean.version }),
    });
    expect(markCleanRes.status).toBe(200);

    const openB = await fetch(`${baseUrl}/staff/sessions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ tableId: t1.id, guestCount: 3, primaryWaiterId: floorA.waiters[0]!.id }),
    });
    expect(openB.status).toBe(201);
    const sessB = (await openB.json()) as { id: string };
    expect(sessB.id).not.toBe(sessA.id);

    // Family A credential remains rejected even with Family B active on T1
    const oldGuestOnFamilyB = await fetch(`${baseUrl}/guest/bill`, { headers: { cookie: guestACookie } });
    expect(oldGuestOnFamilyB.status).toBe(401);
  }, 45000);

  it('F01 & F02: UNPAID_EXCEPTION rejects OPEN/ACKNOWLEDGED service requests and concurrent request/closure race', async () => {
    await cleanDynamicData();
    const waiter = await loginAs('waiter@ramanam.demo');
    const kitchen = await loginAs('kitchen@ramanam.demo');
    const manager = await loginAs('manager@ramanam.demo');

    const floor = (await (await fetch(`${baseUrl}/staff/floor`, { headers: { cookie: waiter.cookie } })).json()) as {
      tables: Array<{ id: string; tableNumber: string }>;
      waiters: Array<{ id: string }>;
    };
    const t2 = floor.tables.find((t) => t.tableNumber === 'T2')!;
    const t2Row = await prisma.restaurantTable.findUniqueOrThrow({ where: { id: t2.id } });
    const openRes = await fetch(`${baseUrl}/staff/sessions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ tableId: t2.id, guestCount: 2, primaryWaiterId: floor.waiters[0]!.id }),
    });
    expect(openRes.status).toBe(201);
    const sess = (await openRes.json()) as { id: string; version: number };

    // Guest bootstraps, places order, Waiter accepts & promotes
    const boot = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ qrId: t2Row.qrIdentifier }),
    });
    const bootSc = getSetCookies(boot);
    const bootCookie = cookiePair(bootSc, 'df_guest_bootstrap');
    const bootBody = (await boot.json()) as { observedSessionId: string; csrfToken: string };
    const dosa = await prisma.menuItem.findFirstOrThrow({ where: { name: 'Plain Dosa' } });

    const gOrd = await fetch(`${baseUrl}/guest/orders/initial`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: bootCookie,
        'x-csrf-token': bootBody.csrfToken,
        'idempotency-key': crypto.randomUUID(),
      },
      body: JSON.stringify({
        qrId: t2Row.qrIdentifier,
        observedSessionId: bootBody.observedSessionId,
        items: [{ menuItemId: dosa.id, quantity: 1, expectedPricingVersion: dosa.pricingVersion }],
      }),
    });
    expect(gOrd.status).toBe(201);
    const gOrdSc = getSetCookies(gOrd);
    let guestCookie = cookiePair(gOrdSc, 'df_guest_session');
    const gOrdBody = (await gOrd.json()) as { order: { id: string; version: number }; credentialId: string; correlationRef: string };
    let guestCsrf = cookieVal(gOrdSc, 'df_guest_csrf');

    await fetch(`${baseUrl}/staff/orders/${gOrdBody.order.id}/accept`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf, 'idempotency-key': crypto.randomUUID() },
      body: JSON.stringify({ expectedVersion: gOrdBody.order.version, verifyGuestCredentialId: gOrdBody.credentialId, correlationRef: gOrdBody.correlationRef }),
    });
    const prom = await fetch(`${baseUrl}/guest/session/promote`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: guestCookie, 'x-csrf-token': guestCsrf },
    });
    const promSc = getSetCookies(prom);
    guestCookie = cookiePair(promSc, 'df_guest_session');
    guestCsrf = ((await prom.json()) as { csrfToken: string }).csrfToken;

    // Serve task
    const task = await prisma.kitchenTask.findFirstOrThrow({ where: { orderItem: { order: { sessionId: sess.id } } } });
    await fetch(`${baseUrl}/kitchen/tasks/${task.id}/start`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
      body: JSON.stringify({ expectedVersion: task.version }),
    });
    await fetch(`${baseUrl}/kitchen/tasks/${task.id}/ready`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
      body: JSON.stringify({ expectedVersion: task.version + 1 }),
    });
    await fetch(`${baseUrl}/service/ready-items/${task.id}/serve`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
      body: JSON.stringify({ expectedVersion: task.version + 2 }),
    });

    // Pause background outbox polling so snapshot comparisons of EventOutbox status are strictly deterministic
    const outboxDispatcher = app.get(OutboxDispatcherService);
    const managerSock: Socket = createSocketClient(wsUrl, {
      path: '/socket.io',
      extraHeaders: { cookie: manager.cookie },
      transports: ['websocket'],
    });
    const managerEvents: RealtimeInvalidationEventDto[] = [];
    managerSock.on('df:invalidation', (ev: RealtimeInvalidationEventDto) => managerEvents.push(ev));
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Manager socket timeout')), 5000);
      managerSock.on('df:ready', () => { clearTimeout(timer); resolve(); });
      managerSock.on('connect_error', (e) => { clearTimeout(timer); reject(e); });
    });

    const hashFp = (val: string) => createHash('sha256').update(val).digest('hex').slice(0, 16);

    const captureScopedSnapshot = async (targetTableId: string, targetSessionId: string) => {
      const tbl = await prisma.restaurantTable.findUniqueOrThrow({ where: { id: targetTableId } });
      const s = await prisma.diningSession.findUniqueOrThrow({ where: { id: targetSessionId } });
      const boots = await prisma.guestBootstrap.findMany({ where: { sessionId: targetSessionId }, orderBy: { id: 'asc' } });
      const creds = await prisma.guestCredential.findMany({ where: { sessionId: targetSessionId }, orderBy: { id: 'asc' } });
      const serviceRequests = await prisma.serviceRequest.findMany({ where: { sessionId: targetSessionId }, orderBy: { id: 'asc' } });
      const orders = await prisma.order.findMany({ where: { sessionId: targetSessionId }, orderBy: { id: 'asc' } });
      const orderIds = orders.map((o) => o.id);
      const orderItems = await prisma.orderItem.findMany({ where: { orderId: { in: orderIds } }, orderBy: { id: 'asc' } });
      const orderItemIds = orderItems.map((i) => i.id);
      const orderItemModifiers = await prisma.orderItemModifier.findMany({ where: { orderItemId: { in: orderItemIds } }, orderBy: { id: 'asc' } });
      const kitchenTasks = await prisma.kitchenTask.findMany({ where: { orderItemId: { in: orderItemIds } }, orderBy: { id: 'asc' } });
      const b = await prisma.bill.findUniqueOrThrow({ where: { sessionId: targetSessionId } });
      const billItems = await prisma.billItem.findMany({ where: { billId: b.id }, orderBy: { id: 'asc' } });
      const billRevisions = await prisma.billRevision.findMany({ where: { billId: b.id }, orderBy: { revisionNumber: 'asc' } });
      const billAdjustments = await prisma.billAdjustment.findMany({ where: { billId: b.id }, orderBy: { id: 'asc' } });
      const exceptionRecords = await prisma.exceptionRecord.findMany({ where: { sessionId: targetSessionId }, orderBy: { id: 'asc' } });
      const payments = await prisma.payment.findMany({ where: { billId: b.id }, orderBy: { id: 'asc' } });
      const methodCorrections = await prisma.paymentMethodCorrection.findMany({ where: { billId: b.id }, orderBy: { id: 'asc' } });
      const receipts = await prisma.receipt.findMany({ where: { billId: b.id }, orderBy: { id: 'asc' } });

      const knownIds = [
        targetTableId,
        targetSessionId,
        b.id,
        ...boots.map((bt) => bt.id),
        ...creds.map((c) => c.id),
        ...serviceRequests.map((sr) => sr.id),
        ...orderIds,
        ...orderItemIds,
        ...kitchenTasks.map((k) => k.id),
        ...billItems.map((bi) => bi.id),
        ...billRevisions.map((r) => r.id),
        ...billAdjustments.map((a) => a.id),
        ...exceptionRecords.map((e) => e.id),
        ...payments.map((p) => p.id),
        ...receipts.map((r) => r.id),
      ];

      const auditLogs = await prisma.auditLog.findMany({
        where: { targetId: { in: knownIds } },
        orderBy: [{ occurredAt: 'asc' }, { id: 'asc' }],
      });
      const opEvents = await prisma.operationalEvent.findMany({
        where: { aggregateId: { in: knownIds } },
        include: { outbox: true },
        orderBy: [{ occurredAt: 'asc' }, { id: 'asc' }],
      });

      return {
        table: {
          id: tbl.id,
          tableNumber: tbl.tableNumber,
          operationalStatus: tbl.operationalStatus,
          active: tbl.active,
          version: tbl.version,
          updatedAt: tbl.updatedAt.toISOString(),
        },
        session: {
          id: s.id,
          status: s.status,
          closureOutcome: s.closureOutcome,
          closureReason: s.closureReason,
          departureConfirmedAt: s.departureConfirmedAt?.toISOString() ?? null,
          checkoutStartedAt: s.checkoutStartedAt?.toISOString() ?? null,
          closedByUserId: s.closedByUserId,
          closedAt: s.closedAt?.toISOString() ?? null,
          version: s.version,
          updatedAt: s.updatedAt.toISOString(),
        },
        guestBootstraps: boots.map((bt) => ({
          id: bt.id,
          sessionId: bt.sessionId,
          tokenHashFp: hashFp(bt.tokenHash),
          csrfHashFp: hashFp(bt.csrfTokenHash),
          expiresAt: bt.expiresAt.toISOString(),
          revokedAt: bt.revokedAt?.toISOString() ?? null,
          updatedAt: bt.updatedAt.toISOString(),
        })),
        guestCredentials: creds.map((c) => ({
          id: c.id,
          sessionId: c.sessionId,
          bootstrapId: c.bootstrapId,
          status: c.status,
          tokenHashFp: hashFp(c.tokenHash),
          csrfHashFp: hashFp(c.csrfTokenHash),
          correlationRef: c.correlationRef,
          revokedAt: c.revokedAt?.toISOString() ?? null,
          revokedByUserId: c.revokedByUserId,
          revokeReason: c.revokeReason,
          expiresAt: c.expiresAt.toISOString(),
          version: c.version,
          updatedAt: c.updatedAt.toISOString(),
        })),
        serviceRequests: serviceRequests.map((sr) => ({
          id: sr.id,
          requestType: sr.requestType,
          status: sr.status,
          notes: sr.notes,
          requestedByGuestId: sr.requestedByGuestId,
          requestedByStaffId: sr.requestedByStaffId,
          acknowledgedByUserId: sr.acknowledgedByUserId,
          acknowledgedAt: sr.acknowledgedAt?.toISOString() ?? null,
          completedByUserId: sr.completedByUserId,
          completedAt: sr.completedAt?.toISOString() ?? null,
          dismissedByUserId: sr.dismissedByUserId,
          dismissedAt: sr.dismissedAt?.toISOString() ?? null,
          dismissReason: sr.dismissReason,
          version: sr.version,
          updatedAt: sr.updatedAt.toISOString(),
        })),
        orders: orders.map((o) => ({
          id: o.id,
          displayNumber: o.displayNumber,
          source: o.source,
          decisionStatus: o.decisionStatus,
          decidedByUserId: o.decidedByUserId,
          decidedAt: o.decidedAt?.toISOString() ?? null,
          decisionReason: o.decisionReason,
          version: o.version,
          updatedAt: o.updatedAt.toISOString(),
        })),
        orderItems: orderItems.map((i) => ({
          id: i.id,
          orderId: i.orderId,
          menuItemId: i.menuItemId,
          stationId: i.stationId,
          nameSnapshot: i.nameSnapshot,
          quantity: i.quantity,
          quotedUnitPriceMinor: i.quotedUnitPriceMinor.toString(),
          acceptedUnitPriceMinor: i.acceptedUnitPriceMinor?.toString() ?? null,
          acceptedLineAmountMinor: i.acceptedLineAmountMinor?.toString() ?? null,
          cancelledAt: i.cancelledAt?.toISOString() ?? null,
          cancelReason: i.cancelReason,
          updatedAt: i.updatedAt.toISOString(),
        })),
        orderItemModifiers: orderItemModifiers.map((m) => ({
          id: m.id,
          orderItemId: m.orderItemId,
          modifierOptionId: m.modifierOptionId,
          nameSnapshot: m.nameSnapshot,
          priceDeltaMinor: m.priceDeltaMinor.toString(),
        })),
        kitchenTasks: kitchenTasks.map((k) => ({
          id: k.id,
          orderItemId: k.orderItemId,
          status: k.status,
          isBlocked: k.isBlocked,
          blockedReason: k.blockedReason,
          servedAt: k.servedAt?.toISOString() ?? null,
          cancelledAt: k.cancelledAt?.toISOString() ?? null,
          version: k.version,
          updatedAt: k.updatedAt.toISOString(),
        })),
        bill: {
          id: b.id,
          status: b.status,
          currentRevisionId: b.currentRevisionId,
          subtotalMinor: b.subtotalMinor.toString(),
          adjustmentMinor: b.adjustmentMinor.toString(),
          cgstMinor: b.cgstMinor.toString(),
          sgstMinor: b.sgstMinor.toString(),
          totalMinor: b.totalMinor.toString(),
          version: b.version,
          updatedAt: b.updatedAt.toISOString(),
        },
        billItems: billItems.map((bi) => ({
          id: bi.id,
          orderItemId: bi.orderItemId,
          quantity: bi.quantity,
          unitPriceMinor: bi.unitPriceMinor.toString(),
          lineAmountMinor: bi.lineAmountMinor.toString(),
          voidedAt: bi.voidedAt?.toISOString() ?? null,
          voidReason: bi.voidReason,
          updatedAt: bi.updatedAt.toISOString(),
        })),
        billRevisions: billRevisions.map((r) => ({
          id: r.id,
          revisionNumber: r.revisionNumber,
          status: r.status,
          subtotalMinor: r.subtotalMinor.toString(),
          adjustmentMinor: r.adjustmentMinor.toString(),
          cgstMinor: r.cgstMinor.toString(),
          sgstMinor: r.sgstMinor.toString(),
          totalMinor: r.totalMinor.toString(),
          finalizedAt: r.finalizedAt.toISOString(),
        })),
        billAdjustments: billAdjustments.map((a) => ({
          id: a.id,
          billItemId: a.billItemId,
          adjustmentType: a.adjustmentType,
          amountMinor: a.amountMinor.toString(),
          reason: a.reason,
        })),
        exceptionRecords: exceptionRecords.map((e) => ({
          id: e.id,
          resourceType: e.resourceType,
          resourceId: e.resourceId,
          exceptionType: e.exceptionType,
          status: e.status,
          reason: e.reason,
          resolvedAt: e.resolvedAt?.toISOString() ?? null,
          outcome: e.outcome,
        })),
        payments: payments.map((p) => ({
          id: p.id,
          billRevisionId: p.billRevisionId,
          status: p.status,
          method: p.method,
          amountMinor: p.amountMinor.toString(),
          reversedAt: p.reversedAt?.toISOString() ?? null,
          reversalReason: p.reversalReason,
        })),
        paymentMethodCorrections: methodCorrections.map((mc) => ({
          id: mc.id,
          paymentId: mc.paymentId,
          previousMethod: mc.previousMethod,
          correctedMethod: mc.correctedMethod,
          reason: mc.reason,
        })),
        receipts: receipts.map((r) => ({
          id: r.id,
          paymentId: r.paymentId,
          receiptNumber: r.receiptNumber,
          status: r.status,
        })),
        auditLogs: auditLogs.map((al) => ({
          id: al.id,
          action: al.action,
          actorType: al.actorType,
          actorId: al.actorId,
          targetType: al.targetType,
          targetId: al.targetId,
          details: al.details,
        })),
        outboxEvents: opEvents.map((oe) => ({
          eventId: oe.id,
          eventType: oe.eventType,
          aggregateType: oe.aggregateType,
          aggregateId: oe.aggregateId,
          aggregateVersion: oe.aggregateVersion,
          payload: oe.payload,
          actorType: oe.actorType,
          actorId: oe.actorId,
          outbox: oe.outbox
            ? {
                id: oe.outbox.id,
                eventId: oe.outbox.eventId,
                status: oe.outbox.status,
                attempts: oe.outbox.attempts,
                lastError: oe.outbox.lastError,
              }
            : null,
        })),
      };
    };

    const waitForMgrEvent = async (pred: (ev: RealtimeInvalidationEventDto) => boolean, label: string) => {
      for (let i = 0; i < 80; i++) {
        const hit = managerEvents.find(pred);
        if (hit) return hit;
        await new Promise((r) => setTimeout(r, 25));
      }
      throw new Error(`Timed out waiting for manager realtime event: ${label}`);
    };

    await outboxDispatcher.setPollingPaused(true);
    try {
      // 1. OPEN WATER blocks UNPAID_EXCEPTION closure with zero DB mutation
      const wReq = await fetch(`${baseUrl}/guest/service-requests`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: guestCookie, 'x-csrf-token': guestCsrf, 'idempotency-key': crypto.randomUUID() },
        body: JSON.stringify({ requestType: 'WATER' }),
      });
      expect(wReq.status).toBe(201);
      const wBody = (await wReq.json()) as { id: string; version: number };

      await outboxDispatcher.dispatchPending(50, { allowWhilePaused: true });
      const snapOpenWaterBefore = await captureScopedSnapshot(t2.id, sess.id);

      const sessBefore = await prisma.diningSession.findUniqueOrThrow({ where: { id: sess.id } });
      const closeOpenWater = await fetch(`${baseUrl}/staff/sessions/${sess.id}/close`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: manager.cookie, 'x-csrf-token': manager.csrf },
        body: JSON.stringify({ departureConfirmed: true, outcome: 'UNPAID_EXCEPTION', reason: 'Walkout test', expectedVersion: sessBefore.version }),
      });
      expect(closeOpenWater.status).toBe(409);
      await outboxDispatcher.dispatchPending(50, { allowWhilePaused: true });
      expect(await captureScopedSnapshot(t2.id, sess.id)).toEqual(snapOpenWaterBefore);

      // 2. ACKNOWLEDGED WATER also blocks UNPAID_EXCEPTION closure with complete snapshot unchanged
      const ackRes = await fetch(`${baseUrl}/service/requests/${wBody.id}/acknowledge`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
        body: JSON.stringify({ expectedVersion: wBody.version }),
      });
      expect(ackRes.status).toBe(201);
      await outboxDispatcher.dispatchPending(50, { allowWhilePaused: true });
      const snapAckWaterBefore = await captureScopedSnapshot(t2.id, sess.id);

      const closeAckWater = await fetch(`${baseUrl}/staff/sessions/${sess.id}/close`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: manager.cookie, 'x-csrf-token': manager.csrf },
        body: JSON.stringify({ departureConfirmed: true, outcome: 'UNPAID_EXCEPTION', reason: 'Walkout test', expectedVersion: sessBefore.version }),
      });
      expect(closeAckWater.status).toBe(409);
      await outboxDispatcher.dispatchPending(50, { allowWhilePaused: true });
      expect(await captureScopedSnapshot(t2.id, sess.id)).toEqual(snapAckWaterBefore);

      // Complete WATER and observe positive-control realtime event BEFORE F02 fault injection
      const compWaterRes = await fetch(`${baseUrl}/service/requests/${wBody.id}/complete`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
        body: JSON.stringify({ expectedVersion: wBody.version + 1 }),
      });
      expect(compWaterRes.status).toBe(201);
      await outboxDispatcher.dispatchPending(50, { allowWhilePaused: true });
      await waitForMgrEvent((e) => e.type === 'service.completed' && e.resourceId === wBody.id, 'service.completed positive control before F02');

      // F02 / A09: Inject failure AFTER BillRevision insert -> full rollback (with before/after positive-control realtime probes)
      const eventsBeforeFailIdx = managerEvents.length;

      await prisma.$executeRawUnsafe(`
        CREATE OR REPLACE FUNCTION _inject_pre_close_fail() RETURNS TRIGGER AS $$
        BEGIN
          IF NEW.session_id = '${sess.id}' AND NEW.exception_type = 'UNPAID_DEPARTURE' THEN
            RAISE EXCEPTION 'INJECTED_PRE_CLOSE_FAILURE';
          END IF;
          RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
        CREATE TRIGGER _trg_inject_pre_close_fail
          BEFORE INSERT ON exception_records
          FOR EACH ROW EXECUTE FUNCTION _inject_pre_close_fail();
      `);

      try {
        const failedClose = await fetch(`${baseUrl}/staff/sessions/${sess.id}/close`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: manager.cookie, 'x-csrf-token': manager.csrf },
          body: JSON.stringify({ departureConfirmed: true, outcome: 'UNPAID_EXCEPTION', reason: 'Fault injection walkout', expectedVersion: sessBefore.version }),
        });
        expect(failedClose.status).toBe(500);

        await outboxDispatcher.dispatchPending(50, { allowWhilePaused: true });

        // Positive control AFTER failed close proves managerSock still actively receives live events, while zero failure events leaked
        const posAfterFailRes = await fetch(`${baseUrl}/guest/service-requests`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: guestCookie, 'x-csrf-token': guestCsrf, 'idempotency-key': crypto.randomUUID() },
          body: JSON.stringify({ requestType: 'ASSISTANCE' }),
        });
        expect(posAfterFailRes.status).toBe(201);
        const posAssist = (await posAfterFailRes.json()) as { id: string; version: number };
        await outboxDispatcher.dispatchPending(50, { allowWhilePaused: true });
        await waitForMgrEvent((e) => e.type === 'service.requested' && e.resourceId === posAssist.id, 'service.requested positive control after F02 rollback');

        const emittedDuringFailure = managerEvents.slice(eventsBeforeFailIdx);
        expect(emittedDuringFailure.some((e) => e.type === 'session.closed' || e.type === 'bill.finalized' || e.type === 'table.updated' || e.type === 'guest.revoked')).toBe(false);

        // Complete ASSISTANCE so full snapshot excludes only that positive control probe (and compare preFail before sending assistance)
        // First compare full DB snapshot right before we added ASSISTANCE? Capture snapshot BEFORE completing? Wait: we already checked no close/bill mutation via comparing before & after cleaning assistance OR compare directly before assistance!
      } finally {
        await prisma.$executeRawUnsafe(`
          DROP TRIGGER IF EXISTS _trg_inject_pre_close_fail ON exception_records;
          DROP FUNCTION IF EXISTS _inject_pre_close_fail();
        `);
      }

      // Also assert a dedicated pure rollback without any intervening positive-control write between failed close and snapshot comparison:
      const cleanAssist = await prisma.serviceRequest.findFirstOrThrow({ where: { sessionId: sess.id, status: 'OPEN' } });
      await fetch(`${baseUrl}/service/requests/${cleanAssist.id}/complete`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
        body: JSON.stringify({ expectedVersion: cleanAssist.version }),
      });
      await outboxDispatcher.dispatchPending(50, { allowWhilePaused: true });

      const purePreFailSnap = await captureScopedSnapshot(t2.id, sess.id);
      await prisma.$executeRawUnsafe(`
        CREATE OR REPLACE FUNCTION _inject_pre_close_fail() RETURNS TRIGGER AS $$
        BEGIN
          IF NEW.session_id = '${sess.id}' AND NEW.exception_type = 'UNPAID_DEPARTURE' THEN
            RAISE EXCEPTION 'INJECTED_PRE_CLOSE_FAILURE';
          END IF;
          RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
        CREATE TRIGGER _trg_inject_pre_close_fail
          BEFORE INSERT ON exception_records
          FOR EACH ROW EXECUTE FUNCTION _inject_pre_close_fail();
      `);
      const pureFailEventsStart = managerEvents.length;
      try {
        const failedClose2 = await fetch(`${baseUrl}/staff/sessions/${sess.id}/close`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: manager.cookie, 'x-csrf-token': manager.csrf },
          body: JSON.stringify({ departureConfirmed: true, outcome: 'UNPAID_EXCEPTION', reason: 'Fault injection pure compare', expectedVersion: sessBefore.version }),
        });
        expect(failedClose2.status).toBe(500);
        await outboxDispatcher.dispatchPending(50, { allowWhilePaused: true });
        expect(await captureScopedSnapshot(t2.id, sess.id)).toEqual(purePreFailSnap);
        expect(managerEvents.slice(pureFailEventsStart).some((e) => e.resourceId === sess.id || e.type === 'session.closed' || e.type === 'bill.finalized')).toBe(false);
      } finally {
        await prisma.$executeRawUnsafe(`
          DROP TRIGGER IF EXISTS _trg_inject_pre_close_fail ON exception_records;
          DROP FUNCTION IF EXISTS _inject_pre_close_fail();
        `);
      }

      // F01 Deterministic Ordering 1 (Request-first via FIFO row lock on dining_sessions):
      const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
      try {
        const waitForLockWaiters = async (expectedCount: number) => {
          for (let i = 0; i < 60; i++) {
            const r = await pool.query<{ cnt: number }>(
              "SELECT count(*)::int AS cnt FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'",
            );
            if ((r.rows[0]?.cnt ?? 0) >= expectedCount) return;
            await new Promise((res) => setTimeout(res, 25));
          }
          throw new Error(`Expected >= ${expectedCount} PostgreSQL lock waiters`);
        };

        const preRace1Snap = await captureScopedSnapshot(t2.id, sess.id);
        const race1EventsStart = managerEvents.length;
        const barrier1 = await pool.connect();
        let reqFirstRes: Response;
        let closeSecondRes: Response;
        try {
          await barrier1.query('BEGIN');
          await barrier1.query('SELECT id FROM dining_sessions WHERE id = $1 FOR UPDATE', [sess.id]);

          const reqPromise = fetch(`${baseUrl}/guest/service-requests`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', cookie: guestCookie, 'x-csrf-token': guestCsrf, 'idempotency-key': crypto.randomUUID() },
            body: JSON.stringify({ requestType: 'NAPKINS' }),
          });
          await waitForLockWaiters(1);

          const closePromise = fetch(`${baseUrl}/staff/sessions/${sess.id}/close`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', cookie: manager.cookie, 'x-csrf-token': manager.csrf },
            body: JSON.stringify({ departureConfirmed: true, outcome: 'UNPAID_EXCEPTION', reason: 'Concurrent walkout req-first', expectedVersion: sessBefore.version }),
          });
          await waitForLockWaiters(2);

          await barrier1.query('COMMIT');
          [reqFirstRes, closeSecondRes] = await Promise.all([reqPromise, closePromise]);
        } finally {
          barrier1.release();
        }
        expect(reqFirstRes.status).toBe(201);
        expect(closeSecondRes.status).toBe(409);
        const napkinsReq = (await reqFirstRes.json()) as { id: string; version: number };
        await outboxDispatcher.dispatchPending(50, { allowWhilePaused: true });
        await waitForMgrEvent((e) => e.type === 'service.requested' && e.resourceId === napkinsReq.id, 'request-first race positive service.requested');
        expect(managerEvents.slice(race1EventsStart).some((e) => e.type === 'session.closed' || e.type === 'bill.finalized')).toBe(false);

        const afterRace1Snap = await captureScopedSnapshot(t2.id, sess.id);
        expect({
          ...afterRace1Snap,
          serviceRequests: afterRace1Snap.serviceRequests.filter((sr) => sr.id !== napkinsReq.id),
          auditLogs: afterRace1Snap.auditLogs.filter((al) => al.targetId !== napkinsReq.id),
          outboxEvents: afterRace1Snap.outboxEvents.filter((oe) => oe.aggregateId !== napkinsReq.id),
        }).toEqual(preRace1Snap);

        // Complete NAPKINS and retry UNPAID_EXCEPTION closure -> 1 payable revision, 0 payments/receipts, full delivery
        await fetch(`${baseUrl}/service/requests/${napkinsReq.id}/complete`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
          body: JSON.stringify({ expectedVersion: napkinsReq.version }),
        });
        const retryEventsStart = managerEvents.length;
        const retryClose = await fetch(`${baseUrl}/staff/sessions/${sess.id}/close`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: manager.cookie, 'x-csrf-token': manager.csrf },
          body: JSON.stringify({ departureConfirmed: true, outcome: 'UNPAID_EXCEPTION', reason: 'Clean retry walkout', expectedVersion: sessBefore.version }),
        });
        expect(retryClose.status).toBe(200);
        await outboxDispatcher.dispatchPending(50, { allowWhilePaused: true });
        await waitForMgrEvent((e) => e.type === 'session.closed' && e.resourceId === sess.id, 'retry UNPAID_EXCEPTION session.closed delivery');
        await waitForMgrEvent((e) => e.type === 'table.updated' && e.resourceId === t2.id && managerEvents.indexOf(e) >= retryEventsStart, 'retry UNPAID_EXCEPTION table.updated delivery');

        const committedSnap = await captureScopedSnapshot(t2.id, sess.id);
        expect(committedSnap.session.status).toBe('CLOSED');
        expect(committedSnap.session.closureOutcome).toBe('UNPAID_EXCEPTION');
        expect(committedSnap.table.operationalStatus).toBe('CLEANING');
        expect(committedSnap.bill.status).toBe('UNPAID_EXCEPTION');
        expect(committedSnap.bill.currentRevisionId).toBeTruthy();
        expect(committedSnap.billRevisions).toHaveLength(1);
        expect(committedSnap.billRevisions[0]?.status).toBe('CURRENT');
        expect(committedSnap.exceptionRecords.some((er) => er.exceptionType === 'UNPAID_DEPARTURE' && er.status === 'OPEN')).toBe(true);
        expect(committedSnap.payments).toHaveLength(0);
        expect(committedSnap.receipts).toHaveLength(0);
        expect(committedSnap.guestCredentials.every((c) => c.status === 'REVOKED' && c.revokedAt !== null)).toBe(true);
        expect(committedSnap.guestBootstraps.every((bt) => bt.revokedAt !== null)).toBe(true);
        expect(committedSnap.auditLogs.some((al) => al.action === 'staff.session.closed' && al.targetId === sess.id)).toBe(true);
        expect(committedSnap.outboxEvents.some((oe) => oe.eventType === 'session.closed' && oe.aggregateId === sess.id && oe.outbox?.status === 'SENT')).toBe(true);
        expect(committedSnap.outboxEvents.some((oe) => oe.eventType === 'guest.revoked' && oe.outbox?.status === 'SENT')).toBe(true);

        // F01 Deterministic Ordering 2 (Closure-first via FIFO row lock on T4):
        const t4 = floor.tables.find((t) => t.tableNumber === 'T4')!;
        const t4Row = await prisma.restaurantTable.findUniqueOrThrow({ where: { id: t4.id } });
        const open4 = await fetch(`${baseUrl}/staff/sessions`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
          body: JSON.stringify({ tableId: t4.id, guestCount: 2, primaryWaiterId: floor.waiters[0]!.id }),
        });
        expect(open4.status).toBe(201);
        const sess4 = (await open4.json()) as { id: string; version: number };

        const boot4 = await fetch(`${baseUrl}/guest/sessions/bootstrap`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ qrId: t4Row.qrIdentifier }),
        });
        const boot4Sc = getSetCookies(boot4);
        const boot4Cookie = cookiePair(boot4Sc, 'df_guest_bootstrap');
        const boot4Body = (await boot4.json()) as { observedSessionId: string; csrfToken: string };
        const gOrd4 = await fetch(`${baseUrl}/guest/orders/initial`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: boot4Cookie, 'x-csrf-token': boot4Body.csrfToken, 'idempotency-key': crypto.randomUUID() },
          body: JSON.stringify({ qrId: t4Row.qrIdentifier, observedSessionId: boot4Body.observedSessionId, items: [{ menuItemId: dosa.id, quantity: 1, expectedPricingVersion: dosa.pricingVersion }] }),
        });
        const gOrd4Sc = getSetCookies(gOrd4);
        let guest4Cookie = cookiePair(gOrd4Sc, 'df_guest_session');
        const gOrd4Body = (await gOrd4.json()) as { order: { id: string; version: number }; credentialId: string; correlationRef: string };
        let guest4Csrf = cookieVal(gOrd4Sc, 'df_guest_csrf');
        await fetch(`${baseUrl}/staff/orders/${gOrd4Body.order.id}/accept`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf, 'idempotency-key': crypto.randomUUID() },
          body: JSON.stringify({ expectedVersion: gOrd4Body.order.version, verifyGuestCredentialId: gOrd4Body.credentialId, correlationRef: gOrd4Body.correlationRef }),
        });
        const prom4 = await fetch(`${baseUrl}/guest/session/promote`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: guest4Cookie, 'x-csrf-token': guest4Csrf },
        });
        guest4Cookie = cookiePair(getSetCookies(prom4), 'df_guest_session');
        guest4Csrf = ((await prom4.json()) as { csrfToken: string }).csrfToken;
        const task4 = await prisma.kitchenTask.findFirstOrThrow({ where: { orderItem: { order: { sessionId: sess4.id } } } });
        await fetch(`${baseUrl}/kitchen/tasks/${task4.id}/start`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
          body: JSON.stringify({ expectedVersion: task4.version }),
        });
        await fetch(`${baseUrl}/kitchen/tasks/${task4.id}/ready`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: kitchen.cookie, 'x-csrf-token': kitchen.csrf },
          body: JSON.stringify({ expectedVersion: task4.version + 1 }),
        });
        await fetch(`${baseUrl}/service/ready-items/${task4.id}/serve`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: waiter.cookie, 'x-csrf-token': waiter.csrf },
          body: JSON.stringify({ expectedVersion: task4.version + 2 }),
        });

        await outboxDispatcher.dispatchPending(50, { allowWhilePaused: true });
        const preRace2Snap = await captureScopedSnapshot(t4.id, sess4.id);
        const sess4Before = await prisma.diningSession.findUniqueOrThrow({ where: { id: sess4.id } });
        const race2EventsStart = managerEvents.length;
        const barrier2 = await pool.connect();
        let closeFirstRes: Response;
        let reqSecondRes: Response;
        try {
          await barrier2.query('BEGIN');
          await barrier2.query('SELECT id FROM dining_sessions WHERE id = $1 FOR UPDATE', [sess4.id]);

          const closePromise = fetch(`${baseUrl}/staff/sessions/${sess4.id}/close`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', cookie: manager.cookie, 'x-csrf-token': manager.csrf },
            body: JSON.stringify({ departureConfirmed: true, outcome: 'UNPAID_EXCEPTION', reason: 'Concurrent walkout close-first', expectedVersion: sess4Before.version }),
          });
          await waitForLockWaiters(1);

          const reqPromise = fetch(`${baseUrl}/guest/service-requests`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', cookie: guest4Cookie, 'x-csrf-token': guest4Csrf, 'idempotency-key': crypto.randomUUID() },
            body: JSON.stringify({ requestType: 'NAPKINS' }),
          });
          await waitForLockWaiters(2);

          await barrier2.query('COMMIT');
          [closeFirstRes, reqSecondRes] = await Promise.all([closePromise, reqPromise]);
        } finally {
          barrier2.release();
        }
        expect(closeFirstRes.status).toBe(200);
        expect(reqSecondRes.status).toBe(401);
        await outboxDispatcher.dispatchPending(50, { allowWhilePaused: true });
        await waitForMgrEvent((e) => e.type === 'session.closed' && e.resourceId === sess4.id, 'closure-first positive session.closed');
        expect(managerEvents.slice(race2EventsStart).some((e) => e.type === 'service.requested')).toBe(false);

        const afterRace2Snap = await captureScopedSnapshot(t4.id, sess4.id);
        expect(afterRace2Snap.session.status).toBe('CLOSED');
        expect(afterRace2Snap.session.closureOutcome).toBe('UNPAID_EXCEPTION');
        expect(afterRace2Snap.table.operationalStatus).toBe('CLEANING');
        expect(afterRace2Snap.serviceRequests).toEqual(preRace2Snap.serviceRequests);
        expect(afterRace2Snap.outboxEvents.some((oe) => oe.eventType === 'service.requested')).toBe(false);
        expect(afterRace2Snap.outboxEvents.some((oe) => oe.eventType === 'session.closed' && oe.aggregateId === sess4.id && oe.outbox?.status === 'SENT')).toBe(true);
        expect(afterRace2Snap.billRevisions).toHaveLength(1);
        expect(afterRace2Snap.billRevisions[0]?.status).toBe('CURRENT');
        expect(afterRace2Snap.payments).toHaveLength(0);
        expect(afterRace2Snap.receipts).toHaveLength(0);
        expect(afterRace2Snap.guestCredentials.every((c) => c.status === 'REVOKED')).toBe(true);
      } finally {
        await pool.end();
      }
    } finally {
      managerSock.disconnect();
      await outboxDispatcher.setPollingPaused(false);
    }
  }, 120000);
});
