import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { OrderLineInput, StaffIdentityDto } from '@dineflow/contracts';
import { Prisma } from '../../generated/prisma/client.js';
import {
  calculateConsolidatedTax,
  MenuQuotationService,
  type ComputedQuotation,
  type TaxPolicySnapshot,
} from '../menu/menu-quotation.service.js';
import { OutboxService } from '../outbox/outbox.service.js';
import { SessionsService } from '../sessions/sessions.service.js';
import { decidePendingOrder, lockPendingOrder } from './pending-order.js';

const EXPIRED_FOR_STAFF = 'This order has expired. If the guests still want it, enter it in POS.';

export type OrderAcceptanceFailureHook = (stage: 'AFTER_ORDER_ACCEPTED' | 'AFTER_KITCHEN_TASK' | 'AFTER_BILL_UPDATE') => void;

export function buildBillItemDescription(
  dishName: string,
  variantName: string | null,
  modifierNames: string[],
): string {
  const parts = [dishName];
  if (variantName) parts.push(`(${variantName})`);
  if (modifierNames.length > 0) parts.push(`[${modifierNames.join(', ')}]`);
  return parts.join(' ');
}

export function generateOrderDisplayNumber(now: Date): string {
  const hh = String(now.getUTCHours()).padStart(2, '0');
  const mm = String(now.getUTCMinutes()).padStart(2, '0');
  const ss = String(now.getUTCSeconds()).padStart(2, '0');
  const rand = Math.floor(100 + Math.random() * 900);
  return `ORD-${hh}${mm}${ss}-${rand}`;
}

@Injectable()
export class OrderAcceptanceService {
  private testFailureHook: OrderAcceptanceFailureHook | null = null;

  constructor(
    @Inject(MenuQuotationService) private readonly quotationService: MenuQuotationService,
    @Inject(SessionsService) private readonly sessionsService: SessionsService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
  ) {}

  /**
   * Test-only hook for verifying PostgreSQL transaction atomicity (no public endpoint).
   */
  setTestFailureHook(hook: OrderAcceptanceFailureHook | null): void {
    this.testFailureHook = hook;
  }

