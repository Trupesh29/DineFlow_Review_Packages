import { createHash, randomBytes } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  billRevisionSnapshotSchema,
  receiptSnapshotSchema,
  type BeginCheckoutInput,
  type BillAdjustmentDto,
  type BillingBillDetailDto,
  type BillingBillsResponseDto,
  type BillingBillSummaryDto,
  type BillRevisionDto,
  type BillStatusDto,
  type CheckoutBlockerDto,
  type CorrectPaymentMethodInput,
  type CreateBillAdjustmentInput,
  type ExceptionRecordDto,
  type FinalizeBillInput,
  type GuestBillResponseDto,
  type GuestReceiptResponseDto,
  type PaymentDto,
  type PaymentMethodCorrectionDto,
  type ReceiptDto,
  type ReopenBillInput,
  type ResolveUncertaintyInput,
  type ReverseSettlementInput,
  type SettleBillInput,
  type SettleBillResponseDto,
  type StaffIdentityDto,
} from '@dineflow/contracts';
import type { Prisma } from '../../generated/prisma/client.js';
import { findIdempotencyRecord } from '../../common/idempotency/find-idempotency-record.js';
import { PrismaService } from '../../database/prisma.service.js';
import { PERMISSIONS } from '../auth/auth.constants.js';
import type { AuthenticatedGuestContext } from '../auth/decorators/decorators.js';
import { OutboxDispatcherService } from '../outbox/outbox.dispatcher.js';
import { OutboxService } from '../outbox/outbox.service.js';
import { computeBillFinancials, computeCashSettlement, createImmutableBillRevisionInTx, parseMinorAmount } from './billing-calculator.js';

export const NON_FISCAL_DEMONSTRATION_NOTICE =
  'Non-fiscal academic demonstration receipt — not a statutory tax invoice.';

export type BillingTestFailureStage =
  | 'AFTER_PAYMENT_INSERT'
  | 'AFTER_RECEIPT_INSERT'
  | 'AFTER_BILL_SETTLE_UPDATE'
  | 'AFTER_FINALIZE_REVISION_INSERT';

