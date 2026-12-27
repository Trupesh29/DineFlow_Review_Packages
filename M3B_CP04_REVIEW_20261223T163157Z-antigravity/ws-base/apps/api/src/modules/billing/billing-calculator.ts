import { ConflictException, UnprocessableEntityException } from '@nestjs/common';
import { billRevisionSnapshotSchema } from '@dineflow/contracts';
import type { Prisma } from '../../generated/prisma/client.js';
import { calculateConsolidatedTax } from '../menu/menu-quotation.service.js';

const MAX_SAFE_MINOR = 999_999_999_999_999n;

export function parseMinorAmount(raw: string, fieldName = 'amountMinor'): bigint {
  if (!/^(0|[1-9]\d{0,15})$/.test(raw)) {
    throw new UnprocessableEntityException({
      error: {
        code: 'INVALID_MONETARY_AMOUNT',
        message: `${fieldName} must be a valid non-negative integer string in paise.`,
      },
    });
  }
  const value = BigInt(raw);
  if (value < 0n || value > MAX_SAFE_MINOR) {
    throw new UnprocessableEntityException({
      error: {
        code: 'INVALID_MONETARY_AMOUNT',
        message: `${fieldName} exceeds supported monetary bounds.`,
      },
    });
  }
  return value;
}

export function computeBillFinancials(params: {
  lineAmountsMinor: bigint[];
  adjustmentMinor: bigint;
  cgstBps: number;
  sgstBps: number;
}): {
  subtotalMinor: bigint;
  adjustmentMinor: bigint;
  adjustedSubtotalMinor: bigint;
  cgstMinor: bigint;
  sgstMinor: bigint;
  totalMinor: bigint;
} {
  let subtotalMinor = 0n;
  for (const line of params.lineAmountsMinor) {
    if (line < 0n || line > MAX_SAFE_MINOR) {
      throw new UnprocessableEntityException({
        error: { code: 'INVALID_MONETARY_AMOUNT', message: 'Bill line amount is out of bounds.' },
      });
    }
    subtotalMinor += line;
  }

  if (params.adjustmentMinor < 0n || params.adjustmentMinor > MAX_SAFE_MINOR) {
    throw new UnprocessableEntityException({
      error: { code: 'INVALID_MONETARY_AMOUNT', message: 'Adjustment amount cannot be negative.' },
    });
  }

  const adjustedSubtotalMinor = subtotalMinor - params.adjustmentMinor;
  if (adjustedSubtotalMinor < 0n) {
    throw new UnprocessableEntityException({
      error: { code: 'INVALID_BILL_TOTAL', message: 'Adjusted bill subtotal cannot be negative.' },
    });
  }

  const tax = calculateConsolidatedTax(adjustedSubtotalMinor, params.cgstBps, params.sgstBps);
  return {
    subtotalMinor,
    adjustmentMinor: params.adjustmentMinor,
    adjustedSubtotalMinor,
    cgstMinor: tax.cgstMinor,
    sgstMinor: tax.sgstMinor,
    totalMinor: tax.totalMinor,
  };
}

export function computeCashSettlement(params: {
  payableMinor: bigint;
  cashTenderMinor: bigint;
}): {
  amountMinor: bigint;
  cashTenderMinor: bigint;
  changeMinor: bigint;
} {
  if (params.payableMinor <= 0n || params.payableMinor > MAX_SAFE_MINOR) {
    throw new UnprocessableEntityException({
      error: { code: 'INVALID_MONETARY_AMOUNT', message: 'Settlement amount must be positive.' },
    });
  }
  if (params.cashTenderMinor < params.payableMinor) {
    throw new UnprocessableEntityException({
      error: {
        code: 'INSUFFICIENT_CASH_TENDER',
        message: 'Cash tendered must be greater than or equal to the finalized payable amount.',
      },
    });
  }
  if (params.cashTenderMinor > MAX_SAFE_MINOR) {
    throw new UnprocessableEntityException({
      error: { code: 'INVALID_MONETARY_AMOUNT', message: 'Cash tender exceeds supported monetary bounds.' },
    });
  }
  return {
    amountMinor: params.payableMinor,
    cashTenderMinor: params.cashTenderMinor,
    changeMinor: params.cashTenderMinor - params.payableMinor,
  };
}