  async acceptPendingOrderInTx(
    tx: Prisma.TransactionClient,
    params: {
      staff: StaffIdentityDto;
      orderId: string;
      expectedVersion: number;
      verifyGuestCredentialId?: string;
      correlationRef?: string;
      requestId?: string;
    },
  ): Promise<{ orderId: string; sessionId: string; displayNumber: string }> {
    const orderMeta = await tx.order.findFirst({
      where: { id: params.orderId, restaurantId: params.staff.restaurantId },
      select: { id: true, sessionId: true },
    });
    if (!orderMeta) {
      throw new NotFoundException({
        error: { code: 'ORDER_NOT_FOUND', message: 'Order not found.' },
      });
    }

    // Lock DiningSession first (consistent lock order: DiningSession -> Order -> GuestCredential -> MenuItem -> Bill)
    await tx.$queryRaw`
      SELECT id FROM dining_sessions
      WHERE id = ${orderMeta.sessionId} AND restaurant_id = ${params.staff.restaurantId}
      FOR UPDATE
    `;

    const session = await tx.diningSession.findUniqueOrThrow({
      where: { id: orderMeta.sessionId },
      include: { bill: true },
    });

    if (session.status !== 'OPEN') {
      throw new ConflictException({
        error: { code: 'SESSION_NOT_OPEN', message: 'Orders can only be accepted while the dining session is OPEN.' },
      });
    }
    if (!session.bill) {
      throw new ConflictException({
        error: { code: 'BILL_NOT_FOUND', message: 'Session draft bill is missing.' },
      });
    }

    await lockPendingOrder(tx, orderMeta.id, params.expectedVersion, EXPIRED_FOR_STAFF);
    const order = await tx.order.findUniqueOrThrow({
      where: { id: orderMeta.id },
      include: {
        submittedByGuest: true,
        items: {
          orderBy: { createdAt: 'asc' },
          include: { modifiers: true },
        },
      },
    });

    // Guest verification check for QR orders
    if (order.source === 'QR' && order.submittedByGuestId) {
      const cred = order.submittedByGuest;
      const now = new Date();
      const live = cred && cred.status !== 'REVOKED' && cred.status !== 'EXPIRED' && cred.expiresAt > now;
      // A phone that was once approved vouches for the orders it sent, even after it was released or expired. That says
      // nothing about its access, which stays ended. A phone nobody approved vouches for nothing.
      if (!cred || cred.sessionId !== session.id || (!live && cred.approvedAt === null)) {
        throw new ConflictException({
          error: {
            code: 'GUEST_CREDENTIAL_INVALID',
            message: 'Guest verification credential has expired or been revoked.',
          },
        });
      }

      if (cred.status === 'PROVISIONAL' && cred.promotionAuthorizedAt === null) {
        if (!params.verifyGuestCredentialId || params.verifyGuestCredentialId !== cred.id) {
          throw new ConflictException({
            error: {
              code: 'GUEST_VERIFICATION_REQUIRED',
              message: 'Physical verification of the guest correlation reference is required to accept this order.',
            },
          });
        }
        await this.sessionsService.authorizeGuestApprovalInTx(
          tx,
          params.staff,
          session.id,
          {
            credentialId: cred.id,
            correlationRef: params.correlationRef ?? cred.correlationRef,
            expectedVersion: cred.version,
          },
          cred.isReplacement ? 'REPLACEMENT' : 'FIRST_APPROVAL',
          now,
        );
      }
    }

    const taxPolicy: TaxPolicySnapshot = {
      cgstBps: session.cgstBpsSnapshot,
      sgstBps: session.sgstBpsSnapshot,
      taxPolicyLabel: session.taxPolicyLabel,
    };

    const quoteLines: OrderLineInput[] = order.items.map((item) => ({
      menuItemId: item.menuItemId,
      variantId: item.variantId,
      modifierOptionIds: item.modifiers.map((m) => m.modifierOptionId),
      quantity: item.quantity,
      instructions: item.instructions,
      expectedPricingVersion: item.pricingVersionSnapshot,
    }));

    const computed = await this.quotationService.quoteInTx(
      tx,
      params.staff.restaurantId,
      quoteLines,
      taxPolicy,
      { lockMenuItems: true, checkExpectedPricingVersion: true },
    );

    // Ensure quoted unit price still matches authoritative price
    for (let i = 0; i < order.items.length; i++) {
      const existingItem = order.items[i]!;
      const recomputedLine = computed.lines[i]!;
      if (existingItem.quotedUnitPriceMinor !== recomputedLine.unitPriceMinor) {
        throw new ConflictException({
          error: {
            code: 'PRICE_CHANGED',
            message: `Price for "${recomputedLine.menuItemName}" changed since submission. Reject and re-quote.`,
          },
        });
      }
    }

    // The last lock this decision needs; taken now so that waiting for it cannot carry the order past its deadline.
    await tx.$queryRaw`SELECT id FROM bills WHERE id = ${session.bill.id} FOR UPDATE`;
    const now = await decidePendingOrder(tx, order.id, params.expectedVersion, EXPIRED_FOR_STAFF, {
      decisionStatus: 'ACCEPTED',
      decidedByUserId: params.staff.id,
    });

    this.testFailureHook?.('AFTER_ORDER_ACCEPTED');

    await this.persistAcceptedLinesAndBillInTx(tx, {
      restaurantId: params.staff.restaurantId,
      sessionId: session.id,
      billId: session.bill.id,
      billAdjustmentMinor: session.bill.adjustmentMinor,
      orderId: order.id,
      orderVersion: order.version + 1,
      orderDisplayNumber: order.displayNumber,
      source: order.source,
      staffId: params.staff.id,
      orderItems: order.items.map((it) => ({ id: it.id })),
      computed,
      taxPolicy,
      requestId: params.requestId,
      now,
    });

    return {
      orderId: order.id,
      sessionId: session.id,
      displayNumber: order.displayNumber,
    };
  }

