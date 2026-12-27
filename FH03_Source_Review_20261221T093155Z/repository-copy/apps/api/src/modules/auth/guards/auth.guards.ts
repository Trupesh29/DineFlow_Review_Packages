import { timingSafeEqual } from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../../database/prisma.service.js';
import { AuthService } from '../auth.service.js';
import { GUEST_SESSION_COOKIE, parseCookieHeader, STAFF_SESSION_COOKIE } from '../auth.constants.js';
import {
  AUTHENTICATED_ONLY_KEY,
  GUEST_AUTH_KEY,
  IS_PUBLIC_KEY,
  REQUIRED_PERMISSIONS_KEY,
  type AuthenticatedGuestContext,
  type AuthenticatedStaffContext,
  type GuestAuthMode,
} from '../decorators/decorators.js';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export type RouteAuthPolicy =
  | { valid: true; mode: 'public' | 'authenticated_only' }
  | { valid: true; mode: 'permissions'; permissions: string[] }
  | { valid: true; mode: 'guest'; guestMode: GuestAuthMode }
  | {
      valid: false;
      code: 'AUTHORIZATION_POLICY_MISSING' | 'AUTHORIZATION_POLICY_CONFLICT' | 'AUTHORIZATION_POLICY_INVALID';
      message: string;
    };

export function resolveRouteAuthorizationPolicy(
  reflector: Reflector,
  handler: object,
  controllerClass: object,
): RouteAuthPolicy {
  const targets = [handler, controllerClass] as Parameters<Reflector['getAllAndOverride']>[1];
  const isPublic = reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets) === true;
  const isAuthenticatedOnly = reflector.getAllAndOverride<boolean>(AUTHENTICATED_ONLY_KEY, targets) === true;
  const rawPerms = reflector.getAllAndOverride<string[] | undefined>(REQUIRED_PERMISSIONS_KEY, targets);
  const hasPermsDecorator = rawPerms !== undefined;
  const guestMode = reflector.getAllAndOverride<GuestAuthMode | undefined>(GUEST_AUTH_KEY, targets);
  const hasGuestDecorator = guestMode !== undefined;

  const activeCount =
    Number(isPublic) + Number(isAuthenticatedOnly) + Number(hasPermsDecorator) + Number(hasGuestDecorator);
  if (activeCount === 0) {
    return {
      valid: false,
      code: 'AUTHORIZATION_POLICY_MISSING',
      message: 'Endpoint authorization policy is not configured.',
    };
  }
  if (activeCount > 1) {
    return {
      valid: false,
      code: 'AUTHORIZATION_POLICY_CONFLICT',
      message: 'Endpoint has conflicting authorization decorators.',
    };
  }
  if (hasPermsDecorator) {
    const validPerms =
      Array.isArray(rawPerms) && rawPerms.length > 0 && rawPerms.every((p) => typeof p === 'string' && p.trim().length > 0);
    if (!validPerms) {
      return {
        valid: false,
        code: 'AUTHORIZATION_POLICY_INVALID',
        message: 'Endpoint permission declaration must be non-empty.',
      };
    }
    return { valid: true, mode: 'permissions', permissions: rawPerms };
  }
  if (hasGuestDecorator) {
    if (guestMode !== 'ANY_VALID' && guestMode !== 'PROVISIONAL' && guestMode !== 'APPROVED') {
      return {
        valid: false,
        code: 'AUTHORIZATION_POLICY_INVALID',
        message: 'Invalid guest authorization mode.',
      };
    }
    return { valid: true, mode: 'guest', guestMode };
  }
  return { valid: true, mode: isPublic ? 'public' : 'authenticated_only' };
}

export function isAllowedOrigin(originHeader: string | undefined, allowedCsv: string): boolean {
  if (!originHeader) return true; // Non-browser clients / same-origin without Origin header
  const allowed = allowedCsv
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  return allowed.includes(originHeader);
}

