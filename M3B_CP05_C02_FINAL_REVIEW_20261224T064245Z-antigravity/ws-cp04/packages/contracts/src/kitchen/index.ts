import { z } from 'zod';
import type { KitchenTaskStatusDto } from '../orders/index.js';

export const serviceRequestTypeSchema = z.enum(['WATER', 'NAPKINS', 'ASSISTANCE', 'BILL']);
export type ServiceRequestTypeDto = z.infer<typeof serviceRequestTypeSchema>;

export const serviceRequestStatusSchema = z.enum(['OPEN', 'ACKNOWLEDGED', 'COMPLETED', 'DISMISSED']);
export type ServiceRequestStatusDto = z.infer<typeof serviceRequestStatusSchema>;

export const kitchenTaskActionSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type KitchenTaskActionInput = z.infer<typeof kitchenTaskActionSchema>;

export const serveReadyItemSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type ServeReadyItemInput = z.infer<typeof serveReadyItemSchema>;

export const createServiceRequestSchema = z
  .object({
    requestType: serviceRequestTypeSchema,
    notes: z.string().trim().max(240).nullable().optional(),
  })
  .strict();
export type CreateServiceRequestInput = z.infer<typeof createServiceRequestSchema>;

export const serviceRequestActionSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type ServiceRequestActionInput = z.infer<typeof serviceRequestActionSchema>;

export const dismissServiceRequestSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
    reason: z.string().trim().min(1).max(240),
  })
  .strict();
export type DismissServiceRequestInput = z.infer<typeof dismissServiceRequestSchema>;

export interface KitchenStationQueueSummaryDto {
  id: string;
  name: string;
  active: boolean;
  queuedCount: number;
  preparingCount: number;
  readyCount: number;
}

export interface KitchenTaskDto {
  id: string;
  restaurantId: string;
  sessionId: string;
  orderId: string;
  orderDisplayNumber: string;
  orderItemId: string;
  tableId: string;
  tableNumber: string;
  areaName: string;
  stationId: string;
  stationName: string;
  dishName: string;
  variantName: string | null;
  modifiers: string[];
  quantity: number;
  instructions: string | null;
  status: KitchenTaskStatusDto;
  isBlocked: boolean;
  targetSecondsSnapshot: number;
  queuedAt: string;
  startedAt: string | null;
  readyAt: string | null;
  servedAt: string | null;
  version: number;
}

export interface KitchenStationsResponseDto {
  stations: KitchenStationQueueSummaryDto[];
}

export interface KitchenTasksResponseDto {
  station: KitchenStationQueueSummaryDto;
  tasks: KitchenTaskDto[];
}

export interface ReadyItemDto {
  id: string;
  restaurantId: string;
  sessionId: string;
  orderId: string;
  orderDisplayNumber: string;
  orderItemId: string;
  tableId: string;
  tableNumber: string;
  areaName: string;
  stationId: string;
  stationName: string;
  dishName: string;
  variantName: string | null;
  modifiers: string[];
  quantity: number;
  instructions: string | null;
  readyAt: string;
  primaryWaiterName: string | null;
  version: number;
}

export interface ReadyItemsResponseDto {
  items: ReadyItemDto[];
}

export interface ServiceRequestDto {
  id: string;
  restaurantId: string;
  sessionId: string;
  tableId: string;
  tableNumber: string;
  areaName: string;
  requestType: ServiceRequestTypeDto;
  status: ServiceRequestStatusDto;
  notes: string | null;
  primaryWaiterName: string | null;
  createdAt: string;
  acknowledgedAt: string | null;
  completedAt: string | null;
  dismissedAt: string | null;
  dismissReason: string | null;
  version: number;
}

export interface ServiceRequestsResponseDto {
  requests: ServiceRequestDto[];
  sessionStatus?: string;
}

export interface RealtimeInvalidationEventDto {
  eventId: string;
  type: string;
  occurredAt: string;
  resourceType: string;
  resourceId: string;
  version: number;
  sessionId?: string | null;
  stationId?: string | null;
}
