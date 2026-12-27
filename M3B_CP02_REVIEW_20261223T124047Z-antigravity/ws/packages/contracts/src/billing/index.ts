import { z } from 'zod';

import type { ExceptionRecordDto, SessionClosureOutcomeDto } from '../exceptions/index.js';

export const billAdjustmentTypeSchema = z.enum(['PRE_PREP_CANCEL', 'POST_PREP_WAIVER', 'SERVED_WAIVER']);
export type BillAdjustmentTypeDto = z.infer<typeof billAdjustmentTypeSchema>;

export const createBillAdjustmentSchema = z
  .object({
    billItemId: z.string().uuid(),
    adjustmentType: z.literal('SERVED_WAIVER'),
    reason: z.string().trim().min(2).max(300),
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type CreateBillAdjustmentInput = z.infer<typeof createBillAdjustmentSchema>;

export const reopenBillSchema = z
  .object({
    reason: z.string().trim().min(2).max(300),
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type ReopenBillInput = z.infer<typeof reopenBillSchema>;

export const resolveUncertaintySchema = z
  .object({
    paymentId: z.string().uuid(),
    resolution: z.enum(['CONFIRMED', 'FAILED']),
    externalReference: z.string().trim().min(1).max(120).optional(),
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type ResolveUncertaintyInput = z.infer<typeof resolveUncertaintySchema>;

export const reverseSettlementSchema = z
  .object({
    paymentId: z.string().uuid(),
    reason: z.string().trim().min(2).max(300),
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type ReverseSettlementInput = z.infer<typeof reverseSettlementSchema>;

export const correctPaymentMethodSchema = z
  .object({
    paymentId: z.string().uuid(),
    correctedMethod: z.enum(['CASH', 'UPI_EXTERNAL', 'CARD_EXTERNAL']),
    reason: z.string().trim().min(2).max(300),
    cashTenderMinor: z.string().regex(/^[1-9]\d{0,15}$/).optional(),
    externalReference: z.string().trim().min(1).max(120).optional(),
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type CorrectPaymentMethodInput = z.infer<typeof correctPaymentMethodSchema>;

export interface BillAdjustmentDto {
  id: string;
  billId: string;
  billItemId: string;
  adjustmentType: BillAdjustmentTypeDto;
  amountMinor: string;
  reason: string;
  adjustedByUserId: string;
  adjustedByUserName: string | null;
  createdAt: string;
}

export interface PaymentMethodCorrectionDto {
  id: string;
  paymentId: string;
  previousMethod: PaymentMethodDto;
  correctedMethod: PaymentMethodDto;
  reason: string;
  correctedByUserId: string;
  correctedByUserName: string | null;
  correctedAt: string;
}

export const minorAmountSchema = z
  .string()
  .regex(/^(0|[1-9]\d{0,15})$/, 'Must be a valid non-negative integer minor amount');

export const positiveMinorAmountSchema = z
  .string()
  .regex(/^[1-9]\d{0,15}$/, 'Must be a positive integer minor amount');

export const billStatusSchema = z.enum([
  'DRAFT',
  'FINALIZED',
  'SETTLED',
  'PAYMENT_UNCERTAIN',
  'PAYMENT_REVERSED',
  'NO_CHARGE',
  'UNPAID_EXCEPTION',
]);
export type BillStatusDto = z.infer<typeof billStatusSchema>;

export const billRevisionStatusSchema = z.enum(['CURRENT', 'SUPERSEDED']);
export type BillRevisionStatusDto = z.infer<typeof billRevisionStatusSchema>;

export const paymentStatusSchema = z.enum(['EFFECTIVE', 'UNCERTAIN', 'FAILED', 'REVERSED']);
export type PaymentStatusDto = z.infer<typeof paymentStatusSchema>;

export const paymentMethodSchema = z.enum(['CASH', 'UPI_EXTERNAL', 'CARD_EXTERNAL']);
export type PaymentMethodDto = z.infer<typeof paymentMethodSchema>;

export const settlementOutcomeSchema = z.enum(['CONFIRMED', 'UNCERTAIN', 'FAILED']);
export type SettlementOutcomeDto = z.infer<typeof settlementOutcomeSchema>;

export const receiptStatusSchema = z.enum(['EFFECTIVE', 'REVERSED']);
export type ReceiptStatusDto = z.infer<typeof receiptStatusSchema>;

export const beginCheckoutSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type BeginCheckoutInput = z.infer<typeof beginCheckoutSchema>;

export const finalizeBillSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type FinalizeBillInput = z.infer<typeof finalizeBillSchema>;

export const settleBillSchema = z
  .object({
    billRevisionId: z.string().uuid(),
    method: paymentMethodSchema,
    amountMinor: positiveMinorAmountSchema,
    cashTenderMinor: positiveMinorAmountSchema.optional(),
    externalReference: z.string().trim().min(1).max(120).optional(),
    outcome: settlementOutcomeSchema.default('CONFIRMED'),
  })
  .strict();
export type SettleBillInput = z.infer<typeof settleBillSchema>;

export const checkoutBlockerSchema = z.object({
  code: z.string(),
  message: z.string(),
  count: z.number().int().min(1).optional(),
  resourceIds: z.array(z.string()).optional(),
});
export type CheckoutBlockerDto = z.infer<typeof checkoutBlockerSchema>;

export const billItemDtoSchema = z.object({
  id: z.string().uuid(),
  orderItemId: z.string().uuid(),
  orderId: z.string().uuid(),
  orderDisplayNumber: z.string(),
  orderSource: z.enum(['QR', 'POS']),
  descriptionSnapshot: z.string(),
  quantity: z.number().int().min(1),
  unitPriceMinor: minorAmountSchema,
  lineAmountMinor: minorAmountSchema,
  kitchenTaskStatus: z.enum(['QUEUED', 'PREPARING', 'READY', 'CANCELLED']).nullable(),
  kitchenTaskServedAt: z.string().nullable(),
  kitchenTaskVersion: z.number().int().min(1).nullable().optional(),
  stationName: z.string(),
  voidedAt: z.string().nullable().optional(),
  voidReason: z.string().nullable().optional(),
});
export type BillItemDto = z.infer<typeof billItemDtoSchema>;

export const billRevisionSnapshotSchema = z.object({
  restaurantId: z.string().uuid(),
  restaurantName: z.string(),
  restaurantTagline: z.string().nullable(),
  currency: z.string(),
  sessionId: z.string().uuid(),
  tableNumber: z.string(),
  areaName: z.string(),
  guestCount: z.number().int().min(1),
  revisionNumber: z.number().int().min(1),
  taxPolicyLabel: z.string(),
  cgstBps: z.number().int().min(0),
  sgstBps: z.number().int().min(0),
  subtotalMinor: minorAmountSchema,
  adjustmentMinor: minorAmountSchema,
  cgstMinor: minorAmountSchema,
  sgstMinor: minorAmountSchema,
  totalMinor: minorAmountSchema,
  items: z.array(
    z.object({
      billItemId: z.string().uuid(),
      orderItemId: z.string().uuid(),
      descriptionSnapshot: z.string(),
      quantity: z.number().int().min(1),
      unitPriceMinor: minorAmountSchema,
      lineAmountMinor: minorAmountSchema,
    }),
  ),
  finalizedByUserId: z.string().uuid(),
  finalizedByUserName: z.string(),
  finalizedAt: z.string(),
});
export type BillRevisionSnapshotDto = z.infer<typeof billRevisionSnapshotSchema>;

export const billRevisionDtoSchema = z.object({
  id: z.string().uuid(),
  billId: z.string().uuid(),
  revisionNumber: z.number().int().min(1),
  status: billRevisionStatusSchema,
  subtotalMinor: minorAmountSchema,
  adjustmentMinor: minorAmountSchema,
  cgstMinor: minorAmountSchema,
  sgstMinor: minorAmountSchema,
  totalMinor: minorAmountSchema,
  finalizedByUserId: z.string().uuid(),
  finalizedAt: z.string(),
  snapshot: billRevisionSnapshotSchema,
});
export type BillRevisionDto = z.infer<typeof billRevisionDtoSchema>;

export const paymentDtoSchema = z.object({
  id: z.string().uuid(),
  billId: z.string().uuid(),
  billRevisionId: z.string().uuid(),
  status: paymentStatusSchema,
  method: paymentMethodSchema,
  amountMinor: positiveMinorAmountSchema,
  cashTenderMinor: positiveMinorAmountSchema.nullable(),
  changeMinor: minorAmountSchema.nullable(),
  externalReference: z.string().nullable(),
  recordedByUserId: z.string().uuid(),
  recordedByUserName: z.string().nullable(),
  recordedAt: z.string(),
  reversedAt: z.string().nullable().optional(),
  reversalReason: z.string().nullable().optional(),
  resolvedAt: z.string().nullable().optional(),
  effectiveMethod: paymentMethodSchema.optional(),
});
export type PaymentDto = z.infer<typeof paymentDtoSchema>;

export const receiptSnapshotSchema = z.object({
  restaurantId: z.string().uuid(),
  restaurantName: z.string(),
  restaurantTagline: z.string().nullable(),
  receiptNumber: z.string(),
  currency: z.string(),
  sessionId: z.string().uuid(),
  billId: z.string().uuid(),
  billRevisionId: z.string().uuid(),
  revisionNumber: z.number().int().min(1),
  tableNumber: z.string(),
  areaName: z.string(),
  taxPolicyLabel: z.string(),
  cgstBps: z.number().int().min(0),
  sgstBps: z.number().int().min(0),
  subtotalMinor: minorAmountSchema,
  adjustmentMinor: minorAmountSchema,
  cgstMinor: minorAmountSchema,
  sgstMinor: minorAmountSchema,
  totalPaidMinor: positiveMinorAmountSchema,
  paymentMethod: paymentMethodSchema,
  cashTenderMinor: positiveMinorAmountSchema.nullable(),
  changeMinor: minorAmountSchema.nullable(),
  cashierUserId: z.string().uuid(),
  cashierName: z.string(),
  settledAt: z.string(),
  nonFiscalNotice: z.string(),
  items: z.array(
    z.object({
      billItemId: z.string().uuid(),
      descriptionSnapshot: z.string(),
      quantity: z.number().int().min(1),
      unitPriceMinor: minorAmountSchema,
      lineAmountMinor: minorAmountSchema,
    }),
  ),
});
export type ReceiptSnapshotDto = z.infer<typeof receiptSnapshotSchema>;

export const receiptDtoSchema = z.object({
  id: z.string().uuid(),
  billId: z.string().uuid(),
  paymentId: z.string().uuid(),
  receiptNumber: z.string(),
  status: receiptStatusSchema,
  issuedAt: z.string(),
  snapshot: receiptSnapshotSchema,
});
export type ReceiptDto = z.infer<typeof receiptDtoSchema>;

export interface BillingBillSummaryDto {
  id: string;
  sessionId: string;
  sessionStatus: 'OPEN' | 'CLOSING' | 'CLOSED';
  sessionVersion: number;
  tableId: string;
  tableNumber: string;
  areaName: string;
  guestCount: number;
  status: BillStatusDto;
  currentRevisionId: string | null;
  subtotalMinor: string;
  adjustmentMinor: string;
  cgstMinor: string;
  sgstMinor: string;
  totalMinor: string;
  currency: string;
  version: number;
  acceptedOrderCount: number;
  acceptedItemCount: number;
  billRequestId: string | null;
  billRequestStatus: 'OPEN' | 'ACKNOWLEDGED' | 'COMPLETED' | 'DISMISSED' | null;
  billRequestVersion: number | null;
  checkoutStartedAt: string | null;
  blockerCount: number;
  blockers: CheckoutBlockerDto[];
  receiptId: string | null;
  receiptNumber: string | null;
  settledAt: string | null;
  paymentMethod: PaymentMethodDto | null;
  updatedAt: string;
  closureOutcome?: SessionClosureOutcomeDto | null;
  uncertainPaymentId?: string | null;
  effectivePaymentId?: string | null;
}

export interface BillingBillsResponseDto {
  bills: BillingBillSummaryDto[];
  summary: {
    outstandingCount: number;
    outstandingAmountMinor: string;
    collectedAmountMinor: string;
    settledCount: number;
  };
}

export interface BillingBillDetailDto extends BillingBillSummaryDto {
  cgstBps: number;
  sgstBps: number;
  taxPolicyLabel: string;
  canBeginCheckout: boolean;
  canFinalize: boolean;
  canSettle: boolean;
  canReopenCheckout?: boolean;
  canReopenFinalized?: boolean;
  canAdjust?: boolean;
  canReverseSettlement?: boolean;
  canResolveUncertainty?: boolean;
  canSettleHistorical?: boolean;
  items: BillItemDto[];
  revisions: BillRevisionDto[];
  adjustments?: BillAdjustmentDto[];
  payments: PaymentDto[];
  methodCorrections?: PaymentMethodCorrectionDto[];
  exceptions?: ExceptionRecordDto[];
  receipt: ReceiptDto | null;
}

export interface SettleBillResponseDto {
  bill: BillingBillDetailDto;
  payment: PaymentDto;
  receipt: ReceiptDto | null;
}

export interface GuestBillResponseDto {
  billId: string;
  sessionId: string;
  sessionStatus: 'OPEN' | 'CLOSING' | 'CLOSED';
  tableNumber: string;
  areaName: string;
  restaurantName: string;
  restaurantTagline: string | null;
  status: BillStatusDto;
  currency: string;
  taxPolicyLabel: string;
  cgstBps: number;
  sgstBps: number;
  subtotalMinor: string;
  adjustmentMinor: string;
  cgstMinor: string;
  sgstMinor: string;
  totalMinor: string;
  currentRevisionId: string | null;
  revisionNumber: number | null;
  finalizedAt: string | null;
  paymentMethod: PaymentMethodDto | null;
  settledAt: string | null;
  receiptAvailable: boolean;
  nonFiscalNotice: string;
  items: Array<{
    id: string;
    descriptionSnapshot: string;
    quantity: number;
    unitPriceMinor: string;
    lineAmountMinor: string;
    kitchenTaskStatus: 'QUEUED' | 'PREPARING' | 'READY' | 'CANCELLED' | null;
    kitchenTaskServedAt: string | null;
    voidedAt?: string | null;
    voidReason?: string | null;
  }>;
}

export interface GuestReceiptResponseDto {
  receipt: ReceiptDto;
}