export async function createImmutableBillRevisionInTx(params: {
  tx: Prisma.TransactionClient;
  bill: {
    id: string;
    restaurantId: string;
    sessionId: string;
    currency: string;
    adjustmentMinor: bigint;
    restaurant: { name: string; tagline: string | null };
    session: {
      guestCount: number;
      taxPolicyLabel: string;
      cgstBpsSnapshot: number;
      sgstBpsSnapshot: number;
      table: { tableNumber: string; area: { name: string } };
    };
    items: Array<{
      id: string;
      orderItemId: string;
      descriptionSnapshot: string;
      quantity: number;
      unitPriceMinor: bigint;
      lineAmountMinor: bigint;
    }>;
    revisions: Array<{ revisionNumber: number }>;
  };
  staff: { id: string; name: string };
  now: Date;
  targetStatus: 'FINALIZED' | 'UNPAID_EXCEPTION';
  requestId?: string | null;
  outbox: {
    enqueueInTx: (
      tx: Prisma.TransactionClient,
      params: {
        restaurantId: string;
        eventType: string;
        aggregateType: string;
        aggregateId: string;
        aggregateVersion: number;
        payload: Record<string, unknown>;
        actorType: 'STAFF' | 'GUEST' | 'SYSTEM';
        actorId?: string | null;
      },
    ) => Promise<unknown>;
  };
  afterRevisionInsert?: () => void;
}) {
  const { tx, bill, staff, now, targetStatus, requestId, outbox, afterRevisionInsert } = params;

  const computed = computeBillFinancials({
    lineAmountsMinor: bill.items.map((i) => i.lineAmountMinor),
    adjustmentMinor: bill.adjustmentMinor,
    cgstBps: bill.session.cgstBpsSnapshot,
    sgstBps: bill.session.sgstBpsSnapshot,
  });

  if (bill.items.length === 0 || computed.totalMinor <= 0n) {
    throw new ConflictException({
      error: {
        code: 'EMPTY_OR_ZERO_TOTAL_BILL',
        message: 'Cannot finalize an empty or zero-total bill.',
      },
    });
  }

  const nextRevisionNumber = (bill.revisions[0]?.revisionNumber ?? 0) + 1;
  const snapshot = billRevisionSnapshotSchema.parse({
    restaurantId: bill.restaurantId,
    restaurantName: bill.restaurant.name,
    restaurantTagline: bill.restaurant.tagline,
    currency: bill.currency,
    sessionId: bill.sessionId,
    tableNumber: bill.session.table.tableNumber,
    areaName: bill.session.table.area.name,
    guestCount: bill.session.guestCount,
    revisionNumber: nextRevisionNumber,
    taxPolicyLabel: bill.session.taxPolicyLabel,
    cgstBps: bill.session.cgstBpsSnapshot,
    sgstBps: bill.session.sgstBpsSnapshot,
    subtotalMinor: computed.subtotalMinor.toString(),
    adjustmentMinor: computed.adjustmentMinor.toString(),
    cgstMinor: computed.cgstMinor.toString(),
    sgstMinor: computed.sgstMinor.toString(),
    totalMinor: computed.totalMinor.toString(),
    items: bill.items.map((bi) => ({
      billItemId: bi.id,
      orderItemId: bi.orderItemId,
      descriptionSnapshot: bi.descriptionSnapshot,
      quantity: bi.quantity,
      unitPriceMinor: bi.unitPriceMinor.toString(),
      lineAmountMinor: bi.lineAmountMinor.toString(),
    })),
    finalizedByUserId: staff.id,
    finalizedByUserName: staff.name,
    finalizedAt: now.toISOString(),
  });

  const revision = await tx.billRevision.create({
    data: {
      restaurantId: bill.restaurantId,
      billId: bill.id,
      revisionNumber: nextRevisionNumber,
      status: 'CURRENT',
      subtotalMinor: computed.subtotalMinor,
      adjustmentMinor: computed.adjustmentMinor,
      cgstMinor: computed.cgstMinor,
      sgstMinor: computed.sgstMinor,
      totalMinor: computed.totalMinor,
      snapshotJson: snapshot as unknown as Prisma.InputJsonValue,
      finalizedByUserId: staff.id,
      finalizedAt: now,
    },
  });

  afterRevisionInsert?.();

  const updatedBill = await tx.bill.update({
    where: { id: bill.id },
    data: {
      status: targetStatus,
      currentRevisionId: revision.id,
      subtotalMinor: computed.subtotalMinor,
      adjustmentMinor: computed.adjustmentMinor,
      cgstMinor: computed.cgstMinor,
      sgstMinor: computed.sgstMinor,
      totalMinor: computed.totalMinor,
      version: { increment: 1 },
    },
  });

  await tx.auditLog.create({
    data: {
      restaurantId: bill.restaurantId,
      actorType: 'STAFF',
      actorId: staff.id,
      action: 'bill.finalized',
      targetType: 'bill',
      targetId: bill.id,
      requestId: requestId ?? null,
      details: {
        sessionId: bill.sessionId,
        billRevisionId: revision.id,
        revisionNumber: revision.revisionNumber,
        totalMinor: computed.totalMinor.toString(),
        version: updatedBill.version,
        targetStatus,
      },
    },
  });

  await outbox.enqueueInTx(tx, {
    restaurantId: bill.restaurantId,
    eventType: 'bill.finalized',
    aggregateType: 'Bill',
    aggregateId: bill.id,
    aggregateVersion: updatedBill.version,
    payload: {
      billId: bill.id,
      sessionId: bill.sessionId,
      billRevisionId: revision.id,
      revisionNumber: revision.revisionNumber,
      version: updatedBill.version,
    },
    actorType: 'STAFF',
    actorId: staff.id,
  });

  return { revision, updatedBill, computed };
}
