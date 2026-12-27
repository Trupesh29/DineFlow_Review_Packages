import { z } from 'zod';

export const tableOperationalStatusSchema = z.enum(['AVAILABLE', 'OCCUPIED', 'CLEANING', 'DISABLED']);
export type TableOperationalStatusDto = z.infer<typeof tableOperationalStatusSchema>;

export const updateRestaurantTaxSchema = z
  .object({
    demoCgstBps: z.number().int().min(0).max(5000),
    demoSgstBps: z.number().int().min(0).max(5000),
  })
  .strict();
export type UpdateRestaurantTaxInput = z.infer<typeof updateRestaurantTaxSchema>;

export interface RestaurantConfigDto {
  id: string;
  name: string;
  tagline: string | null;
  slug: string;
  currency: string;
  timezone: string;
  demoCgstBps: number;
  demoSgstBps: number;
  taxPolicyLabel: string;
  active: boolean;
}

export const createDiningAreaSchema = z
  .object({
    name: z.string().trim().min(1, 'Area name is required').max(80),
    sortOrder: z.number().int().min(0).max(1000).default(0),
  })
  .strict();
export type CreateDiningAreaInput = z.infer<typeof createDiningAreaSchema>;

export const updateDiningAreaSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    sortOrder: z.number().int().min(0).max(1000).optional(),
    active: z.boolean().optional(),
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type UpdateDiningAreaInput = z.infer<typeof updateDiningAreaSchema>;

export interface DiningAreaDto {
  id: string;
  restaurantId: string;
  name: string;
  sortOrder: number;
  active: boolean;
  version: number;
}

export const createTableSchema = z
  .object({
    areaId: z.string().uuid(),
    tableNumber: z.string().trim().min(1, 'Table number is required').max(20),
    capacity: z.number().int().min(1).max(40),
    gridX: z.number().int().min(0).max(50).nullable().optional(),
    gridY: z.number().int().min(0).max(50).nullable().optional(),
  })
  .strict();
export type CreateTableInput = z.infer<typeof createTableSchema>;

export const updateTableSchema = z
  .object({
    areaId: z.string().uuid().optional(),
    tableNumber: z.string().trim().min(1).max(20).optional(),
    capacity: z.number().int().min(1).max(40).optional(),
    active: z.boolean().optional(),
    gridX: z.number().int().min(0).max(50).nullable().optional(),
    gridY: z.number().int().min(0).max(50).nullable().optional(),
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type UpdateTableInput = z.infer<typeof updateTableSchema>;

export const expectedVersionSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type ExpectedVersionInput = z.infer<typeof expectedVersionSchema>;

/** The reason is kept in the audit record. */
export const rotateTableQrSchema = expectedVersionSchema
  .extend({ reason: z.string().trim().min(3, 'Give a short reason').max(200).optional() })
  .strict();
export type RotateTableQrInput = z.infer<typeof rotateTableQrSchema>;

/** Where the guest site is reached. Codes for a test address must be marked as such. */
export interface GuestAddressDto {
  baseUrl: string;
  testOnly: boolean;
}

export interface RestaurantTableDto {
  id: string;
  restaurantId: string;
  areaId: string;
  areaName: string;
  tableNumber: string;
  capacity: number;
  qrIdentifier: string;
  qrPath: string;
  /** The full address for the printed code, or null while no guest address is configured. */
  qrUrl: string | null;
  operationalStatus: TableOperationalStatusDto;
  active: boolean;
  gridX: number | null;
  gridY: number | null;
  version: number;
}

export const createKitchenStationSchema = z
  .object({
    name: z.string().trim().min(1, 'Station name is required').max(80),
  })
  .strict();
export type CreateKitchenStationInput = z.infer<typeof createKitchenStationSchema>;

export const updateKitchenStationSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    active: z.boolean().optional(),
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type UpdateKitchenStationInput = z.infer<typeof updateKitchenStationSchema>;

export interface AdminKitchenStationDto {
  id: string;
  restaurantId: string;
  name: string;
  active: boolean;
  version: number;
}

export const updateStaffStationsSchema = z
  .object({
    stationIds: z.array(z.string().uuid()).max(20),
  })
  .strict();
export type UpdateStaffStationsInput = z.infer<typeof updateStaffStationsSchema>;

export interface AdminStaffMemberDto {
  id: string;
  name: string;
  login: string;
  active: boolean;
  roles: string[];
  assignedStations: Array<{ id: string; name: string }>;
}

export interface AdminAuditEntryDto {
  id: string;
  action: string;
  targetType: string;
  targetId: string | null;
  actorType: string;
  actorId: string | null;
  details: Record<string, unknown>;
  occurredAt: string;
}