@Injectable()
export class StaffAuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(AuthService) private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<{
      method: string;
      headers: Record<string, string | string[] | undefined>;
      staffAuth?: AuthenticatedStaffContext;
    }>();

    const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    const allowedOrigins =
      process.env.CORS_ORIGINS ??
      'http://127.0.0.1:5175,http://127.0.0.1:5174,http://localhost:5175,http://localhost:5174,http://127.0.0.1:8080';

    if (MUTATING_METHODS.has(req.method.toUpperCase()) && !isAllowedOrigin(originHeader, allowedOrigins)) {
      throw new ForbiddenException({
        error: { code: 'UNTRUSTED_ORIGIN', message: 'Request origin is not allowed.' },
      });
    }

    const policy = resolveRouteAuthorizationPolicy(this.reflector, context.getHandler(), context.getClass());
    if (!policy.valid) {
      throw new ForbiddenException({
        error: { code: policy.code, message: policy.message },
      });
    }
    if (policy.mode === 'public' || policy.mode === 'guest') {
      return true;
    }

    const cookieHeader = typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined;
    const cookies = parseCookieHeader(cookieHeader);
    const rawToken = cookies[STAFF_SESSION_COOKIE];

    if (!rawToken) {
      throw new UnauthorizedException({
        error: { code: 'UNAUTHENTICATED', message: 'Authentication is required.' },
      });
    }

    const authCtx = await this.authService.validateSessionToken(rawToken);
    if (!authCtx) {
      throw new UnauthorizedException({
        error: { code: 'SESSION_EXPIRED', message: 'Session is invalid, expired, or revoked.' },
      });
    }

    if (MUTATING_METHODS.has(req.method.toUpperCase())) {
      const csrfHeader = typeof req.headers['x-csrf-token'] === 'string' ? req.headers['x-csrf-token'] : '';
      if (!csrfHeader) {
        throw new ForbiddenException({
          error: { code: 'CSRF_INVALID', message: 'Missing CSRF token.' },
        });
      }
      const presentedHash = Buffer.from(this.authService.hashToken(csrfHeader), 'utf8');
      const expectedHash = Buffer.from(authCtx.csrfTokenHash, 'utf8');
      if (presentedHash.length !== expectedHash.length || !timingSafeEqual(presentedHash, expectedHash)) {
        throw new ForbiddenException({
          error: { code: 'CSRF_INVALID', message: 'Invalid CSRF token.' },
        });
      }
    }

    req.staffAuth = authCtx;
    return true;
  }
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const policy = resolveRouteAuthorizationPolicy(this.reflector, context.getHandler(), context.getClass());
    if (!policy.valid) {
      throw new ForbiddenException({
        error: { code: policy.code, message: policy.message },
      });
    }
    if (policy.mode !== 'permissions') {
      return true;
    }

    const req = context.switchToHttp().getRequest<{ staffAuth?: AuthenticatedStaffContext }>();
    const perms = req.staffAuth?.identity.permissions ?? [];
    const hasAll = policy.permissions.every((p) => perms.includes(p));
    if (!hasAll) {
      throw new ForbiddenException({
        error: { code: 'FORBIDDEN', message: 'You do not have permission to access this resource.' },
      });
    }
    return true;
  }
}