  async createAndAcceptPosOrderInTx(
    tx: Prisma.TransactionClient,
    params: {
      staff: StaffIdentityDto;
      sessionId: string;
      items: OrderLineInput[];
      requestId?: string;
      now?: Date;
    },
  ): Promise<{ orderId: string; sessionId: string; displayNumber: string }> {
    const now = params.now ?? new Date();

    await tx.$queryRaw`
      SELECT id FROM dining_sessions
      WHERE id = ${params.sessionId} AND restaurant_id = ${params.staff.restaurantId}
      FOR UPDATE
    `;

    const session = await tx.diningSession.findFirst({
      where: { id: params.sessionId, restaurantId: params.staff.restaurantId },
      include: { bill: true },
    });

    if (!session) {
      throw new NotFoundException({
        error: { code: 'SESSION_NOT_FOUND', message: 'Dining session not found.' },
      });
    }
    if (session.status !== 'OPEN') {
      throw new ConflictException({
        error: { code: 'SESSION_NOT_OPEN', message: 'POS orders can only be created while the dining session is OPEN.' },
      });
    }
    if (!session.bill) {
      throw new ConflictException({
        error: { code: 'BILL_NOT_FOUND', message: 'Session draft bill is missing.' },
      });
    }

    const taxPolicy: TaxPolicySnapshot = {
      cgstBps: session.cgstBpsSnapshot,
      sgstBps: session.sgstBpsSnapshot,
      taxPolicyLabel: session.taxPolicyLabel,
    };

    const computed = await this.quotationService.quoteInTx(
      tx,
      params.staff.restaurantId,
      params.items,
      taxPolicy,
      { lockMenuItems: true, checkExpectedPricingVersion: true },
    );

    const displayNumber = generateOrderDisplayNumber(now);
    const createdOrder = await tx.order.create({
      data: {
        restaurantId: params.staff.restaurantId,
        sessionId: session.id,
        displayNumber,
        source: 'POS',
        submittedByStaffId: params.staff.id,
        decisionStatus: 'ACCEPTED',
        decidedByUserId: params.staff.id,
        decidedAt: now,
        submittedAt: now,
        version: 1,
      },
    });

    this.testFailureHook?.('AFTER_ORDER_ACCEPTED');

    const createdItems: Array<{ id: string }> = [];
    for (const line of computed.lines) {
      const orderItem = await tx.orderItem.create({
        data: {
          restaurantId: params.staff.restaurantId,
          orderId: createdOrder.id,
          menuItemId: line.menuItemId,
          stationId: line.stationId,
          nameSnapshot: line.menuItemName,
          variantId: line.variantId,
          variantNameSnapshot: line.variantName,
          quantity: line.quantity,
          quotedUnitPriceMinor: line.unitPriceMinor,
          acceptedUnitPriceMinor: line.unitPriceMinor,
          acceptedLineAmountMinor: line.lineAmountMinor,
          pricingVersionSnapshot: line.pricingVersion,
          instructions: line.instructions,
          modifiers: {
            create: line.modifiers.map((m) => ({
              modifierOptionId: m.modifierOptionId,
              nameSnapshot: m.name,
              priceDeltaMinor: m.priceDeltaMinor,
            })),
          },
        },
      });
      createdItems.push({ id: orderItem.id });
    }

    await this.persistAcceptedLinesAndBillInTx(tx, {
      restaurantId: params.staff.restaurantId,
      sessionId: session.id,
      billId: session.bill.id,
      billAdjustmentMinor: session.bill.adjustmentMinor,
      orderId: createdOrder.id,
      orderVersion: 1,
      orderDisplayNumber: displayNumber,
      source: 'POS',
      staffId: params.staff.id,
      orderItems: createdItems,
      computed,
      taxPolicy,
      requestId: params.requestId,
      now,
    });

    return {
      orderId: createdOrder.id,
      sessionId: session.id,
      displayNumber,
    };
  }

