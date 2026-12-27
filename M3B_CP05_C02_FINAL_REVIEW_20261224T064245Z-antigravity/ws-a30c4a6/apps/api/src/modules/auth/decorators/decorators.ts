import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { StaffIdentityDto } from '@dineflow/contracts';

export const IS_PUBLIC_KEY = 'df_is_public';
export const AUTHENTICATED_ONLY_KEY = 'df_authenticated_only';
export const REQUIRED_PERMISSIONS_KEY = 'df_required_permissions';
export const GUEST_AUTH_KEY = 'df_guest_auth';

export type GuestAuthMode = 'ANY_VALID' | 'PROVISIONAL' | 'APPROVED';

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const AuthenticatedOnly = () => SetMetadata(AUTHENTICATED_ONLY_KEY, true);

export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);

export const GuestAuth = (mode: GuestAuthMode = 'ANY_VALID') =>
  SetMetadata(GUEST_AUTH_KEY, mode);

export interface AuthenticatedGuestContext {
  credentialId: string;
  restaurantId: string;
  sessionId: string;
  sessionStatus: 'OPEN' | 'CLOSING' | 'CLOSED';
  status: 'PROVISIONAL' | 'APPROVED';
  correlationRef: string;
  isReplacement: boolean;
  promotionReady: boolean;
  csrfTokenHash: string;
  expiresAt: Date;
}

export const CurrentGuest = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthenticatedGuestContext => {
  const req = ctx.switchToHttp().getRequest<{ guestAuth?: AuthenticatedGuestContext }>();
  if (!req.guestAuth) {
    throw new Error('CurrentGuest accessed without authenticated guest context');
  }
  return req.guestAuth;
});

export interface AuthenticatedStaffContext {
  sessionId: string;
  csrfTokenHash: string;
  expiresAt: Date;
  identity: StaffIdentityDto;
}

export const CurrentStaff = createParamDecorator((_data: unknown, ctx: ExecutionContext): StaffIdentityDto => {
  const req = ctx.switchToHttp().getRequest<{ staffAuth?: AuthenticatedStaffContext }>();
  if (!req.staffAuth) {
    throw new Error('CurrentStaff accessed without authenticated staff context');
  }
  return req.staffAuth.identity;
});