@Injectable()
export class GuestAuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuthService) private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const policy = resolveRouteAuthorizationPolicy(this.reflector, context.getHandler(), context.getClass());
    if (!policy.valid) {
      throw new ForbiddenException({
        error: { code: policy.code, message: policy.message },
      });
    }
    if (policy.mode !== 'guest') {
      return true;
    }

    const req = context.switchToHttp().getRequest<{
      method: string;
      headers: Record<string, string | string[] | undefined>;
      guestAuth?: AuthenticatedGuestContext;
    }>();

    const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    const allowedOrigins =
      process.env.CORS_ORIGINS ??
      'http://127.0.0.1:5175,http://127.0.0.1:5174,http://localhost:5175,http://localhost:5174,http://127.0.0.1:8080';

    if (MUTATING_METHODS.has(req.method.toUpperCase()) && !isAllowedOrigin(originHeader, allowedOrigins)) {
      throw new ForbiddenException({
        error: { code: 'UNTRUSTED_ORIGIN', message: 'Request origin is not allowed.' },
      });
    }

    const cookieHeader = typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined;
    const cookies = parseCookieHeader(cookieHeader);
    const rawToken = cookies[GUEST_SESSION_COOKIE];
    if (!rawToken) {
      throw new UnauthorizedException({
        error: { code: 'UNAUTHENTICATED', message: 'Guest session credential is required.' },
      });
    }

    const tokenHash = this.authService.hashToken(rawToken);
    const cred = await this.prisma.guestCredential.findUnique({
      where: { tokenHash },
      include: { session: true },
    });

    if (!cred || cred.revokedAt || cred.status === 'REVOKED' || cred.status === 'EXPIRED') {
      throw new UnauthorizedException({
        error: { code: 'SESSION_EXPIRED', message: 'Guest credential is invalid, expired, or revoked.' },
      });
    }

    const now = new Date();
    if (cred.expiresAt <= now) {
      await this.prisma.guestCredential.updateMany({
        where: { id: cred.id, status: { in: ['PROVISIONAL', 'APPROVED'] } },
        data: { status: 'EXPIRED', version: { increment: 1 } },
      });
      throw new UnauthorizedException({
        error: { code: 'SESSION_EXPIRED', message: 'Guest credential has expired.' },
      });
    }

    if (cred.session.status === 'CLOSED') {
      throw new UnauthorizedException({
        error: { code: 'SESSION_EXPIRED', message: 'Dining session is closed.' },
      });
    }

    if (policy.guestMode === 'PROVISIONAL' && cred.status !== 'PROVISIONAL') {
      throw new ForbiddenException({
        error: { code: 'FORBIDDEN', message: 'Provisional guest credential is required for this action.' },
      });
    }
    if (policy.guestMode === 'APPROVED' && cred.status !== 'APPROVED') {
      throw new ForbiddenException({
        error: { code: 'GUEST_APPROVAL_REQUIRED', message: 'Staff verification is required for this action.' },
      });
    }

    if (MUTATING_METHODS.has(req.method.toUpperCase())) {
      const csrfHeader = typeof req.headers['x-csrf-token'] === 'string' ? req.headers['x-csrf-token'] : '';
      if (!csrfHeader) {
        throw new ForbiddenException({
          error: { code: 'CSRF_INVALID', message: 'Missing guest CSRF token.' },
        });
      }
      const presentedHash = Buffer.from(this.authService.hashToken(csrfHeader), 'utf8');
      const expectedHash = Buffer.from(cred.csrfTokenHash, 'utf8');
      if (presentedHash.length !== expectedHash.length || !timingSafeEqual(presentedHash, expectedHash)) {
        throw new ForbiddenException({
          error: { code: 'CSRF_INVALID', message: 'Invalid guest CSRF token.' },
        });
      }
    }

    const promotionReady =
      cred.status === 'PROVISIONAL' &&
      cred.promotionAuthorizedAt !== null &&
      cred.promotionConsumedAt === null &&
      cred.promotionExpiresAt !== null &&
      cred.promotionExpiresAt > now;

    req.guestAuth = {
      credentialId: cred.id,
      restaurantId: cred.restaurantId,
      sessionId: cred.sessionId,
      sessionStatus: cred.session.status,
      status: cred.status,
      correlationRef: cred.correlationRef,
      isReplacement: cred.isReplacement,
      promotionReady,
      csrfTokenHash: cred.csrfTokenHash,
      expiresAt: cred.expiresAt,
    };

    return true;
  }
}
