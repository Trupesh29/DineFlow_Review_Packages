import { z } from 'zod';

export const cancelOrderItemSchema = z
  .object({
    reason: z.string().trim().min(2).max(300),
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type CancelOrderItemInput = z.infer<typeof cancelOrderItemSchema>;

export const blockKitchenTaskSchema = z
  .object({
    reason: z.string().trim().min(2).max(300),
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type BlockKitchenTaskInput = z.infer<typeof blockKitchenTaskSchema>;

export const unblockKitchenTaskSchema = z
  .object({
    notes: z.string().trim().max(300).optional(),
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type UnblockKitchenTaskInput = z.infer<typeof unblockKitchenTaskSchema>;

export const sessionClosureOutcomeSchema = z.enum(['SETTLED', 'NO_CHARGE', 'UNPAID_EXCEPTION']);
export type SessionClosureOutcomeDto = z.infer<typeof sessionClosureOutcomeSchema>;

export const closeSessionSchema = z
  .object({
    departureConfirmed: z.literal(true),
    outcome: sessionClosureOutcomeSchema.optional(),
    reason: z.string().trim().max(300).optional(),
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type CloseSessionInput = z.infer<typeof closeSessionSchema>;

export const markTableCleanSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type MarkTableCleanInput = z.infer<typeof markTableCleanSchema>;

export const exceptionStatusSchema = z.enum(['OPEN', 'RESOLVED']);
export type ExceptionStatusDto = z.infer<typeof exceptionStatusSchema>;

export const exceptionTypeSchema = z.enum([
  'BLOCKED_PREPARATION',
  'POST_PREP_CANCELLATION',
  'SERVED_WAIVER',
  'PAYMENT_UNCERTAINTY',
  'SETTLEMENT_REVERSAL',
  'PAYMENT_METHOD_CORRECTION',
  'UNPAID_DEPARTURE',
]);
export type ExceptionTypeDto = z.infer<typeof exceptionTypeSchema>;

export interface ExceptionRecordDto {
  id: string;
  sessionId: string | null;
  resourceType: string;
  resourceId: string;
  exceptionType: ExceptionTypeDto;
  status: ExceptionStatusDto;
  reason: string;
  reportedByUserId: string;
  reportedByUserName: string | null;
  reportedAt: string;
  resolvedByUserId: string | null;
  resolvedByUserName: string | null;
  resolvedAt: string | null;
  outcome: string | null;
}

export interface CancelOrderItemResponseDto {
  orderItemId: string;
  orderId: string;
  sessionId: string;
  billId: string;
  kitchenTaskStatus: 'CANCELLED';
  kitchenTaskVersion: number;
  adjustmentId: string;
  adjustmentType: 'PRE_PREP_CANCEL' | 'POST_PREP_WAIVER';
  adjustmentAmountMinor: string;
  billTotalMinor: string;
  billVersion: number;
}

export interface CloseSessionResponseDto {
  sessionId: string;
  tableId: string;
  tableNumber: string;
  sessionStatus: 'CLOSED';
  sessionVersion: number;
  closureOutcome: SessionClosureOutcomeDto;
  tableOperationalStatus: 'CLEANING';
  tableVersion: number;
  revokedGuestCount: number;
  billStatus: string;
}

export interface MarkTableCleanResponseDto {
  tableId: string;
  tableNumber: string;
  operationalStatus: 'AVAILABLE';
  version: number;
}
