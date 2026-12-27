import { z } from 'zod';
import type { MenuCategoryDto, MenuItemDto } from '../menu/index.js';
import type { DiningAreaDto, TableOperationalStatusDto } from '../restaurant/index.js';

export const diningSessionStatusSchema = z.enum(['OPEN', 'CLOSING', 'CLOSED']);
export type DiningSessionStatusDto = z.infer<typeof diningSessionStatusSchema>;

export const guestCredentialStatusSchema = z.enum(['PROVISIONAL', 'APPROVED', 'REVOKED', 'EXPIRED']);
export type GuestCredentialStatusDto = z.infer<typeof guestCredentialStatusSchema>;

export const openDiningSessionSchema = z
  .object({
    tableId: z.string().uuid(),
    guestCount: z.number().int().min(1).max(40),
    primaryWaiterId: z.string().uuid(),
  })
  .strict();
export type OpenDiningSessionInput = z.infer<typeof openDiningSessionSchema>;

export const staffGuestVerificationSchema = z
  .object({
    credentialId: z.string().uuid(),
    correlationRef: z.string().trim().min(4).max(16),
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type StaffGuestVerificationInput = z.infer<typeof staffGuestVerificationSchema>;

export const staffRevokeGuestSchema = z
  .object({
    credentialId: z.string().uuid(),
    reason: z.string().trim().min(2).max(200),
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type StaffRevokeGuestInput = z.infer<typeof staffRevokeGuestSchema>;

export const guestBootstrapSchema = z
  .object({
    qrId: z.string().trim().min(1).max(120),
    observedSessionId: z.string().uuid().nullable().optional(),
  })
  .strict();
export type GuestBootstrapInput = z.infer<typeof guestBootstrapSchema>;

/** Sent only when the guest presses Start Ordering: the first browser to do so becomes the visit's one ordering device. */
export const guestClaimSchema = z
  .object({
    qrId: z.string().trim().min(1).max(120),
    observedSessionId: z.string().uuid(),
  })
  .strict();
export type GuestClaimInput = z.infer<typeof guestClaimSchema>;

export interface GuestClaimResponseDto {
  status: 'APPROVED';
  expiresAt: string;
  sessionStatus: DiningSessionStatusDto;
  observedSessionId: string;
  csrfToken: string;
}

export const guestReplacementRequestSchema = z
  .object({
    qrId: z.string().trim().min(1).max(120),
    observedSessionId: z.string().uuid(),
  })
  .strict();
export type GuestReplacementRequestInput = z.infer<typeof guestReplacementRequestSchema>;

export const guestRecoverSchema = z
  .object({
    observedSessionId: z.string().uuid(),
  })
  .strict();
export type GuestRecoverInput = z.infer<typeof guestRecoverSchema>;

export interface FloorActiveSessionSummaryDto {
  id: string;
  guestCount: number;
  status: DiningSessionStatusDto;
  openedAt: string;
  primaryWaiterId: string;
  primaryWaiterName: string;
  guestAccessStatus: 'NONE' | GuestCredentialStatusDto;
  pendingPromotionReady: boolean;
  version: number;
}

export interface FloorTableDto {
  id: string;
  areaId: string;
  areaName: string;
  tableNumber: string;
  capacity: number;
  operationalStatus: TableOperationalStatusDto;
  active: boolean;
  gridX: number | null;
  gridY: number | null;
  version: number;
  activeSession: FloorActiveSessionSummaryDto | null;
}

export interface FloorWaiterOptionDto {
  id: string;
  name: string;
}

export interface StaffFloorResponseDto {
  restaurantName: string;
  areas: DiningAreaDto[];
  tables: FloorTableDto[];
  waiters: FloorWaiterOptionDto[];
  counts: {
    available: number;
    occupied: number;
    cleaning: number;
    disabled: number;
  };
}

export interface DiningSessionDetailDto {
  id: string;
  restaurantId: string;
  tableId: string;
  tableNumber: string;
  areaName: string;
  guestCount: number;
  status: DiningSessionStatusDto;
  cgstBpsSnapshot: number;
  sgstBpsSnapshot: number;
  taxPolicyLabel: string;
  openedAt: string;
  primaryWaiterId: string;
  primaryWaiterName: string;
  billId: string;
  billStatus: string;
  guestCredentials: Array<{
    id: string;
    status: GuestCredentialStatusDto;
    correlationRef: string;
    isReplacement: boolean;
    promotionPending: boolean;
    expiresAt: string;
    approvedAt: string | null;
    revokedAt: string | null;
    version: number;
  }>;
  version: number;
}

export interface PublicTableResolutionDto {
  restaurantName: string;
  restaurantTagline: string | null;
  tableNumber: string;
  areaName: string;
  tableStatus: TableOperationalStatusDto;
  hasActiveSession: boolean;
  sessionStatus: DiningSessionStatusDto | null;
  canBrowseMenu: boolean;
  /** Another device holds this visit, or held it and was not released by staff after expiring. */
  requiresReplacement: boolean;
  observedSessionId: string | null;
  taxPolicy: {
    demoCgstBps: number;
    demoSgstBps: number;
    taxPolicyLabel: string;
  };
}

export interface PublicMenuResponseDto {
  restaurantName: string;
  restaurantTagline: string | null;
  tableNumber: string;
  categories: MenuCategoryDto[];
  items: MenuItemDto[];
}

export interface GuestSessionStatusDto {
  status: GuestCredentialStatusDto;
  correlationRef: string;
  isReplacement: boolean;
  promotionReady: boolean;
  expiresAt: string;
  sessionStatus: DiningSessionStatusDto;
  observedSessionId: string;
  csrfToken: string;
}
