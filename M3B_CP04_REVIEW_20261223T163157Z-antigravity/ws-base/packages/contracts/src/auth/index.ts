import { z } from 'zod';

export const staffRoleKeySchema = z.enum(['WAITER', 'KITCHEN', 'CASHIER', 'MANAGER', 'OWNER']);
export type StaffRoleKey = z.infer<typeof staffRoleKeySchema>;

export const staffLoginSchema = z.object({
  login: z.string().trim().min(1, 'Email address is required').max(255),
  password: z.string().min(1, 'Password is required').max(256),
});
export type StaffLoginInput = z.infer<typeof staffLoginSchema>;

export interface KitchenStationSummaryDto {
  id: string;
  name: string;
}

export interface StaffIdentityDto {
  id: string;
  name: string;
  login: string;
  restaurantId: string;
  restaurantName: string;
  restaurantTagline?: string | null;
  roles: StaffRoleKey[];
  permissions: string[];
  assignedStations: KitchenStationSummaryDto[];
  homeRoute: string;
}

export interface AuthSessionResponse {
  user: StaffIdentityDto;
  csrfToken: string;
  sessionExpiresAt: string;
}

export interface WorkspaceProbeResponse {
  workspace: 'waiter' | 'kitchen' | 'cashier' | 'owner';
  restaurantId: string;
  restaurantName: string;
  actorId: string;
  roles: StaffRoleKey[];
  station?: KitchenStationSummaryDto;
}