function hashRequest(payload: unknown): string {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

function generateReceiptNumber(now: Date): string {
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = randomBytes(3).toString('hex').toUpperCase();
  return `RCP-${datePart}-${randPart}`;
}

@Injectable()
export class BillingService {
  private testFailureHook: ((stage: BillingTestFailureStage) => void) | null = null;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
    @Inject(OutboxDispatcherService) private readonly outboxDispatcher: OutboxDispatcherService,
  ) {}

  setTestFailureHook(hook: ((stage: BillingTestFailureStage) => void) | null): void {
    this.testFailureHook = hook;
  }

  private async computeBlockers(
    tx: Pick<Prisma.TransactionClient, 'order' | 'kitchenTask' | 'payment' | 'serviceRequest'>,
    restaurantId: string,
    session: { id: string; status: 'OPEN' | 'CLOSING' | 'CLOSED'; closureOutcome?: string | null },
    bill: { id: string; status: BillStatusDto; currentRevisionId: string | null; totalMinor: bigint; itemCount: number },
  ): Promise<CheckoutBlockerDto[]> {
    if (bill.status !== 'DRAFT') {
      return [];
    }

    const blockers: CheckoutBlockerDto[] = [];

    if (session.status === 'CLOSED' && session.closureOutcome !== 'UNPAID_EXCEPTION') {
      blockers.push({ code: 'SESSION_CLOSED', message: 'Dining session is already closed.' });
    } else if (session.status !== 'CLOSING' && !(session.status === 'CLOSED' && session.closureOutcome === 'UNPAID_EXCEPTION')) {
      blockers.push({
        code: 'SESSION_NOT_CLOSING',
        message: 'Begin checkout before finalizing this bill.',
      });
    }

    if (bill.itemCount === 0 || bill.totalMinor <= 0n) {
      blockers.push({
        code: 'EMPTY_BILL',
        message: 'At least one accepted billable dish is required before checkout or finalization.',
      });
    }

    const pendingOrders = await tx.order.findMany({
      where: { restaurantId, sessionId: session.id, decisionStatus: 'PENDING' },
      select: { id: true },
    });
    if (pendingOrders.length > 0) {
      blockers.push({
        code: 'PENDING_ORDERS_EXIST',
        message: `${pendingOrders.length} pending guest order${pendingOrders.length === 1 ? '' : 's'} must be accepted, rejected, or withdrawn.`,
        count: pendingOrders.length,
        resourceIds: pendingOrders.map((o) => o.id),
      });
    }

    const tasks = await tx.kitchenTask.findMany({
      where: { restaurantId, orderItem: { order: { sessionId: session.id } }, status: { not: 'CANCELLED' } },
      select: { id: true, status: true, isBlocked: true, servedAt: true },
    });

    const blockedTasks = tasks.filter((t) => t.isBlocked);
    if (blockedTasks.length > 0) {
      blockers.push({
        code: 'BLOCKED_KITCHEN_TASKS',
        message: `${blockedTasks.length} kitchen item${blockedTasks.length === 1 ? ' is' : 's are'} blocked.`,
        count: blockedTasks.length,
        resourceIds: blockedTasks.map((t) => t.id),
      });
    }

    const inPrepTasks = tasks.filter((t) => t.status === 'QUEUED' || t.status === 'PREPARING');
    if (inPrepTasks.length > 0) {
      blockers.push({
        code: 'KITCHEN_PREPARATION_INCOMPLETE',
        message: `${inPrepTasks.length} dish${inPrepTasks.length === 1 ? ' is' : 'es are'} still queued or preparing in the kitchen.`,
        count: inPrepTasks.length,
        resourceIds: inPrepTasks.map((t) => t.id),
      });
    }

    const readyUnservedTasks = tasks.filter((t) => t.status === 'READY' && t.servedAt === null);
    if (readyUnservedTasks.length > 0) {
      blockers.push({
        code: 'READY_DISHES_UNSERVED',
        message: `${readyUnservedTasks.length} ready dish${readyUnservedTasks.length === 1 ? ' has' : 'es have'} not been marked served yet.`,
        count: readyUnservedTasks.length,
        resourceIds: readyUnservedTasks.map((t) => t.id),
      });
    }

    // R04-H L01: an active guest BILL request can only be completed by begin-checkout. Finalizing past it
    // would strand the request (generic BILL completion is forbidden) and permanently block session close.
    const activeBillRequests = await tx.serviceRequest.findMany({
      where: { restaurantId, sessionId: session.id, requestType: 'BILL', status: { in: ['OPEN', 'ACKNOWLEDGED'] } },
      select: { id: true },
    });
    if (activeBillRequests.length > 0) {
      blockers.push({
        code: 'BILL_REQUEST_REQUIRES_CHECKOUT',
        message: 'The guest bill request must be completed with Begin checkout before this bill can be finalized.',
        count: activeBillRequests.length,
        resourceIds: activeBillRequests.map((r) => r.id),
      });
    }

    const existingPay = await tx.payment.findFirst({
      where: { billId: bill.id, status: { in: ['EFFECTIVE', 'UNCERTAIN'] } },
      select: { id: true, status: true },
    });
    if (existingPay) {
      blockers.push({
        code: 'PAYMENT_ALREADY_EXISTS',
        message: `Bill already has a ${existingPay.status.toLowerCase()} payment record.`,
        resourceIds: [existingPay.id],
      });
    }

    return blockers;
  }

  private async buildBillDetail(
    tx: Prisma.TransactionClient | PrismaService,
    restaurantId: string,
    billId: string,
  ): Promise<BillingBillDetailDto> {
    const bill = await tx.bill.findFirst({
      where: { id: billId, restaurantId },
      include: {
        session: {
          include: {
            table: { include: { area: true } },
            serviceRequests: {
              where: { requestType: 'BILL' },
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
            orders: {
              where: { decisionStatus: 'ACCEPTED' },
              select: { id: true },
            },
          },
        },
        items: {
          orderBy: { createdAt: 'asc' },
          include: {
            orderItem: {
              include: {
                order: { select: { id: true, displayNumber: true, source: true } },
                station: { select: { name: true } },
                kitchenTask: { select: { status: true, servedAt: true, version: true } },
              },
            },
          },
        },
        revisions: { orderBy: { revisionNumber: 'desc' } },
        adjustments: { orderBy: { createdAt: 'asc' } },
        payments: { orderBy: { recordedAt: 'desc' } },
        methodCorrections: { orderBy: { correctedAt: 'desc' } },
        receipts: { orderBy: { issuedAt: 'desc' }, take: 1 },
      },
    });

    if (!bill) {
      throw new NotFoundException({
        error: { code: 'BILL_NOT_FOUND', message: 'Bill not found in your restaurant.' },
      });
    }

    const exceptionRows = await tx.exceptionRecord.findMany({
      where: {
        restaurantId,
        OR: [{ sessionId: bill.sessionId }, { resourceType: 'bill', resourceId: bill.id }],
      },
      orderBy: { reportedAt: 'desc' },
    });

    const userIds = [
      ...new Set([
        ...bill.revisions.map((r) => r.finalizedByUserId),
        ...bill.payments.map((p) => p.recordedByUserId),
        ...bill.adjustments.map((a) => a.adjustedByUserId),
        ...bill.methodCorrections.map((c) => c.correctedByUserId),
        ...exceptionRows.map((e) => e.reportedByUserId),
        ...exceptionRows.flatMap((e) => (e.resolvedByUserId ? [e.resolvedByUserId] : [])),
      ]),
    ];
    const users =
      userIds.length > 0
        ? await tx.user.findMany({
            where: { id: { in: userIds }, restaurantId },
            select: { id: true, name: true },
          })
        : [];
    const userNameById = new Map(users.map((u) => [u.id, u.name]));

    const blockers = await this.computeBlockers(tx, restaurantId, bill.session, {
      ...bill,
      itemCount: bill.items.length,
    });
    const billReq = bill.session.serviceRequests[0] ?? null;
    const effectivePayment = bill.payments.find((p) => p.status === 'EFFECTIVE') ?? null;
    const uncertainPayment = bill.payments.find((p) => p.status === 'UNCERTAIN') ?? null;
    const receiptRow = bill.receipts[0] ?? null;

    const latestCorrectionByPayment = new Map<string, (typeof bill.methodCorrections)[number]>();
    for (const c of bill.methodCorrections) {
      if (!latestCorrectionByPayment.has(c.paymentId)) {
        latestCorrectionByPayment.set(c.paymentId, c);
      }
    }

    const revisions: BillRevisionDto[] = bill.revisions.map((r) => ({
      id: r.id,
      billId: r.billId,
      revisionNumber: r.revisionNumber,
      status: r.status,
      subtotalMinor: r.subtotalMinor.toString(),
      adjustmentMinor: r.adjustmentMinor.toString(),
      cgstMinor: r.cgstMinor.toString(),
      sgstMinor: r.sgstMinor.toString(),
      totalMinor: r.totalMinor.toString(),
      finalizedByUserId: r.finalizedByUserId,
      finalizedAt: r.finalizedAt.toISOString(),
      snapshot: billRevisionSnapshotSchema.parse(r.snapshotJson),
    }));

    const payments: PaymentDto[] = bill.payments.map((p) => {
      const corr = latestCorrectionByPayment.get(p.id);
      return {
        id: p.id,
        billId: p.billId,
        billRevisionId: p.billRevisionId,
        status: p.status,
        method: p.method,
        amountMinor: p.amountMinor.toString(),
        cashTenderMinor: p.cashTenderMinor ? p.cashTenderMinor.toString() : null,
        changeMinor: p.changeMinor !== null ? p.changeMinor.toString() : null,
        externalReference: p.externalReference,
        recordedByUserId: p.recordedByUserId,
        recordedByUserName: userNameById.get(p.recordedByUserId) ?? null,
        recordedAt: p.recordedAt.toISOString(),
        reversedAt: p.reversedAt?.toISOString() ?? null,
        reversalReason: p.reversalReason ?? null,
        resolvedAt: p.resolvedAt?.toISOString() ?? null,
        effectiveMethod: corr ? corr.correctedMethod : p.method,
      };
    });

    const adjustments: BillAdjustmentDto[] = bill.adjustments.map((a) => ({
      id: a.id,
      billId: a.billId,
      billItemId: a.billItemId,
      adjustmentType: a.adjustmentType,
      amountMinor: a.amountMinor.toString(),
      reason: a.reason,
      adjustedByUserId: a.adjustedByUserId,
      adjustedByUserName: userNameById.get(a.adjustedByUserId) ?? null,
      createdAt: a.createdAt.toISOString(),
    }));

    const methodCorrections: PaymentMethodCorrectionDto[] = bill.methodCorrections.map((c) => ({
      id: c.id,
      paymentId: c.paymentId,
      previousMethod: c.previousMethod,
      correctedMethod: c.correctedMethod,
      reason: c.reason,
      correctedByUserId: c.correctedByUserId,
      correctedByUserName: userNameById.get(c.correctedByUserId) ?? null,
      correctedAt: c.correctedAt.toISOString(),
    }));

    const exceptions: ExceptionRecordDto[] = exceptionRows.map((e) => ({
      id: e.id,
      sessionId: e.sessionId,
      resourceType: e.resourceType,
      resourceId: e.resourceId,
      exceptionType: e.exceptionType,
      status: e.status,
      reason: e.reason,
      reportedByUserId: e.reportedByUserId,
      reportedByUserName: userNameById.get(e.reportedByUserId) ?? null,
      reportedAt: e.reportedAt.toISOString(),
      resolvedByUserId: e.resolvedByUserId,
      resolvedByUserName: e.resolvedByUserId ? (userNameById.get(e.resolvedByUserId) ?? null) : null,
      resolvedAt: e.resolvedAt?.toISOString() ?? null,
      outcome: e.outcome,
    }));

    const receipt: ReceiptDto | null = receiptRow
      ? {
          id: receiptRow.id,
          billId: receiptRow.billId,
          paymentId: receiptRow.paymentId,
          receiptNumber: receiptRow.receiptNumber,
          status: receiptRow.status,
          issuedAt: receiptRow.issuedAt.toISOString(),
          snapshot: receiptSnapshotSchema.parse(receiptRow.snapshotJson),
        }
      : null;

    const hasPositiveBill = bill.items.length > 0 && bill.totalMinor > 0n;
    const hasOutstandingBillReq = billReq?.status === 'OPEN' || billReq?.status === 'ACKNOWLEDGED';
    const canBeginCheckout =
      bill.status === 'DRAFT' &&
      hasPositiveBill &&
      (bill.session.status === 'OPEN' || (bill.session.status === 'CLOSING' && hasOutstandingBillReq));

    const canFinalize =
      bill.status === 'DRAFT' && bill.session.status === 'CLOSING' && hasPositiveBill && blockers.length === 0;
    const canSettle =
      (bill.status === 'FINALIZED' || bill.status === 'PAYMENT_REVERSED') &&
      (bill.session.status === 'CLOSING' || (bill.session.status === 'CLOSED' && bill.status === 'PAYMENT_REVERSED')) &&
      Boolean(bill.currentRevisionId) &&
      !effectivePayment &&
      !uncertainPayment;
    const canSettleHistorical =
      bill.status === 'UNPAID_EXCEPTION' &&
      bill.session.status === 'CLOSED' &&
      bill.session.closureOutcome === 'UNPAID_EXCEPTION' &&
      Boolean(bill.currentRevisionId) &&
      !effectivePayment &&
      !uncertainPayment;
    const canReopenCheckout =
      bill.status === 'DRAFT' && bill.session.status === 'CLOSING' && !effectivePayment && !uncertainPayment;
    const canReopenFinalized =
      bill.status === 'FINALIZED' && bill.session.status === 'CLOSING' && !effectivePayment && !uncertainPayment;
    const canAdjust = bill.status === 'DRAFT' && bill.session.status !== 'CLOSED';
    const canReverseSettlement = bill.status === 'SETTLED' && Boolean(effectivePayment);
    const canResolveUncertainty = bill.status === 'PAYMENT_UNCERTAIN' && Boolean(uncertainPayment);

    const effectiveCorr = effectivePayment ? latestCorrectionByPayment.get(effectivePayment.id) : undefined;

    return {
      id: bill.id,
      sessionId: bill.sessionId,
      sessionStatus: bill.session.status,
      sessionVersion: bill.session.version,
      tableId: bill.session.tableId,
      tableNumber: bill.session.table.tableNumber,
      areaName: bill.session.table.area.name,
      guestCount: bill.session.guestCount,
      status: bill.status,
      currentRevisionId: bill.currentRevisionId,
      subtotalMinor: bill.subtotalMinor.toString(),
      adjustmentMinor: bill.adjustmentMinor.toString(),
      cgstMinor: bill.cgstMinor.toString(),
      sgstMinor: bill.sgstMinor.toString(),
      totalMinor: bill.totalMinor.toString(),
      currency: bill.currency,
      version: bill.version,
      acceptedOrderCount: bill.session.orders.length,
      acceptedItemCount: bill.items.length,
      billRequestId: billReq?.id ?? null,
      billRequestStatus: billReq?.status ?? null,
      billRequestVersion: billReq?.version ?? null,
      checkoutStartedAt: bill.session.checkoutStartedAt?.toISOString() ?? null,
      blockerCount: blockers.length,
      blockers,
      receiptId: receipt?.id ?? null,
      receiptNumber: receipt?.receiptNumber ?? null,
      settledAt: effectivePayment?.recordedAt.toISOString() ?? null,
      paymentMethod: effectivePayment ? (effectiveCorr ? effectiveCorr.correctedMethod : effectivePayment.method) : null,
      updatedAt: bill.updatedAt.toISOString(),
      closureOutcome: bill.session.closureOutcome ?? null,
      uncertainPaymentId: uncertainPayment?.id ?? null,
      effectivePaymentId: effectivePayment?.id ?? null,
      cgstBps: bill.session.cgstBpsSnapshot,
      sgstBps: bill.session.sgstBpsSnapshot,
      taxPolicyLabel: bill.session.taxPolicyLabel,
      canBeginCheckout,
      canFinalize,
      canSettle,
      canReopenCheckout,
      canReopenFinalized,
      canAdjust,
      canReverseSettlement,
      canResolveUncertainty,
      canSettleHistorical,
      items: bill.items.map((bi) => ({
        id: bi.id,
        orderItemId: bi.orderItemId,
        orderId: bi.orderItem.order.id,
        orderDisplayNumber: bi.orderItem.order.displayNumber,
        orderSource: bi.orderItem.order.source,
        descriptionSnapshot: bi.descriptionSnapshot,
        quantity: bi.quantity,
        unitPriceMinor: bi.unitPriceMinor.toString(),
        lineAmountMinor: bi.lineAmountMinor.toString(),
        kitchenTaskStatus: bi.orderItem.kitchenTask?.status ?? null,
        kitchenTaskServedAt: bi.orderItem.kitchenTask?.servedAt?.toISOString() ?? null,
        kitchenTaskVersion: bi.orderItem.kitchenTask?.version ?? null,
        stationName: bi.orderItem.station.name,
        voidedAt: bi.voidedAt?.toISOString() ?? null,
        voidReason: bi.voidReason ?? null,
      })),
      revisions,
      adjustments,
      payments,
      methodCorrections,
      exceptions,
      receipt,
    };
  }

  async getBills(staff: StaffIdentityDto, status?: BillStatusDto): Promise<BillingBillsResponseDto> {
    const bills = await this.prisma.bill.findMany({
      where: {
        restaurantId: staff.restaurantId,
        ...(status ? { status } : {}),
      },
      include: {
        session: {
          include: {
            table: { include: { area: true } },
            serviceRequests: {
              where: { requestType: 'BILL' },
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
            orders: { where: { decisionStatus: 'ACCEPTED' }, select: { id: true } },
          },
        },
        items: { select: { id: true } },
        payments: { where: { status: 'EFFECTIVE' }, take: 1 },
        receipts: { orderBy: { issuedAt: 'desc' }, take: 1, select: { id: true, receiptNumber: true } },
      },
      orderBy: [{ updatedAt: 'desc' }],
    });

    const summaries: BillingBillSummaryDto[] = [];
    for (const bill of bills) {
      const blockers = await this.computeBlockers(this.prisma, staff.restaurantId, bill.session, {
        ...bill,
        itemCount: bill.items.length,
      });
      const billReq = bill.session.serviceRequests[0] ?? null;
      const effectivePayment = bill.payments[0] ?? null;
      const receipt = bill.receipts[0] ?? null;

      summaries.push({
        id: bill.id,
        sessionId: bill.sessionId,
        sessionStatus: bill.session.status,
        sessionVersion: bill.session.version,
        tableId: bill.session.tableId,
        tableNumber: bill.session.table.tableNumber,
        areaName: bill.session.table.area.name,
        guestCount: bill.session.guestCount,
        status: bill.status,
        currentRevisionId: bill.currentRevisionId,
        subtotalMinor: bill.subtotalMinor.toString(),
        adjustmentMinor: bill.adjustmentMinor.toString(),
        cgstMinor: bill.cgstMinor.toString(),
        sgstMinor: bill.sgstMinor.toString(),
        totalMinor: bill.totalMinor.toString(),
        currency: bill.currency,
        version: bill.version,
        acceptedOrderCount: bill.session.orders.length,
        acceptedItemCount: bill.items.length,
        billRequestId: billReq?.id ?? null,
        billRequestStatus: billReq?.status ?? null,
        billRequestVersion: billReq?.version ?? null,
        checkoutStartedAt: bill.session.checkoutStartedAt?.toISOString() ?? null,
        blockerCount: blockers.length,
        blockers,
        receiptId: receipt?.id ?? null,
        receiptNumber: receipt?.receiptNumber ?? null,
        settledAt: effectivePayment?.recordedAt.toISOString() ?? null,
        paymentMethod: effectivePayment?.method ?? null,
        updatedAt: bill.updatedAt.toISOString(),
        closureOutcome: bill.session.closureOutcome ?? null,
      });
    }

    const allRestaurantBills = await this.prisma.bill.findMany({
      where: {
        restaurantId: staff.restaurantId,
        status: { in: ['DRAFT', 'FINALIZED', 'PAYMENT_UNCERTAIN', 'PAYMENT_REVERSED', 'UNPAID_EXCEPTION'] },
      },
      select: { totalMinor: true },
    });
    const effectivePayments = await this.prisma.payment.findMany({
      where: { restaurantId: staff.restaurantId, status: 'EFFECTIVE' },
      select: { amountMinor: true },
    });

    let outstandingMinor = 0n;
    for (const b of allRestaurantBills) outstandingMinor += b.totalMinor;
    let collectedMinor = 0n;
    for (const p of effectivePayments) collectedMinor += p.amountMinor;

    return {
      bills: summaries,
      summary: {
        outstandingCount: allRestaurantBills.length,
        outstandingAmountMinor: outstandingMinor.toString(),
        collectedAmountMinor: collectedMinor.toString(),
        settledCount: effectivePayments.length,
      },
    };
  }

  async getBillDetail(staff: StaffIdentityDto, billId: string): Promise<BillingBillDetailDto> {
    return this.buildBillDetail(this.prisma, staff.restaurantId, billId);
  }

  async beginCheckout(
    staff: StaffIdentityDto,
    sessionId: string,
    input: BeginCheckoutInput,
    idempotencyKey?: string,
    requestId?: string,
  ): Promise<BillingBillDetailDto> {
    const reqHash = hashRequest({ sessionId, ...input });
    const actorScope = `staff:${staff.id}`;
    const operation = `billing.begin_checkout:${sessionId}`;

    const detail = await this.prisma.$transaction(async (tx) => {
      const scopeSession = await tx.diningSession.findFirst({
        where: { id: sessionId, restaurantId: staff.restaurantId },
        select: { id: true },
      });
      if (!scopeSession) {
        throw new NotFoundException({
          error: { code: 'SESSION_NOT_FOUND', message: 'Dining session not found in your restaurant.' },
        });
      }

      if (idempotencyKey) {
        const existing = await findIdempotencyRecord(tx, actorScope, operation, idempotencyKey);
        if (existing) {
          if (existing.requestHash !== reqHash) {
            throw new ConflictException({
              error: { code: 'IDEMPOTENCY_CONFLICT', message: 'Idempotency-Key reused with different payload.' },
            });
          }
          return existing.responseBody as unknown as BillingBillDetailDto;
        }
      }

      await tx.$queryRaw`
        SELECT id FROM dining_sessions
        WHERE id = ${sessionId} AND restaurant_id = ${staff.restaurantId}
        FOR UPDATE
      `;
      await tx.$queryRaw`
        SELECT id FROM bills
        WHERE session_id = ${sessionId} AND restaurant_id = ${staff.restaurantId}
        FOR UPDATE
      `;

      const session = await tx.diningSession.findUniqueOrThrow({
        where: { id: sessionId },
        include: { bill: { include: { items: { select: { id: true } } } } },
      });
      if (!session.bill) {
        throw new ConflictException({
          error: { code: 'BILL_NOT_FOUND', message: 'Dining session draft bill is missing.' },
        });
      }
      if (session.status === 'CLOSED') {
        throw new ConflictException({
          error: { code: 'SESSION_CLOSED', message: 'Cannot begin checkout on a closed session.' },
        });
      }
      if (session.bill.status !== 'DRAFT') {
        throw new ConflictException({
          error: { code: 'BILL_NOT_DRAFT', message: `Bill is already ${session.bill.status.toLowerCase()}.` },
        });
      }
      if (session.bill.items.length === 0 || session.bill.totalMinor <= 0n) {
        throw new ConflictException({
          error: {
            code: 'EMPTY_OR_ZERO_TOTAL_BILL',
            message: 'Cannot begin checkout on an empty or zero-total bill.',
          },
        });
      }
      if (session.version !== input.expectedVersion) {
        throw new ConflictException({
          error: { code: 'STALE_VERSION', message: 'Session was updated by another action. Refresh and retry.' },
        });
      }

      const now = new Date();
      let transitionedToClosing = false;
      if (session.status === 'OPEN') {
        await tx.diningSession.update({
          where: { id: session.id },
          data: {
            status: 'CLOSING',
            checkoutStartedAt: session.checkoutStartedAt ?? now,
            version: { increment: 1 },
          },
        });
        transitionedToClosing = true;
      }

      const openBillReq = await tx.serviceRequest.findFirst({
        where: {
          restaurantId: staff.restaurantId,
          sessionId: session.id,
          requestType: 'BILL',
          status: { in: ['OPEN', 'ACKNOWLEDGED'] },
        },
      });

      let completedReqVersion: number | null = null;
      if (openBillReq) {
        const updatedReq = await tx.serviceRequest.update({
          where: { id: openBillReq.id },
          data: {
            status: 'COMPLETED',
            completedByUserId: staff.id,
            completedAt: now,
            version: { increment: 1 },
          },
        });
        completedReqVersion = updatedReq.version;

        await tx.auditLog.create({
          data: {
            restaurantId: staff.restaurantId,
            actorType: 'STAFF',
            actorId: staff.id,
            action: 'service.completed',
            targetType: 'service_request',
            targetId: updatedReq.id,
            requestId,
            details: {
              sessionId: session.id,
              requestType: 'BILL',
              via: 'billing.begin_checkout',
              version: updatedReq.version,
            },
          },
        });

        await this.outbox.enqueueInTx(tx, {
          restaurantId: staff.restaurantId,
          eventType: 'service.completed',
          aggregateType: 'ServiceRequest',
          aggregateId: updatedReq.id,
          aggregateVersion: updatedReq.version,
          payload: {
            requestId: updatedReq.id,
            sessionId: session.id,
            requestType: 'BILL',
            version: updatedReq.version,
          },
          actorType: 'STAFF',
          actorId: staff.id,
        });
      }

      if (transitionedToClosing) {
        const nextSessionVersion = session.version + 1;
        await tx.auditLog.create({
          data: {
            restaurantId: staff.restaurantId,
            actorType: 'STAFF',
            actorId: staff.id,
            action: 'session.closing',
            targetType: 'dining_session',
            targetId: session.id,
            requestId,
            details: {
              billId: session.bill.id,
              via: 'billing.begin_checkout',
              version: nextSessionVersion,
            },
          },
        });

        await this.outbox.enqueueInTx(tx, {
          restaurantId: staff.restaurantId,
          eventType: 'session.closing',
          aggregateType: 'DiningSession',
          aggregateId: session.id,
          aggregateVersion: nextSessionVersion,
          payload: {
            sessionId: session.id,
            billId: session.bill.id,
            completedBillRequestId: openBillReq?.id ?? null,
            completedBillRequestVersion: completedReqVersion,
            version: nextSessionVersion,
          },
          actorType: 'STAFF',
          actorId: staff.id,
        });
      }

      const result = await this.buildBillDetail(tx, staff.restaurantId, session.bill.id);
      if (idempotencyKey) {
        await tx.idempotencyRecord.create({
          data: {
            actorScope,
            operation,
            idempotencyKey,
            requestHash: reqHash,
            responseStatus: 200,
            responseBody: result as unknown as Prisma.InputJsonValue,
            expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
          },
        });
      }
      return result;
    });

    this.outboxDispatcher.triggerDispatch();
    return detail;
  }

  async finalizeBill(
    staff: StaffIdentityDto,
    billId: string,
    input: FinalizeBillInput,
    idempotencyKey?: string,
    requestId?: string,
  ): Promise<BillingBillDetailDto> {
    const reqHash = hashRequest({ billId, ...input });
    const actorScope = `staff:${staff.id}`;
    const operation = `billing.finalize:${billId}`;

    const detail = await this.prisma.$transaction(async (tx) => {
      const scopeBill = await tx.bill.findFirst({
        where: { id: billId, restaurantId: staff.restaurantId },
        select: { id: true, sessionId: true },
      });
      if (!scopeBill) {
        throw new NotFoundException({
          error: { code: 'BILL_NOT_FOUND', message: 'Bill not found in your restaurant.' },
        });
      }

      if (idempotencyKey) {
        const existing = await findIdempotencyRecord(tx, actorScope, operation, idempotencyKey);
        if (existing) {
          if (existing.requestHash !== reqHash) {
            throw new ConflictException({
              error: { code: 'IDEMPOTENCY_CONFLICT', message: 'Idempotency-Key reused with different payload.' },
            });
          }
          return existing.responseBody as unknown as BillingBillDetailDto;
        }
      }

      await tx.$queryRaw`
        SELECT id FROM dining_sessions
        WHERE id = ${scopeBill.sessionId} AND restaurant_id = ${staff.restaurantId}
        FOR UPDATE
      `;
      await tx.$queryRaw`
        SELECT id FROM bills
        WHERE id = ${scopeBill.id} AND restaurant_id = ${staff.restaurantId}
        FOR UPDATE
      `;

      const bill = await tx.bill.findUniqueOrThrow({
        where: { id: scopeBill.id },
        include: {
          session: {
            include: {
              table: { include: { area: true } },
            },
          },
          restaurant: true,
          items: { orderBy: { createdAt: 'asc' } },
          revisions: { orderBy: { revisionNumber: 'desc' }, take: 1 },
        },
      });

      if (bill.version !== input.expectedVersion) {
        throw new ConflictException({
          error: { code: 'STALE_VERSION', message: 'Bill was modified by another action. Refresh and retry.' },
        });
      }

      if (bill.status !== 'DRAFT') {
        throw new ConflictException({
          error: { code: 'BILL_NOT_DRAFT', message: `Bill is already ${bill.status.toLowerCase()}.` },
        });
      }
      if (bill.currentRevisionId) {
        throw new ConflictException({
          error: { code: 'CURRENT_REVISION_EXISTS', message: 'Bill already has a current finalized revision.' },
        });
      }

      if (bill.items.length === 0 || bill.totalMinor <= 0n) {
        throw new ConflictException({
          error: {
            code: 'EMPTY_OR_ZERO_TOTAL_BILL',
            message: 'Cannot finalize an empty or zero-total bill.',
          },
        });
      }

      const blockers = await this.computeBlockers(tx, staff.restaurantId, bill.session, {
        ...bill,
        itemCount: bill.items.length,
      });
      if (blockers.length > 0) {
        const billRequestBlocker = blockers.find((b) => b.code === 'BILL_REQUEST_REQUIRES_CHECKOUT');
        throw new ConflictException({
          error: {
            code: billRequestBlocker ? 'BILL_REQUEST_REQUIRES_CHECKOUT' : 'BILL_HAS_PENDING_WORK',
            message: (billRequestBlocker ?? blockers[0]!).message,
            blockers,
            details: { blockers },
          },
        });
      }

      const now = new Date();
      await createImmutableBillRevisionInTx({
        tx,
        bill,
        staff,
        now,
        targetStatus: 'FINALIZED',
        requestId,
        outbox: this.outbox,
        afterRevisionInsert: () => this.testFailureHook?.('AFTER_FINALIZE_REVISION_INSERT'),
      });

      const result = await this.buildBillDetail(tx, staff.restaurantId, bill.id);
      if (idempotencyKey) {
        await tx.idempotencyRecord.create({
          data: {
            actorScope,
            operation,
            idempotencyKey,
            requestHash: reqHash,
            responseStatus: 200,
            responseBody: result as unknown as Prisma.InputJsonValue,
            expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
          },
        });
      }
      return result;
    });

    this.outboxDispatcher.triggerDispatch();
    return detail;
  }

  async settleBill(
    staff: StaffIdentityDto,
    billId: string,
    input: SettleBillInput,
    idempotencyKey?: string,
    requestId?: string,
  ): Promise<SettleBillResponseDto> {
    const reqHash = hashRequest({ billId, ...input });
    const actorScope = `staff:${staff.id}`;
    const operation = `billing.settle:${billId}`;

    const response = await this.prisma.$transaction(async (tx) => {
      const scopeBill = await tx.bill.findFirst({
        where: { id: billId, restaurantId: staff.restaurantId },
        select: { id: true, sessionId: true },
      });
      if (!scopeBill) {
        throw new NotFoundException({
          error: { code: 'BILL_NOT_FOUND', message: 'Bill not found in your restaurant.' },
        });
      }

      if (idempotencyKey) {
        const existing = await findIdempotencyRecord(tx, actorScope, operation, idempotencyKey);
        if (existing) {
          if (existing.requestHash !== reqHash) {
            throw new ConflictException({
              error: { code: 'IDEMPOTENCY_CONFLICT', message: 'Idempotency-Key reused with different payload.' },
            });
          }
          return existing.responseBody as unknown as SettleBillResponseDto;
        }
      }

      if (input.outcome !== 'CONFIRMED' && input.method === 'CASH') {
        throw new UnprocessableEntityException({
          error: {
            code: 'UNSUPPORTED_PAYMENT_OUTCOME',
            message: 'UNCERTAIN and FAILED outcomes apply only to external payment methods (UPI_EXTERNAL, CARD_EXTERNAL).',
          },
        });
      }

      await tx.$queryRaw`
        SELECT id FROM dining_sessions
        WHERE id = ${scopeBill.sessionId} AND restaurant_id = ${staff.restaurantId}
        FOR UPDATE
      `;
      await tx.$queryRaw`
        SELECT id FROM bills
        WHERE id = ${scopeBill.id} AND restaurant_id = ${staff.restaurantId}
        FOR UPDATE
      `;

      const bill = await tx.bill.findUniqueOrThrow({
        where: { id: scopeBill.id },
        include: {
          session: { include: { table: { include: { area: true } } } },
          currentRevision: true,
        },
      });

      if (bill.status === 'SETTLED') {
        throw new ConflictException({
          error: { code: 'BILL_ALREADY_SETTLED', message: 'This bill has already been settled.' },
        });
      }
      if (bill.status === 'PAYMENT_UNCERTAIN') {
        throw new ConflictException({
          error: {
            code: 'PAYMENT_UNCERTAIN_EXISTS',
            message: 'Resolve the existing uncertain payment before attempting another settlement.',
          },
        });
      }

      if (bill.status === 'UNPAID_EXCEPTION') {
        if (!staff.permissions.includes(PERMISSIONS.BILLING_SETTLE_HISTORICAL)) {
          throw new ForbiddenException({
            error: {
              code: 'MANAGER_AUTHORITY_REQUIRED',
              message: 'Historical unpaid-departure settlement requires manager or owner authorization.',
            },
          });
        }
      } else if (bill.status === 'FINALIZED' || bill.status === 'PAYMENT_REVERSED') {
        const isClosed = bill.session.status === 'CLOSED';
        const hasPerm = isClosed
          ? staff.permissions.includes(PERMISSIONS.BILLING_SETTLE_HISTORICAL)
          : staff.permissions.includes(PERMISSIONS.BILLING_SETTLE);
        if (!hasPerm) {
          throw new ForbiddenException({
            error: { code: 'FORBIDDEN', message: 'Missing permission to settle this bill.' },
          });
        }
        if (!isClosed && bill.session.status !== 'CLOSING') {
          throw new ConflictException({
            error: { code: 'SESSION_NOT_CLOSING', message: 'Bill settlement requires an active CLOSING session.' },
          });
        }
      } else {
        throw new ConflictException({
          error: { code: 'BILL_NOT_FINALIZED', message: 'Finalize the bill before recording settlement.' },
        });
      }

      if (!bill.currentRevision) {
        throw new ConflictException({
          error: { code: 'BILL_NOT_FINALIZED', message: 'Finalize the bill before recording settlement.' },
        });
      }
      if (bill.currentRevision.id !== input.billRevisionId || bill.currentRevision.status !== 'CURRENT') {
        throw new ConflictException({
          error: {
            code: 'STALE_BILL_REVISION',
            message: 'Settlement must target the current finalized bill revision.',
          },
        });
      }

      const existingPay = await tx.payment.findFirst({
        where: { billId: bill.id, status: { in: ['EFFECTIVE', 'UNCERTAIN'] } },
        select: { id: true, status: true },
      });
      if (existingPay) {
        throw new ConflictException({
          error: {
            code: existingPay.status === 'EFFECTIVE' ? 'BILL_ALREADY_SETTLED' : 'PAYMENT_UNCERTAIN_EXISTS',
            message: 'An effective or unresolved payment already exists for this bill.',
          },
        });
      }

      const requestedAmountMinor = parseMinorAmount(input.amountMinor, 'amountMinor');
      if (requestedAmountMinor <= 0n) {
        throw new UnprocessableEntityException({
          error: { code: 'INVALID_MONETARY_AMOUNT', message: 'Settlement amount must be positive.' },
        });
      }
      if (requestedAmountMinor !== bill.currentRevision.totalMinor) {
        throw new UnprocessableEntityException({
          error: {
            code: 'SETTLEMENT_AMOUNT_MISMATCH',
            message: 'Settlement amount must exactly equal the finalized bill payable total.',
          },
        });
      }

      let cashTenderMinor: bigint | null = null;
      let changeMinor: bigint | null = null;
      if (input.method === 'CASH') {
        if (!input.cashTenderMinor) {
          throw new UnprocessableEntityException({
            error: { code: 'CASH_TENDER_REQUIRED', message: 'Cash tender amount is required for CASH settlement.' },
          });
        }
        const tender = parseMinorAmount(input.cashTenderMinor, 'cashTenderMinor');
        const cashCalc = computeCashSettlement({
          payableMinor: bill.currentRevision.totalMinor,
          cashTenderMinor: tender,
        });
        cashTenderMinor = cashCalc.cashTenderMinor;
        changeMinor = cashCalc.changeMinor;
      } else if (input.cashTenderMinor !== undefined) {
        throw new UnprocessableEntityException({
          error: {
            code: 'INVALID_PAYMENT_DETAILS',
            message: 'Cash tender is only valid for CASH settlements.',
          },
        });
      }

      const now = new Date();

      if (input.outcome === 'FAILED') {
        const failedPayment = await tx.payment.create({
          data: {
            restaurantId: bill.restaurantId,
            billId: bill.id,
            billRevisionId: bill.currentRevision.id,
            status: 'FAILED',
            method: input.method,
            amountMinor: requestedAmountMinor,
            cashTenderMinor: null,
            changeMinor: null,
            externalReference: input.externalReference ?? null,
            recordedByUserId: staff.id,
            recordedAt: now,
          },
        });

        await tx.auditLog.create({
          data: {
            restaurantId: bill.restaurantId,
            actorType: 'STAFF',
            actorId: staff.id,
            action: 'bill.payment_failed',
            targetType: 'bill',
            targetId: bill.id,
            requestId,
            details: {
              sessionId: bill.sessionId,
              paymentId: failedPayment.id,
              method: input.method,
              amountMinor: requestedAmountMinor.toString(),
            },
          },
        });

        await this.outbox.enqueueInTx(tx, {
          restaurantId: bill.restaurantId,
          eventType: 'bill.payment_failed',
          aggregateType: 'Bill',
          aggregateId: bill.id,
          aggregateVersion: bill.version,
          payload: { billId: bill.id, sessionId: bill.sessionId, paymentId: failedPayment.id },
          actorType: 'STAFF',
          actorId: staff.id,
        });

        const detail = await this.buildBillDetail(tx, staff.restaurantId, bill.id);
        const resBody: SettleBillResponseDto = {
          bill: detail,
          payment: detail.payments.find((p) => p.id === failedPayment.id)!,
          receipt: null,
        };
        if (idempotencyKey) {
          await tx.idempotencyRecord.create({
            data: {
              actorScope,
              operation,
              idempotencyKey,
              requestHash: reqHash,
              responseStatus: 201,
              responseBody: resBody as unknown as Prisma.InputJsonValue,
              expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
            },
          });
        }
        return resBody;
      }

      if (input.outcome === 'UNCERTAIN') {
        const uncertainPayment = await tx.payment.create({
          data: {
            restaurantId: bill.restaurantId,
            billId: bill.id,
            billRevisionId: bill.currentRevision.id,
            status: 'UNCERTAIN',
            method: input.method,
            amountMinor: requestedAmountMinor,
            cashTenderMinor: null,
            changeMinor: null,
            externalReference: input.externalReference ?? null,
            recordedByUserId: staff.id,
            recordedAt: now,
          },
        });

        const updatedBill = await tx.bill.update({
          where: { id: bill.id },
          data: { status: 'PAYMENT_UNCERTAIN', version: { increment: 1 } },
        });

        await tx.exceptionRecord.create({
          data: {
            restaurantId: bill.restaurantId,
            sessionId: bill.sessionId,
            resourceType: 'payment',
            resourceId: uncertainPayment.id,
            exceptionType: 'PAYMENT_UNCERTAINTY',
            status: 'OPEN',
            reason: `Uncertain ${input.method} settlement outcome awaiting external verification`,
            reportedByUserId: staff.id,
            reportedAt: now,
            detailsJson: {
              billId: bill.id,
              amountMinor: requestedAmountMinor.toString(),
              externalReference: input.externalReference ?? null,
            },
          },
        });

        await tx.auditLog.create({
          data: {
            restaurantId: bill.restaurantId,
            actorType: 'STAFF',
            actorId: staff.id,
            action: 'bill.payment_uncertain',
            targetType: 'bill',
            targetId: bill.id,
            requestId,
            details: {
              sessionId: bill.sessionId,
              paymentId: uncertainPayment.id,
              method: input.method,
              amountMinor: requestedAmountMinor.toString(),
              version: updatedBill.version,
            },
          },
        });

        await this.outbox.enqueueInTx(tx, {
          restaurantId: bill.restaurantId,
          eventType: 'bill.payment_uncertain',
          aggregateType: 'Bill',
          aggregateId: bill.id,
          aggregateVersion: updatedBill.version,
          payload: {
            billId: bill.id,
            sessionId: bill.sessionId,
            paymentId: uncertainPayment.id,
            version: updatedBill.version,
          },
          actorType: 'STAFF',
          actorId: staff.id,
        });

        const detail = await this.buildBillDetail(tx, staff.restaurantId, bill.id);
        const resBody: SettleBillResponseDto = {
          bill: detail,
          payment: detail.payments.find((p) => p.id === uncertainPayment.id)!,
          receipt: null,
        };
        if (idempotencyKey) {
          await tx.idempotencyRecord.create({
            data: {
              actorScope,
              operation,
              idempotencyKey,
              requestHash: reqHash,
              responseStatus: 201,
              responseBody: resBody as unknown as Prisma.InputJsonValue,
              expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
            },
          });
        }
        return resBody;
      }

      const payment = await tx.payment.create({
        data: {
          restaurantId: bill.restaurantId,
          billId: bill.id,
          billRevisionId: bill.currentRevision.id,
          status: 'EFFECTIVE',
          method: input.method,
          amountMinor: requestedAmountMinor,
          cashTenderMinor,
          changeMinor,
          externalReference: input.method === 'CASH' ? null : (input.externalReference ?? null),
          recordedByUserId: staff.id,
          recordedAt: now,
        },
      });

      this.testFailureHook?.('AFTER_PAYMENT_INSERT');

      const revSnapshot = billRevisionSnapshotSchema.parse(bill.currentRevision.snapshotJson);
      const receiptNumber = generateReceiptNumber(now);
      const receiptSnapshot = receiptSnapshotSchema.parse({
        restaurantId: bill.restaurantId,
        restaurantName: revSnapshot.restaurantName,
        restaurantTagline: revSnapshot.restaurantTagline,
        receiptNumber,
        currency: revSnapshot.currency,
        sessionId: bill.sessionId,
        billId: bill.id,
        billRevisionId: bill.currentRevision.id,
        revisionNumber: revSnapshot.revisionNumber,
        tableNumber: revSnapshot.tableNumber,
        areaName: revSnapshot.areaName,
        taxPolicyLabel: revSnapshot.taxPolicyLabel,
        cgstBps: revSnapshot.cgstBps,
        sgstBps: revSnapshot.sgstBps,
        subtotalMinor: revSnapshot.subtotalMinor,
        adjustmentMinor: revSnapshot.adjustmentMinor,
        cgstMinor: revSnapshot.cgstMinor,
        sgstMinor: revSnapshot.sgstMinor,
        totalPaidMinor: requestedAmountMinor.toString(),
        paymentMethod: input.method,
        cashTenderMinor: cashTenderMinor ? cashTenderMinor.toString() : null,
        changeMinor: changeMinor !== null ? changeMinor.toString() : null,
        cashierUserId: staff.id,
        cashierName: staff.name,
        settledAt: now.toISOString(),
        nonFiscalNotice: NON_FISCAL_DEMONSTRATION_NOTICE,
        items: revSnapshot.items.map((item) => ({
          billItemId: item.billItemId,
          descriptionSnapshot: item.descriptionSnapshot,
          quantity: item.quantity,
          unitPriceMinor: item.unitPriceMinor,
          lineAmountMinor: item.lineAmountMinor,
        })),
      });

      const receiptRow = await tx.receipt.create({
        data: {
          restaurantId: bill.restaurantId,
          billId: bill.id,
          paymentId: payment.id,
          receiptNumber,
          status: 'EFFECTIVE',
          snapshotJson: receiptSnapshot as unknown as Prisma.InputJsonValue,
          issuedAt: now,
        },
      });

      this.testFailureHook?.('AFTER_RECEIPT_INSERT');

      const updatedBill = await tx.bill.update({
        where: { id: bill.id },
        data: {
          status: 'SETTLED',
          version: { increment: 1 },
        },
      });

      this.testFailureHook?.('AFTER_BILL_SETTLE_UPDATE');

      await tx.auditLog.create({
        data: {
          restaurantId: bill.restaurantId,
          actorType: 'STAFF',
          actorId: staff.id,
          action: 'bill.settled',
          targetType: 'bill',
          targetId: bill.id,
          requestId,
          details: {
            sessionId: bill.sessionId,
            billRevisionId: bill.currentRevision.id,
            paymentId: payment.id,
            receiptId: receiptRow.id,
            receiptNumber,
            method: input.method,
            amountMinor: requestedAmountMinor.toString(),
            version: updatedBill.version,
          },
        },
      });

      await this.outbox.enqueueInTx(tx, {
        restaurantId: bill.restaurantId,
        eventType: 'bill.settled',
        aggregateType: 'Bill',
        aggregateId: bill.id,
        aggregateVersion: updatedBill.version,
        payload: {
          billId: bill.id,
          sessionId: bill.sessionId,
          paymentId: payment.id,
          receiptId: receiptRow.id,
          version: updatedBill.version,
        },
        actorType: 'STAFF',
        actorId: staff.id,
      });

      const detail = await this.buildBillDetail(tx, staff.restaurantId, bill.id);
      const resBody: SettleBillResponseDto = {
        bill: detail,
        payment: {
          id: payment.id,
          billId: payment.billId,
          billRevisionId: payment.billRevisionId,
          status: payment.status,
          method: payment.method,
          amountMinor: payment.amountMinor.toString(),
          cashTenderMinor: payment.cashTenderMinor ? payment.cashTenderMinor.toString() : null,
          changeMinor: payment.changeMinor !== null ? payment.changeMinor.toString() : null,
          externalReference: payment.externalReference,
          recordedByUserId: payment.recordedByUserId,
          recordedByUserName: staff.name,
          recordedAt: payment.recordedAt.toISOString(),
        },
        receipt: {
          id: receiptRow.id,
          billId: receiptRow.billId,
          paymentId: receiptRow.paymentId,
          receiptNumber: receiptRow.receiptNumber,
          status: receiptRow.status,
          issuedAt: receiptRow.issuedAt.toISOString(),
          snapshot: receiptSnapshot,
        },
      };

      if (idempotencyKey) {
        await tx.idempotencyRecord.create({
          data: {
            actorScope,
            operation,
            idempotencyKey,
            requestHash: reqHash,
            responseStatus: 201,
            responseBody: resBody as unknown as Prisma.InputJsonValue,
            expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
          },
        });
      }

      return resBody;
    });

    this.outboxDispatcher.triggerDispatch();
    return response;
  }

  async getReceipt(staff: StaffIdentityDto, receiptId: string): Promise<ReceiptDto> {
    const receipt = await this.prisma.receipt.findFirst({
      where: { id: receiptId, restaurantId: staff.restaurantId },
    });
    if (!receipt) {
      throw new NotFoundException({
        error: { code: 'RECEIPT_NOT_FOUND', message: 'Receipt not found in your restaurant.' },
      });
    }
    return {
      id: receipt.id,
      billId: receipt.billId,
      paymentId: receipt.paymentId,
      receiptNumber: receipt.receiptNumber,
      status: receipt.status,
      issuedAt: receipt.issuedAt.toISOString(),
      snapshot: receiptSnapshotSchema.parse(receipt.snapshotJson),
    };
  }

  async getGuestBill(guest: AuthenticatedGuestContext): Promise<GuestBillResponseDto> {
    const bill = await this.prisma.bill.findFirst({
      where: { sessionId: guest.sessionId, restaurantId: guest.restaurantId },
      include: {
        restaurant: { select: { name: true, tagline: true } },
        session: {
          include: {
            table: { include: { area: true } },
          },
        },
        currentRevision: true,
        items: {
          orderBy: { createdAt: 'asc' },
          include: {
            orderItem: {
              include: {
                kitchenTask: { select: { status: true, servedAt: true, version: true } },
              },
            },
          },
        },
        payments: { where: { status: 'EFFECTIVE' }, take: 1 },
        receipts: { where: { status: 'EFFECTIVE' }, orderBy: { issuedAt: 'desc' }, take: 1, select: { id: true, status: true } },
      },
    });

    if (!bill) {
      throw new NotFoundException({
        error: { code: 'BILL_NOT_FOUND', message: 'Session bill not found.' },
      });
    }

    const revSnapshot = bill.currentRevision
      ? billRevisionSnapshotSchema.parse(bill.currentRevision.snapshotJson)
      : null;
    const effectivePayment = bill.payments[0] ?? null;

    return {
      billId: bill.id,
      sessionId: bill.sessionId,
      sessionStatus: bill.session.status,
      tableNumber: bill.session.table.tableNumber,
      areaName: bill.session.table.area.name,
      restaurantName: bill.restaurant.name,
      restaurantTagline: bill.restaurant.tagline,
      status: bill.status,
      currency: bill.currency,
      taxPolicyLabel: bill.session.taxPolicyLabel,
      cgstBps: bill.session.cgstBpsSnapshot,
      sgstBps: bill.session.sgstBpsSnapshot,
      subtotalMinor: revSnapshot ? revSnapshot.subtotalMinor : bill.subtotalMinor.toString(),
      adjustmentMinor: revSnapshot ? revSnapshot.adjustmentMinor : bill.adjustmentMinor.toString(),
      cgstMinor: revSnapshot ? revSnapshot.cgstMinor : bill.cgstMinor.toString(),
      sgstMinor: revSnapshot ? revSnapshot.sgstMinor : bill.sgstMinor.toString(),
      totalMinor: revSnapshot ? revSnapshot.totalMinor : bill.totalMinor.toString(),
      currentRevisionId: bill.currentRevisionId,
      revisionNumber: revSnapshot?.revisionNumber ?? null,
      finalizedAt: bill.currentRevision?.finalizedAt.toISOString() ?? null,
      paymentMethod: effectivePayment?.method ?? null,
      settledAt: effectivePayment?.recordedAt.toISOString() ?? null,
      receiptAvailable: bill.status === 'SETTLED' && bill.receipts.some((r) => r.status === 'EFFECTIVE'),
      nonFiscalNotice: NON_FISCAL_DEMONSTRATION_NOTICE,
      items: bill.items.map((bi) => ({
        id: bi.id,
        descriptionSnapshot: bi.descriptionSnapshot,
        quantity: bi.quantity,
        unitPriceMinor: bi.unitPriceMinor.toString(),
        lineAmountMinor: bi.lineAmountMinor.toString(),
        kitchenTaskStatus: bi.orderItem.kitchenTask?.status ?? null,
        kitchenTaskServedAt: bi.orderItem.kitchenTask?.servedAt?.toISOString() ?? null,
        kitchenTaskVersion: bi.orderItem.kitchenTask?.version ?? null,
        voidedAt: bi.voidedAt?.toISOString() ?? null,
        voidReason: bi.voidReason ?? null,
      })),
    };
  }

  async createBillAdjustment(
    staff: StaffIdentityDto,
    billId: string,
    input: CreateBillAdjustmentInput,
    idempotencyKey?: string,
    requestId?: string,
  ): Promise<BillingBillDetailDto> {
    const reqHash = hashRequest({ billId, ...input });
    const actorScope = `staff:${staff.id}`;
    const operation = `billing.adjust:${billId}`;

    const detail = await this.prisma.$transaction(async (tx) => {
      const scopeBill = await tx.bill.findFirst({
        where: { id: billId, restaurantId: staff.restaurantId },
        select: { id: true, sessionId: true },
      });
      if (!scopeBill) {
        throw new NotFoundException({ error: { code: 'BILL_NOT_FOUND', message: 'Bill not found in your restaurant.' } });
      }

      if (idempotencyKey) {
        const existing = await findIdempotencyRecord(tx, actorScope, operation, idempotencyKey);
        if (existing) {
          if (existing.requestHash !== reqHash) {
            throw new ConflictException({
              error: { code: 'IDEMPOTENCY_CONFLICT', message: 'Idempotency-Key reused with different payload.' },
            });
          }
          return existing.responseBody as unknown as BillingBillDetailDto;
        }
      }

      await tx.$queryRaw`SELECT id FROM dining_sessions WHERE id = ${scopeBill.sessionId} AND restaurant_id = ${staff.restaurantId} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM bills WHERE id = ${scopeBill.id} AND restaurant_id = ${staff.restaurantId} FOR UPDATE`;

      const bill = await tx.bill.findUniqueOrThrow({
        where: { id: scopeBill.id },
        include: { session: true },
      });
      if (bill.session.status === 'CLOSED') {
        throw new ConflictException({ error: { code: 'SESSION_CLOSED', message: 'Cannot adjust a closed session.' } });
      }
      if (bill.status !== 'DRAFT') {
        throw new ConflictException({
          error: { code: 'BILL_NOT_DRAFT', message: 'Reopen finalized bill before applying line waivers.' },
        });
      }
      if (bill.version !== input.expectedVersion) {
        throw new ConflictException({ error: { code: 'STALE_VERSION', message: 'Bill was modified. Refresh and retry.' } });
      }

      const billItem = await tx.billItem.findFirst({
        where: { id: input.billItemId, billId: bill.id, restaurantId: staff.restaurantId },
        include: {
          adjustment: true,
          orderItem: { include: { kitchenTask: true } },
        },
      });
      if (!billItem) {
        throw new NotFoundException({ error: { code: 'BILL_ITEM_NOT_FOUND', message: 'Bill item not found on this bill.' } });
      }
      if (billItem.voidedAt !== null || billItem.adjustment) {
        throw new ConflictException({
          error: { code: 'ALREADY_ADJUSTED', message: 'This bill item has already been cancelled or waived.' },
        });
      }
      if (!billItem.orderItem.kitchenTask || billItem.orderItem.kitchenTask.servedAt === null) {
        throw new ConflictException({
          error: { code: 'ITEM_NOT_SERVED', message: 'SERVED_WAIVER requires the item to be served first.' },
        });
      }

      const now = new Date();
      await tx.billItem.update({
        where: { id: billItem.id },
        data: { voidedAt: now, voidedByUserId: staff.id, voidReason: input.reason },
      });

      const adj = await tx.billAdjustment.create({
        data: {
          restaurantId: staff.restaurantId,
          billId: bill.id,
          billItemId: billItem.id,
          adjustmentType: 'SERVED_WAIVER',
          amountMinor: billItem.lineAmountMinor,
          reason: input.reason,
          adjustedByUserId: staff.id,
          createdAt: now,
        },
      });

      await tx.exceptionRecord.create({
        data: {
          restaurantId: staff.restaurantId,
          sessionId: bill.sessionId,
          resourceType: 'bill_item',
          resourceId: billItem.id,
          exceptionType: 'SERVED_WAIVER',
          status: 'RESOLVED',
          reason: input.reason,
          reportedByUserId: staff.id,
          reportedAt: now,
          resolvedByUserId: staff.id,
          resolvedAt: now,
          outcome: 'WAIVED',
          detailsJson: { billId: bill.id, adjustmentId: adj.id, amountMinor: adj.amountMinor.toString() },
        },
      });

      const allItems = await tx.billItem.findMany({ where: { billId: bill.id }, select: { lineAmountMinor: true } });
      const allAdjs = await tx.billAdjustment.findMany({ where: { billId: bill.id }, select: { amountMinor: true } });
      let totalAdjMinor = 0n;
      for (const a of allAdjs) totalAdjMinor += a.amountMinor;

      const financials = computeBillFinancials({
        lineAmountsMinor: allItems.map((i) => i.lineAmountMinor),
        adjustmentMinor: totalAdjMinor,
        cgstBps: bill.session.cgstBpsSnapshot,
        sgstBps: bill.session.sgstBpsSnapshot,
      });

      const updatedBill = await tx.bill.update({
        where: { id: bill.id },
        data: {
          subtotalMinor: financials.subtotalMinor,
          adjustmentMinor: financials.adjustmentMinor,
          cgstMinor: financials.cgstMinor,
          sgstMinor: financials.sgstMinor,
          totalMinor: financials.totalMinor,
          version: { increment: 1 },
        },
      });

      await tx.auditLog.create({
        data: {
          restaurantId: staff.restaurantId,
          actorType: 'STAFF',
          actorId: staff.id,
          action: 'billing.adjustment_created',
          targetType: 'bill',
          targetId: bill.id,
          requestId,
          details: {
            sessionId: bill.sessionId,
            billItemId: billItem.id,
            adjustmentId: adj.id,
            adjustmentType: 'SERVED_WAIVER',
            amountMinor: adj.amountMinor.toString(),
            billTotalMinor: updatedBill.totalMinor.toString(),
            reason: input.reason,
          },
        },
      });

      await this.outbox.enqueueInTx(tx, {
        restaurantId: staff.restaurantId,
        eventType: 'bill.adjusted',
        aggregateType: 'Bill',
        aggregateId: bill.id,
        aggregateVersion: updatedBill.version,
        payload: { billId: bill.id, sessionId: bill.sessionId, adjustmentId: adj.id },
        actorType: 'STAFF',
        actorId: staff.id,
      });

      const res = await this.buildBillDetail(tx, staff.restaurantId, bill.id);
      if (idempotencyKey) {
        await tx.idempotencyRecord.create({
          data: {
            actorScope,
            operation,
            idempotencyKey,
            requestHash: reqHash,
            responseStatus: 200,
            responseBody: res as unknown as Prisma.InputJsonValue,
            expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
          },
        });
      }
      return res;
    });

    this.outboxDispatcher.triggerDispatch();
    return detail;
  }

  async reopenBill(
    staff: StaffIdentityDto,
    billId: string,
    input: ReopenBillInput,
    idempotencyKey?: string,
    requestId?: string,
  ): Promise<BillingBillDetailDto> {
    const reqHash = hashRequest({ billId, ...input });
    const actorScope = `staff:${staff.id}`;
    const operation = `billing.reopen:${billId}`;

    const detail = await this.prisma.$transaction(async (tx) => {
      const scopeBill = await tx.bill.findFirst({
        where: { id: billId, restaurantId: staff.restaurantId },
        select: { id: true, sessionId: true },
      });
      if (!scopeBill) {
        throw new NotFoundException({ error: { code: 'BILL_NOT_FOUND', message: 'Bill not found in your restaurant.' } });
      }

      if (idempotencyKey) {
        const existing = await findIdempotencyRecord(tx, actorScope, operation, idempotencyKey);
        if (existing) {
          if (existing.requestHash !== reqHash) {
            throw new ConflictException({
              error: { code: 'IDEMPOTENCY_CONFLICT', message: 'Idempotency-Key reused with different payload.' },
            });
          }
          return existing.responseBody as unknown as BillingBillDetailDto;
        }
      }

      await tx.$queryRaw`SELECT id FROM dining_sessions WHERE id = ${scopeBill.sessionId} AND restaurant_id = ${staff.restaurantId} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM bills WHERE id = ${scopeBill.id} AND restaurant_id = ${staff.restaurantId} FOR UPDATE`;

      const bill = await tx.bill.findUniqueOrThrow({
        where: { id: scopeBill.id },
        include: { session: true },
      });

      if (bill.session.status === 'CLOSED') {
        throw new ConflictException({ error: { code: 'SESSION_CLOSED', message: 'Cannot reopen a closed visit.' } });
      }
      if (bill.status === 'SETTLED') {
        throw new ConflictException({ error: { code: 'BILL_ALREADY_SETTLED', message: 'Settled bills cannot be reopened.' } });
      }
      if (bill.status === 'PAYMENT_UNCERTAIN') {
        throw new ConflictException({
          error: { code: 'PAYMENT_UNCERTAIN_EXISTS', message: 'Resolve payment uncertainty before reopening.' },
        });
      }
      if (bill.status !== 'DRAFT' && bill.status !== 'FINALIZED') {
        throw new ConflictException({
          error: { code: 'INVALID_BILL_STATE', message: `Bill in ${bill.status} state cannot be reopened.` },
        });
      }
      if (bill.version !== input.expectedVersion) {
        throw new ConflictException({ error: { code: 'STALE_VERSION', message: 'Bill was modified. Refresh and retry.' } });
      }

      const existingPay = await tx.payment.findFirst({
        where: { billId: bill.id, status: { in: ['EFFECTIVE', 'UNCERTAIN'] } },
        select: { id: true },
      });
      if (existingPay) {
        throw new ConflictException({
          error: { code: 'PAYMENT_EXISTS', message: 'Bill has an effective or uncertain payment.' },
        });
      }

      const now = new Date();
      if (bill.status === 'DRAFT') {
        if (
          !staff.permissions.includes(PERMISSIONS.BILLING_REOPEN_CHECKOUT) &&
          !staff.permissions.includes(PERMISSIONS.BILLING_REOPEN_FINALIZED)
        ) {
          throw new ForbiddenException({ error: { code: 'FORBIDDEN', message: 'Missing permission to reopen checkout.' } });
        }
        if (bill.session.status !== 'CLOSING') {
          throw new ConflictException({ error: { code: 'SESSION_NOT_CLOSING', message: 'Session is not in CLOSING state.' } });
        }
      } else {
        // FINALIZED unpaid bill
        if (!staff.permissions.includes(PERMISSIONS.BILLING_REOPEN_FINALIZED)) {
          throw new ForbiddenException({
            error: {
              code: 'MANAGER_AUTHORITY_REQUIRED',
              message: 'Reopening a finalized bill requires manager or owner authorization.',
            },
          });
        }
        if (bill.currentRevisionId) {
          await tx.billRevision.update({
            where: { id: bill.currentRevisionId },
            data: { status: 'SUPERSEDED' },
          });
        }
      }

      const updatedBill = await tx.bill.update({
        where: { id: bill.id },
        data: {
          status: 'DRAFT',
          currentRevisionId: null,
          version: { increment: 1 },
        },
      });

      await tx.diningSession.update({
        where: { id: bill.sessionId },
        data: {
          status: 'OPEN',
          version: { increment: 1 },
        },
      });

      await tx.serviceRequest.updateMany({
        where: {
          restaurantId: staff.restaurantId,
          sessionId: bill.sessionId,
          requestType: 'BILL',
          status: { in: ['OPEN', 'ACKNOWLEDGED'] },
        },
        data: {
          status: 'DISMISSED',
          dismissedByUserId: staff.id,
          dismissedAt: now,
          dismissReason: 'CHECKOUT_REOPENED',
          version: { increment: 1 },
        },
      });

      await tx.auditLog.create({
        data: {
          restaurantId: staff.restaurantId,
          actorType: 'STAFF',
          actorId: staff.id,
          action: bill.status === 'FINALIZED' ? 'bill.reopened_finalized' : 'bill.reopened_checkout',
          targetType: 'bill',
          targetId: bill.id,
          requestId,
          details: {
            sessionId: bill.sessionId,
            previousStatus: bill.status,
            previousRevisionId: bill.currentRevisionId,
            reason: input.reason,
            version: updatedBill.version,
          },
        },
      });

      await this.outbox.enqueueInTx(tx, {
        restaurantId: staff.restaurantId,
        eventType: 'bill.reopened',
        aggregateType: 'Bill',
        aggregateId: bill.id,
        aggregateVersion: updatedBill.version,
        payload: { billId: bill.id, sessionId: bill.sessionId, version: updatedBill.version },
        actorType: 'STAFF',
        actorId: staff.id,
      });

      const res = await this.buildBillDetail(tx, staff.restaurantId, bill.id);
      if (idempotencyKey) {
        await tx.idempotencyRecord.create({
          data: {
            actorScope,
            operation,
            idempotencyKey,
            requestHash: reqHash,
            responseStatus: 200,
            responseBody: res as unknown as Prisma.InputJsonValue,
            expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
          },
        });
      }
      return res;
    });

    this.outboxDispatcher.triggerDispatch();
    return detail;
  }

  async resolveUncertainty(
    staff: StaffIdentityDto,
    billId: string,
    input: ResolveUncertaintyInput,
    idempotencyKey?: string,
    requestId?: string,
  ): Promise<SettleBillResponseDto> {
    const reqHash = hashRequest({ billId, ...input });
    const actorScope = `staff:${staff.id}`;
    const operation = `billing.resolve_uncertainty:${billId}`;

    const result = await this.prisma.$transaction(async (tx) => {
      const scopeBill = await tx.bill.findFirst({
        where: { id: billId, restaurantId: staff.restaurantId },
        select: { id: true, sessionId: true },
      });
      if (!scopeBill) {
        throw new NotFoundException({ error: { code: 'BILL_NOT_FOUND', message: 'Bill not found in your restaurant.' } });
      }

      if (idempotencyKey) {
        const existing = await findIdempotencyRecord(tx, actorScope, operation, idempotencyKey);
        if (existing) {
          if (existing.requestHash !== reqHash) {
            throw new ConflictException({
              error: { code: 'IDEMPOTENCY_CONFLICT', message: 'Idempotency-Key reused with different payload.' },
            });
          }
          return existing.responseBody as unknown as SettleBillResponseDto;
        }
      }

      await tx.$queryRaw`SELECT id FROM dining_sessions WHERE id = ${scopeBill.sessionId} AND restaurant_id = ${staff.restaurantId} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM bills WHERE id = ${scopeBill.id} AND restaurant_id = ${staff.restaurantId} FOR UPDATE`;

      const bill = await tx.bill.findUniqueOrThrow({
        where: { id: scopeBill.id },
        include: { session: true, currentRevision: true },
      });

      if (bill.status !== 'PAYMENT_UNCERTAIN' || !bill.currentRevision) {
        throw new ConflictException({
          error: { code: 'BILL_NOT_UNCERTAIN', message: 'Bill does not have an unresolved uncertain payment.' },
        });
      }
      if (bill.version !== input.expectedVersion) {
        throw new ConflictException({ error: { code: 'STALE_VERSION', message: 'Bill was modified. Refresh and retry.' } });
      }

      const payment = await tx.payment.findFirst({
        where: { id: input.paymentId, billId: bill.id, restaurantId: staff.restaurantId },
      });
      if (!payment || payment.status !== 'UNCERTAIN') {
        throw new ConflictException({
          error: { code: 'INVALID_PAYMENT_FOR_RESOLUTION', message: 'Specified payment is not in UNCERTAIN state.' },
        });
      }

      const now = new Date();
      let receiptId: string | null = null;
      let receiptNumber: string | null = null;
      let updatedBillStatus: BillStatusDto;

      if (input.resolution === 'CONFIRMED') {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: 'EFFECTIVE',
            resolvedByUserId: staff.id,
            resolvedAt: now,
            externalReference: input.externalReference ?? payment.externalReference,
          },
        });

        const revSnapshot = billRevisionSnapshotSchema.parse(bill.currentRevision.snapshotJson);
        receiptNumber = generateReceiptNumber(now);
        const receiptSnapshot = receiptSnapshotSchema.parse({
          restaurantId: bill.restaurantId,
          restaurantName: revSnapshot.restaurantName,
          restaurantTagline: revSnapshot.restaurantTagline,
          receiptNumber,
          currency: revSnapshot.currency,
          sessionId: bill.sessionId,
          billId: bill.id,
          billRevisionId: bill.currentRevision.id,
          revisionNumber: revSnapshot.revisionNumber,
          tableNumber: revSnapshot.tableNumber,
          areaName: revSnapshot.areaName,
          taxPolicyLabel: revSnapshot.taxPolicyLabel,
          cgstBps: revSnapshot.cgstBps,
          sgstBps: revSnapshot.sgstBps,
          subtotalMinor: revSnapshot.subtotalMinor,
          adjustmentMinor: revSnapshot.adjustmentMinor,
          cgstMinor: revSnapshot.cgstMinor,
          sgstMinor: revSnapshot.sgstMinor,
          totalPaidMinor: payment.amountMinor.toString(),
          paymentMethod: payment.method,
          cashTenderMinor: payment.cashTenderMinor ? payment.cashTenderMinor.toString() : null,
          changeMinor: payment.changeMinor !== null ? payment.changeMinor.toString() : null,
          cashierUserId: staff.id,
          cashierName: staff.name,
          settledAt: now.toISOString(),
          nonFiscalNotice: NON_FISCAL_DEMONSTRATION_NOTICE,
          items: revSnapshot.items,
        });

        const receiptRow = await tx.receipt.create({
          data: {
            restaurantId: bill.restaurantId,
            billId: bill.id,
            paymentId: payment.id,
            receiptNumber,
            status: 'EFFECTIVE',
            snapshotJson: receiptSnapshot as unknown as Prisma.InputJsonValue,
            issuedAt: now,
          },
        });
        receiptId = receiptRow.id;
        updatedBillStatus = 'SETTLED';
      } else {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: 'FAILED',
            resolvedByUserId: staff.id,
            resolvedAt: now,
            externalReference: input.externalReference ?? payment.externalReference,
          },
        });
        updatedBillStatus =
          bill.session.status === 'CLOSED' && bill.session.closureOutcome === 'UNPAID_EXCEPTION'
            ? 'UNPAID_EXCEPTION'
            : 'FINALIZED';
      }

      const updatedBill = await tx.bill.update({
        where: { id: bill.id },
        data: { status: updatedBillStatus, version: { increment: 1 } },
      });

      await tx.exceptionRecord.updateMany({
        where: {
          restaurantId: staff.restaurantId,
          resourceType: 'payment',
          resourceId: payment.id,
          exceptionType: 'PAYMENT_UNCERTAINTY',
          status: 'OPEN',
        },
        data: {
          status: 'RESOLVED',
          resolvedByUserId: staff.id,
          resolvedAt: now,
          outcome: input.resolution,
        },
      });

      await tx.auditLog.create({
        data: {
          restaurantId: staff.restaurantId,
          actorType: 'STAFF',
          actorId: staff.id,
          action: input.resolution === 'CONFIRMED' ? 'bill.uncertainty_confirmed' : 'bill.uncertainty_failed',
          targetType: 'bill',
          targetId: bill.id,
          requestId,
          details: {
            sessionId: bill.sessionId,
            paymentId: payment.id,
            receiptId,
            receiptNumber,
            resolution: input.resolution,
            version: updatedBill.version,
          },
        },
      });

      await this.outbox.enqueueInTx(tx, {
        restaurantId: bill.restaurantId,
        eventType: input.resolution === 'CONFIRMED' ? 'bill.settled' : 'bill.uncertainty_resolved',
        aggregateType: 'Bill',
        aggregateId: bill.id,
        aggregateVersion: updatedBill.version,
        payload: { billId: bill.id, sessionId: bill.sessionId, paymentId: payment.id, version: updatedBill.version },
        actorType: 'STAFF',
        actorId: staff.id,
      });

      const detail = await this.buildBillDetail(tx, staff.restaurantId, bill.id);
      const resBody: SettleBillResponseDto = {
        bill: detail,
        payment: detail.payments.find((p) => p.id === payment.id)!,
        receipt: input.resolution === 'CONFIRMED' ? detail.receipt : null,
      };
      if (idempotencyKey) {
        await tx.idempotencyRecord.create({
          data: {
            actorScope,
            operation,
            idempotencyKey,
            requestHash: reqHash,
            responseStatus: 200,
            responseBody: resBody as unknown as Prisma.InputJsonValue,
            expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
          },
        });
      }
      return resBody;
    });

    this.outboxDispatcher.triggerDispatch();
    return result;
  }

  async reverseSettlement(
    staff: StaffIdentityDto,
    billId: string,
    input: ReverseSettlementInput,
    idempotencyKey?: string,
    requestId?: string,
  ): Promise<BillingBillDetailDto> {
    const reqHash = hashRequest({ billId, ...input });
    const actorScope = `staff:${staff.id}`;
    const operation = `billing.reverse_settlement:${billId}`;

    const detail = await this.prisma.$transaction(async (tx) => {
      const scopeBill = await tx.bill.findFirst({
        where: { id: billId, restaurantId: staff.restaurantId },
        select: { id: true, sessionId: true },
      });
      if (!scopeBill) {
        throw new NotFoundException({ error: { code: 'BILL_NOT_FOUND', message: 'Bill not found in your restaurant.' } });
      }

      if (idempotencyKey) {
        const existing = await findIdempotencyRecord(tx, actorScope, operation, idempotencyKey);
        if (existing) {
          if (existing.requestHash !== reqHash) {
            throw new ConflictException({
              error: { code: 'IDEMPOTENCY_CONFLICT', message: 'Idempotency-Key reused with different payload.' },
            });
          }
          return existing.responseBody as unknown as BillingBillDetailDto;
        }
      }

      await tx.$queryRaw`SELECT id FROM dining_sessions WHERE id = ${scopeBill.sessionId} AND restaurant_id = ${staff.restaurantId} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM bills WHERE id = ${scopeBill.id} AND restaurant_id = ${staff.restaurantId} FOR UPDATE`;

      const bill = await tx.bill.findUniqueOrThrow({ where: { id: scopeBill.id } });
      if (bill.status !== 'SETTLED') {
        throw new ConflictException({
          error: { code: 'BILL_NOT_SETTLED', message: 'Only settled bills can have their settlement reversed.' },
        });
      }
      if (bill.version !== input.expectedVersion) {
        throw new ConflictException({ error: { code: 'STALE_VERSION', message: 'Bill was modified. Refresh and retry.' } });
      }

      const payment = await tx.payment.findFirst({
        where: { id: input.paymentId, billId: bill.id, restaurantId: staff.restaurantId },
        include: { receipt: true },
      });
      if (!payment || payment.status !== 'EFFECTIVE') {
        throw new ConflictException({
          error: { code: 'INVALID_PAYMENT_FOR_REVERSAL', message: 'Specified payment is not an effective settlement.' },
        });
      }

      const now = new Date();
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'REVERSED',
          reversedByUserId: staff.id,
          reversedAt: now,
          reversalReason: input.reason,
        },
      });

      if (payment.receipt) {
        await tx.receipt.update({
          where: { id: payment.receipt.id },
          data: { status: 'REVERSED' },
        });
      }

      const updatedBill = await tx.bill.update({
        where: { id: bill.id },
        data: { status: 'PAYMENT_REVERSED', version: { increment: 1 } },
      });

      await tx.exceptionRecord.create({
        data: {
          restaurantId: staff.restaurantId,
          sessionId: bill.sessionId,
          resourceType: 'payment',
          resourceId: payment.id,
          exceptionType: 'SETTLEMENT_REVERSAL',
          status: 'RESOLVED',
          reason: input.reason,
          reportedByUserId: staff.id,
          reportedAt: now,
          resolvedByUserId: staff.id,
          resolvedAt: now,
          outcome: 'REVERSED',
          detailsJson: {
            billId: bill.id,
            receiptId: payment.receipt?.id ?? null,
            amountMinor: payment.amountMinor.toString(),
          },
        },
      });

      await tx.auditLog.create({
        data: {
          restaurantId: staff.restaurantId,
          actorType: 'STAFF',
          actorId: staff.id,
          action: 'bill.settlement_reversed',
          targetType: 'bill',
          targetId: bill.id,
          requestId,
          details: {
            sessionId: bill.sessionId,
            paymentId: payment.id,
            receiptId: payment.receipt?.id ?? null,
            reason: input.reason,
            version: updatedBill.version,
          },
        },
      });

      await this.outbox.enqueueInTx(tx, {
        restaurantId: staff.restaurantId,
        eventType: 'bill.payment_reversed',
        aggregateType: 'Bill',
        aggregateId: bill.id,
        aggregateVersion: updatedBill.version,
        payload: { billId: bill.id, sessionId: bill.sessionId, paymentId: payment.id, version: updatedBill.version },
        actorType: 'STAFF',
        actorId: staff.id,
      });

      const res = await this.buildBillDetail(tx, staff.restaurantId, bill.id);
      if (idempotencyKey) {
        await tx.idempotencyRecord.create({
          data: {
            actorScope,
            operation,
            idempotencyKey,
            requestHash: reqHash,
            responseStatus: 200,
            responseBody: res as unknown as Prisma.InputJsonValue,
            expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
          },
        });
      }
      return res;
    });

    this.outboxDispatcher.triggerDispatch();
    return detail;
  }

  async correctPaymentMethod(
    staff: StaffIdentityDto,
    billId: string,
    input: CorrectPaymentMethodInput,
    idempotencyKey?: string,
    requestId?: string,
  ): Promise<BillingBillDetailDto> {
    const reqHash = hashRequest({ billId, ...input });
    const actorScope = `staff:${staff.id}`;
    const operation = `billing.correct_method:${billId}`;

    const detail = await this.prisma.$transaction(async (tx) => {
      const scopeBill = await tx.bill.findFirst({
        where: { id: billId, restaurantId: staff.restaurantId },
        select: { id: true, sessionId: true },
      });
      if (!scopeBill) {
        throw new NotFoundException({ error: { code: 'BILL_NOT_FOUND', message: 'Bill not found in your restaurant.' } });
      }

      if (idempotencyKey) {
        const existing = await findIdempotencyRecord(tx, actorScope, operation, idempotencyKey);
        if (existing) {
          if (existing.requestHash !== reqHash) {
            throw new ConflictException({
              error: { code: 'IDEMPOTENCY_CONFLICT', message: 'Idempotency-Key reused with different payload.' },
            });
          }
          return existing.responseBody as unknown as BillingBillDetailDto;
        }
      }

      await tx.$queryRaw`SELECT id FROM dining_sessions WHERE id = ${scopeBill.sessionId} AND restaurant_id = ${staff.restaurantId} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM bills WHERE id = ${scopeBill.id} AND restaurant_id = ${staff.restaurantId} FOR UPDATE`;

      const bill = await tx.bill.findUniqueOrThrow({ where: { id: scopeBill.id } });
      if (bill.status !== 'SETTLED') {
        throw new ConflictException({
          error: { code: 'BILL_NOT_SETTLED', message: 'Payment method correction requires a settled bill.' },
        });
      }
      if (bill.version !== input.expectedVersion) {
        throw new ConflictException({ error: { code: 'STALE_VERSION', message: 'Bill was modified. Refresh and retry.' } });
      }

      const payment = await tx.payment.findFirst({
        where: { id: input.paymentId, billId: bill.id, restaurantId: staff.restaurantId },
        include: { methodCorrections: { orderBy: { correctedAt: 'desc' }, take: 1 } },
      });
      if (!payment || payment.status !== 'EFFECTIVE') {
        throw new ConflictException({
          error: { code: 'INVALID_PAYMENT_FOR_CORRECTION', message: 'Specified payment is not an effective settlement.' },
        });
      }

      const currentEffectiveMethod = payment.methodCorrections[0]?.correctedMethod ?? payment.method;
      if (input.correctedMethod === currentEffectiveMethod) {
        throw new UnprocessableEntityException({
          error: { code: 'SAME_PAYMENT_METHOD', message: 'Corrected method must differ from the current method.' },
        });
      }
      if (input.correctedMethod === 'CASH') {
        if (!input.cashTenderMinor) {
          throw new UnprocessableEntityException({
            error: { code: 'CASH_TENDER_REQUIRED', message: 'Valid cash tender is required when correcting to CASH.' },
          });
        }
        const tender = parseMinorAmount(input.cashTenderMinor, 'cashTenderMinor');
        computeCashSettlement({ payableMinor: payment.amountMinor, cashTenderMinor: tender });
      }

      const now = new Date();
      const correction = await tx.paymentMethodCorrection.create({
        data: {
          restaurantId: staff.restaurantId,
          billId: bill.id,
          paymentId: payment.id,
          previousMethod: currentEffectiveMethod,
          correctedMethod: input.correctedMethod,
          reason: input.reason,
          correctedByUserId: staff.id,
          correctedAt: now,
        },
      });

      const updatedBill = await tx.bill.update({
        where: { id: bill.id },
        data: { version: { increment: 1 } },
      });

      await tx.exceptionRecord.create({
        data: {
          restaurantId: staff.restaurantId,
          sessionId: bill.sessionId,
          resourceType: 'payment',
          resourceId: payment.id,
          exceptionType: 'PAYMENT_METHOD_CORRECTION',
          status: 'RESOLVED',
          reason: input.reason,
          reportedByUserId: staff.id,
          reportedAt: now,
          resolvedByUserId: staff.id,
          resolvedAt: now,
          outcome: `${currentEffectiveMethod} -> ${input.correctedMethod}`,
          detailsJson: { correctionId: correction.id, billId: bill.id },
        },
      });

      await tx.auditLog.create({
        data: {
          restaurantId: staff.restaurantId,
          actorType: 'STAFF',
          actorId: staff.id,
          action: 'bill.payment_method_corrected',
          targetType: 'bill',
          targetId: bill.id,
          requestId,
          details: {
            sessionId: bill.sessionId,
            paymentId: payment.id,
            correctionId: correction.id,
            previousMethod: currentEffectiveMethod,
            correctedMethod: input.correctedMethod,
            reason: input.reason,
          },
        },
      });

      await this.outbox.enqueueInTx(tx, {
        restaurantId: staff.restaurantId,
        eventType: 'bill.payment_method_corrected',
        aggregateType: 'Bill',
        aggregateId: bill.id,
        aggregateVersion: updatedBill.version,
        payload: { billId: bill.id, sessionId: bill.sessionId, paymentId: payment.id, correctionId: correction.id },
        actorType: 'STAFF',
        actorId: staff.id,
      });

      const res = await this.buildBillDetail(tx, staff.restaurantId, bill.id);
      if (idempotencyKey) {
        await tx.idempotencyRecord.create({
          data: {
            actorScope,
            operation,
            idempotencyKey,
            requestHash: reqHash,
            responseStatus: 200,
            responseBody: res as unknown as Prisma.InputJsonValue,
            expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
          },
        });
      }
      return res;
    });

    this.outboxDispatcher.triggerDispatch();
    return detail;
  }

  async getGuestReceipt(guest: AuthenticatedGuestContext): Promise<GuestReceiptResponseDto> {
    const receipt = await this.prisma.receipt.findFirst({
      where: {
        restaurantId: guest.restaurantId,
        status: 'EFFECTIVE',
        bill: { sessionId: guest.sessionId, status: 'SETTLED' },
      },
      orderBy: { issuedAt: 'desc' },
    });

    if (!receipt) {
      throw new NotFoundException({
        error: { code: 'RECEIPT_NOT_FOUND', message: 'Receipt is not available until the bill is settled.' },
      });
    }

    return {
      receipt: {
        id: receipt.id,
        billId: receipt.billId,
        paymentId: receipt.paymentId,
        receiptNumber: receipt.receiptNumber,
        status: receipt.status,
        issuedAt: receipt.issuedAt.toISOString(),
        snapshot: receiptSnapshotSchema.parse(receipt.snapshotJson),
      },
    };
  }
}
