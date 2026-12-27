import { z } from 'zod';
import type { MenuCategoryDto, MenuItemDto } from '../menu/index.js';
import type { GuestCredentialStatusDto } from '../sessions/index.js';

export const orderSourceSchema = z.enum(['QR', 'POS']);
export type OrderSourceDto = z.infer<typeof orderSourceSchema>;

export const orderDecisionStatusSchema = z.enum([
  'PENDING',
  'ACCEPTED',
  'REJECTED',
  'WITHDRAWN',
  'EXPIRED',
]);
export type OrderDecisionStatusDto = z.infer<typeof orderDecisionStatusSchema>;

export const kitchenTaskStatusSchema = z.enum(['QUEUED', 'PREPARING', 'READY', 'CANCELLED']);
export type KitchenTaskStatusDto = z.infer<typeof kitchenTaskStatusSchema>;

export const orderLineInputSchema = z
  .object({
    menuItemId: z.string().uuid(),
    variantId: z.string().uuid().nullable().optional(),
    modifierOptionIds: z.array(z.string().uuid()).max(30).default([]),
    quantity: z.number().int().min(1).max(20),
    instructions: z.string().trim().max(240).nullable().optional(),
    expectedPricingVersion: z.number().int().min(1).optional(),
  })
  .strict();
export type OrderLineInput = z.infer<typeof orderLineInputSchema>;

export const guestQuoteRequestSchema = z
  .object({
    qrId: z.string().trim().min(1).max(120),
    observedSessionId: z.string().uuid().nullable().optional(),
    items: z.array(orderLineInputSchema).min(1).max(50),
  })
  .strict();
export type GuestQuoteRequestInput = z.infer<typeof guestQuoteRequestSchema>;

export const staffPosQuoteRequestSchema = z
  .object({
    items: z.array(orderLineInputSchema).min(1).max(50),
  })
  .strict();
export type StaffPosQuoteRequestInput = z.infer<typeof staffPosQuoteRequestSchema>;

export const guestInitialOrderSchema = z
  .object({
    qrId: z.string().trim().min(1).max(120),
    observedSessionId: z.string().uuid(),
    items: z.array(orderLineInputSchema).min(1).max(50),
  })
  .strict();
export type GuestInitialOrderInput = z.infer<typeof guestInitialOrderSchema>;

export const guestOrderCreateSchema = z
  .object({
    qrId: z.string().trim().min(1).max(120),
    observedSessionId: z.string().uuid(),
    items: z.array(orderLineInputSchema).min(1).max(50),
  })
  .strict();
export type GuestOrderCreateInput = z.infer<typeof guestOrderCreateSchema>;

/** Settles a submission whose answer was lost. The key travels in the Idempotency-Key header. */
export const guestOrderReconcileSchema = z
  .object({
    observedSessionId: z.string().uuid(),
  })
  .strict();
export type GuestOrderReconcileInput = z.infer<typeof guestOrderReconcileSchema>;

export const guestOrderWithdrawSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type GuestOrderWithdrawInput = z.infer<typeof guestOrderWithdrawSchema>;

export const staffOrderAcceptSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
    verifyGuestCredentialId: z.string().uuid().optional(),
    correlationRef: z.string().trim().min(4).max(16).optional(),
  })
  .strict();
export type StaffOrderAcceptInput = z.infer<typeof staffOrderAcceptSchema>;

export const staffOrderRejectSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
    reason: z.string().trim().min(2, 'Rejection reason is required').max(200),
  })
  .strict();
export type StaffOrderRejectInput = z.infer<typeof staffOrderRejectSchema>;

export const staffPosOrderCreateSchema = z
  .object({
    items: z.array(orderLineInputSchema).min(1).max(50),
  })
  .strict();
export type StaffPosOrderCreateInput = z.infer<typeof staffPosOrderCreateSchema>;

export interface QuotationModifierDto {
  modifierOptionId: string;
  name: string;
  priceDeltaMinor: string;
}

export interface QuotationLineDto {
  menuItemId: string;
  menuItemName: string;
  stationId: string;
  stationName: string;
  variantId: string | null;
  variantName: string | null;
  quantity: number;
  unitPriceMinor: string;
  lineAmountMinor: string;
  pricingVersion: number;
  modifiers: QuotationModifierDto[];
  instructions: string | null;
}

export interface OrderQuotationDto {
  items: QuotationLineDto[];
  subtotalMinor: string;
  demoCgstBps: number;
  demoSgstBps: number;
  cgstMinor: string;
  sgstMinor: string;
  estimatedTotalMinor: string;
  taxPolicyLabel: string;
  currency: 'INR';
}

export interface OrderItemModifierDto {
  id: string;
  modifierOptionId: string;
  nameSnapshot: string;
  priceDeltaMinor: string;
}

export interface OrderItemDto {
  id: string;
  menuItemId: string;
  stationId: string;
  stationName: string;
  nameSnapshot: string;
  variantId: string | null;
  variantNameSnapshot: string | null;
  quantity: number;
  quotedUnitPriceMinor: string;
  acceptedUnitPriceMinor: string | null;
  acceptedLineAmountMinor: string | null;
  pricingVersionSnapshot: number;
  instructions: string | null;
  modifiers: OrderItemModifierDto[];
  kitchenTaskStatus: KitchenTaskStatusDto | null;
  kitchenTaskServedAt?: string | null;
  kitchenTaskVersion?: number | null;
}

export interface OrderDto {
  id: string;
  restaurantId: string;
  sessionId: string;
  tableId: string;
  tableNumber: string;
  areaName: string;
  displayNumber: string;
  source: OrderSourceDto;
  decisionStatus: OrderDecisionStatusDto;
  submittedByGuestId: string | null;
  submittedByStaffId: string | null;
  submittedByName: string | null;
  correlationRef: string | null;
  guestCredentialStatus: GuestCredentialStatusDto | null;
  guestIsReplacement: boolean;
  decidedByUserId: string | null;
  decidedAt: string | null;
  decisionReason: string | null;
  submittedAt: string;
  expiresAt: string | null;
  version: number;
  quotedSubtotalMinor: string;
  acceptedSubtotalMinor: string | null;
  items: OrderItemDto[];
}

/** NOT_COMMITTED also voids the key: the original request can no longer create an order. */
export type OrderReconciliationDto =
  | { outcome: 'COMMITTED'; order: OrderDto }
  | { outcome: 'NOT_COMMITTED' };

export interface GuestInitialOrderResponseDto {
  order: OrderDto;
  credentialId: string;
  correlationRef: string;
  expiresAt: string;
  observedSessionId: string;
  csrfToken: string;
}

export interface GuestOrdersResponseDto {
  orders: OrderDto[];
}

export interface StaffOrdersResponseDto {
  orders: OrderDto[];
  pendingCount: number;
}

export interface StaffMenuResponseDto {
  restaurantName: string;
  categories: MenuCategoryDto[];
  items: MenuItemDto[];
  taxPolicy: {
    demoCgstBps: number;
    demoSgstBps: number;
    taxPolicyLabel: string;
  };
}