  private async persistAcceptedLinesAndBillInTx(
    tx: Prisma.TransactionClient,
    params: {
      restaurantId: string;
      sessionId: string;
      billId: string;
      billAdjustmentMinor: bigint;
      orderId: string;
      orderVersion: number;
      orderDisplayNumber: string;
      source: 'QR' | 'POS';
      staffId: string;
      orderItems: Array<{ id: string }>;
      computed: ComputedQuotation;
      taxPolicy: TaxPolicySnapshot;
      requestId?: string;
      now: Date;
    },
  ): Promise<void> {
    for (let i = 0; i < params.orderItems.length; i++) {
      const orderItem = params.orderItems[i]!;
      const line = params.computed.lines[i]!;

      if (params.source === 'QR') {
        await tx.orderItem.update({
          where: { id: orderItem.id },
          data: {
            stationId: line.stationId,
            nameSnapshot: line.menuItemName,
            variantNameSnapshot: line.variantName,
            acceptedUnitPriceMinor: line.unitPriceMinor,
            acceptedLineAmountMinor: line.lineAmountMinor,
            pricingVersionSnapshot: line.pricingVersion,
          },
        });
      }

      await tx.kitchenTask.create({
        data: {
          restaurantId: params.restaurantId,
          orderItemId: orderItem.id,
          stationId: line.stationId,
          status: 'QUEUED',
          targetSecondsSnapshot: line.prepTargetSeconds,
          queuedAt: params.now,
        },
      });

      this.testFailureHook?.('AFTER_KITCHEN_TASK');

      const desc = buildBillItemDescription(
        line.menuItemName,
        line.variantName,
        line.modifiers.map((m) => m.name),
      );

      await tx.billItem.create({
        data: {
          restaurantId: params.restaurantId,
          billId: params.billId,
          orderItemId: orderItem.id,
          descriptionSnapshot: desc,
          quantity: line.quantity,
          unitPriceMinor: line.unitPriceMinor,
          lineAmountMinor: line.lineAmountMinor,
        },
      });
    }

    // Recalculate consolidated draft Bill from all accepted BillItems minus explicit BillAdjustments (no double-credit)
    const billItems = await tx.billItem.findMany({
      where: { billId: params.billId, restaurantId: params.restaurantId },
      select: { lineAmountMinor: true },
    });
    const adjustments = await tx.billAdjustment.findMany({
      where: { billId: params.billId, restaurantId: params.restaurantId },
      select: { amountMinor: true },
    });

    let subtotalMinor = 0n;
    for (const bi of billItems) {
      subtotalMinor += bi.lineAmountMinor;
    }
    let totalAdjustmentMinor = 0n;
    for (const adj of adjustments) {
      totalAdjustmentMinor += adj.amountMinor;
    }

    const adjustedSubtotal = subtotalMinor - totalAdjustmentMinor;
    if (adjustedSubtotal < 0n) {
      throw new UnprocessableEntityException({
        error: { code: 'INVALID_BILL_TOTAL', message: 'Adjusted bill subtotal cannot be negative.' },
      });
    }

    const tax = calculateConsolidatedTax(
      adjustedSubtotal,
      params.taxPolicy.cgstBps,
      params.taxPolicy.sgstBps,
    );

    await tx.bill.update({
      where: { id: params.billId },
      data: {
        subtotalMinor,
        cgstMinor: tax.cgstMinor,
        sgstMinor: tax.sgstMinor,
        totalMinor: tax.totalMinor,
        version: { increment: 1 },
      },
    });

    this.testFailureHook?.('AFTER_BILL_UPDATE');

    await tx.auditLog.create({
      data: {
        restaurantId: params.restaurantId,
        actorType: 'STAFF',
        actorId: params.staffId,
        action: params.source === 'POS' ? 'staff.pos_order.created' : 'staff.order.accepted',
        targetType: 'order',
        targetId: params.orderId,
        requestId: params.requestId ?? null,
        details: {
          sessionId: params.sessionId,
          displayNumber: params.orderDisplayNumber,
          source: params.source,
          lineCount: params.orderItems.length,
          acceptedSubtotalMinor: params.computed.subtotalMinor.toString(),
          billTotalMinor: tax.totalMinor.toString(),
        },
      },
    });

    const createdTasks = await tx.kitchenTask.findMany({
      where: { orderItemId: { in: params.orderItems.map((i) => i.id) } },
      select: { stationId: true },
    });

    await this.outbox.enqueueInTx(tx, {
      restaurantId: params.restaurantId,
      eventType: 'order.accepted',
      aggregateType: 'order',
      aggregateId: params.orderId,
      aggregateVersion: params.orderVersion,
      payload: {
        sessionId: params.sessionId,
        source: params.source,
        lineCount: params.orderItems.length,
        stationIds: [...new Set(createdTasks.map((t) => t.stationId))],
      },
      actorType: 'STAFF',
      actorId: params.staffId,
    });
  }
}
