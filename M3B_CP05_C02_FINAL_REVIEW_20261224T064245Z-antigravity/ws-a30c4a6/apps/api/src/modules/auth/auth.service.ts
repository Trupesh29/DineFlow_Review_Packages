import { createHash, randomBytes } from 'node:crypto';
import { HttpException, HttpStatus, Inject, Injectable, Optional, UnauthorizedException } from '@nestjs/common';
import argon2 from 'argon2';
import type { StaffIdentityDto, StaffRoleKey } from '@dineflow/contracts';
import { PrismaService } from '../../database/prisma.service.js';
import { RealtimeRevocationService } from '../../realtime/realtime-revocation.service.js';
import { resolveHomeRoute } from './auth.constants.js';
import type { AuthenticatedStaffContext } from './decorators/decorators.js';
import { LoginRateLimiter } from './security/login-rate-limiter.js';

export interface LoginResult {
  identity: StaffIdentityDto;
  rawToken: string;
  rawCsrfToken: string;
  expiresAt: Date;
  maxAgeSeconds: number;
}

@Injectable()
export class AuthService {
  private readonly accountRateLimiter: LoginRateLimiter;
  private readonly ipRateLimiter: LoginRateLimiter;
  private readonly sessionTtlSeconds: number;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(RealtimeRevocationService) private readonly realtimeRevocation?: RealtimeRevocationService,
  ) {
    const maxAttempts = Number(process.env.LOGIN_RATE_LIMIT_MAX ?? 10);
    const ipMaxAttempts = Number(process.env.LOGIN_IP_RATE_LIMIT_MAX ?? 30);
    const windowSec = Number(process.env.LOGIN_RATE_LIMIT_WINDOW_SECONDS ?? 60);
    this.sessionTtlSeconds = Number(process.env.STAFF_SESSION_TTL_SECONDS ?? 28800);
    this.accountRateLimiter = new LoginRateLimiter(maxAttempts, windowSec * 1000);
    this.ipRateLimiter = new LoginRateLimiter(ipMaxAttempts, windowSec * 1000);
  }

  resetRateLimiter(): void {
    this.accountRateLimiter.reset();
    this.ipRateLimiter.reset();
  }

  async hashPassword(plain: string): Promise<string> {
    return argon2.hash(plain, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });
  }

  async verifyPassword(hash: string, plain: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, plain);
    } catch {
      return false;
    }
  }

  hashToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  async login(
    rawLogin: string,
    password: string,
    ipAddress: string,
    requestId?: string,
  ): Promise<LoginResult> {
    const normalizedLogin = rawLogin.trim().toLowerCase();
    const ipRate = this.ipRateLimiter.checkAndRecord(ipAddress);
    const accountRate = this.accountRateLimiter.checkAndRecord(`${ipAddress}:${normalizedLogin}`);
    if (!ipRate.allowed || !accountRate.allowed) {
      const retryAfterSeconds = Math.max(ipRate.retryAfterSeconds, accountRate.retryAfterSeconds);
      throw new HttpException(
        {
          error: {
            code: 'RATE_LIMITED',
            message: 'Too many sign-in attempts. Please wait and try again.',
            details: { retryAfterSeconds },
          },
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const user = await this.prisma.user.findFirst({
      where: { login: normalizedLogin },
      include: {
        restaurant: true,
        userRoles: {
          include: {
            role: {
              include: {
                rolePermissions: { include: { permission: true } },
              },
            },
          },
        },
        stationAssignments: {
          include: { station: true },
        },
      },
    });

    if (!user || !user.active || !user.restaurant.active) {
      await this.recordAudit({
        restaurantId: user?.restaurantId ?? null,
        actorType: 'SYSTEM',
        actorId: null,
        action: 'staff.login.failed',
        targetType: 'user',
        targetId: user?.id ?? null,
        requestId,
        details: { reason: 'invalid_credentials_or_inactive' },
      });
      throw new UnauthorizedException({
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' },
      });
    }

    const passwordValid = await this.verifyPassword(user.passwordHash, password);
    if (!passwordValid) {
      await this.recordAudit({
        restaurantId: user.restaurantId,
        actorType: 'SYSTEM',
        actorId: null,
        action: 'staff.login.failed',
        targetType: 'user',
        targetId: user.id,
        requestId,
        details: { reason: 'invalid_password' },
      });
      throw new UnauthorizedException({
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' },
      });
    }

    const rawToken = randomBytes(32).toString('base64url');
    const rawCsrfToken = randomBytes(24).toString('base64url');
    const tokenHash = this.hashToken(rawToken);
    const csrfTokenHash = this.hashToken(rawCsrfToken);
    const expiresAt = new Date(Date.now() + this.sessionTtlSeconds * 1000);

    const session = await this.prisma.staffSession.create({
      data: {
        userId: user.id,
        restaurantId: user.restaurantId,
        tokenHash,
        csrfTokenHash,
        expiresAt,
      },
    });

    await this.recordAudit({
      restaurantId: user.restaurantId,
      actorType: 'STAFF',
      actorId: user.id,
      action: 'staff.login.succeeded',
      targetType: 'staff_session',
      targetId: session.id,
      requestId,
      details: {},
    });

    const identity = this.toIdentityDto(user);
    return {
      identity,
      rawToken,
      rawCsrfToken,
      expiresAt,
      maxAgeSeconds: this.sessionTtlSeconds,
    };
  }

  async validateSessionToken(rawToken: string): Promise<AuthenticatedStaffContext | null> {
    if (!rawToken || rawToken.length < 16) return null;
    const tokenHash = this.hashToken(rawToken);
    const now = new Date();

    const session = await this.prisma.staffSession.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            restaurant: true,
            userRoles: {
              include: {
                role: {
                  include: {
                    rolePermissions: { include: { permission: true } },
                  },
                },
              },
            },
            stationAssignments: {
              include: { station: true },
            },
          },
        },
      },
    });

    if (!session) return null;
    if (session.revokedAt !== null || session.expiresAt <= now) return null;
    if (!session.user.active || !session.user.restaurant.active) return null;

    // Best-effort lastSeenAt update without blocking validation if concurrent.
    await this.prisma.staffSession.update({
      where: { id: session.id },
      data: { lastSeenAt: now },
    });

    return {
      sessionId: session.id,
      csrfTokenHash: session.csrfTokenHash,
      expiresAt: session.expiresAt,
      identity: this.toIdentityDto(session.user),
    };
  }

  async logout(sessionId: string, userId: string, restaurantId: string, requestId?: string): Promise<void> {
    await this.prisma.staffSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    this.realtimeRevocation?.revokeStaffSession(sessionId);

    await this.recordAudit({
      restaurantId,
      actorType: 'STAFF',
      actorId: userId,
      action: 'staff.logout',
      targetType: 'staff_session',
      targetId: sessionId,
      requestId,
      details: {},
    });
  }

  async revokeUserSessions(userId: string, reason: string, requestId?: string): Promise<number> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    const res = await this.prisma.staffSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    this.realtimeRevocation?.revokeUserStaffSessions(userId);
    if (user) {
      await this.recordAudit({
        restaurantId: user.restaurantId,
        actorType: 'SYSTEM',
        actorId: null,
        action: 'staff.sessions.revoked',
        targetType: 'user',
        targetId: userId,
        requestId,
        details: { reason, count: res.count },
      });
    }
    return res.count;
  }

  private toIdentityDto(user: {
    id: string;
    name: string;
    login: string;
    restaurantId: string;
    restaurant: { name: string; tagline?: string | null };
    userRoles: Array<{
      role: {
        key: string;
        rolePermissions: Array<{ permission: { key: string } }>;
      };
    }>;
    stationAssignments: Array<{
      station: { id: string; name: string; active: boolean };
    }>;
  }): StaffIdentityDto {
    const roles = user.userRoles.map((ur) => ur.role.key as StaffRoleKey);
    const permSet = new Set<string>();
    for (const ur of user.userRoles) {
      for (const rp of ur.role.rolePermissions) {
        permSet.add(rp.permission.key);
      }
    }
    const assignedStations = user.stationAssignments
      .filter((sa) => sa.station.active)
      .map((sa) => ({ id: sa.station.id, name: sa.station.name }));

    return {
      id: user.id,
      name: user.name,
      login: user.login,
      restaurantId: user.restaurantId,
      restaurantName: user.restaurant.name,
      restaurantTagline: user.restaurant.tagline ?? null,
      roles,
      permissions: Array.from(permSet).sort(),
      assignedStations,
      homeRoute: resolveHomeRoute(roles),
    };
  }

  private async recordAudit(input: {
    restaurantId: string | null;
    actorType: 'STAFF' | 'SYSTEM';
    actorId: string | null;
    action: string;
    targetType: string;
    targetId: string | null;
    requestId?: string;
    details: Record<string, string | number | boolean>;
  }): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        restaurantId: input.restaurantId,
        actorType: input.actorType,
        actorId: input.actorId,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId,
        requestId: input.requestId ?? null,
        details: input.details,
      },
    });
  }
}
