import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type {
  CloseSessionInput,
  CloseSessionResponseDto,
  DiningSessionDetailDto,
  GuestBootstrapInput,
  GuestClaimInput,
  GuestRecoverInput,
  GuestReplacementRequestInput,
  MarkTableCleanInput,
  MarkTableCleanResponseDto,
  OpenDiningSessionInput,
  PublicMenuResponseDto,
  PublicTableResolutionDto,
  SessionClosureOutcomeDto,
  StaffFloorResponseDto,
  StaffGuestVerificationInput,
  StaffIdentityDto,
  StaffRevokeGuestInput,
} from '@dineflow/contracts';
import { findIdempotencyRecord } from '../../common/idempotency/find-idempotency-record.js';
import { guestClaimLimits } from '../../config/env.js';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import { PERMISSIONS } from '../auth/auth.constants.js';
import { createImmutableBillRevisionInTx } from '../billing/billing-calculator.js';
import type { AuthenticatedGuestContext } from '../auth/decorators/decorators.js';
import { LoginRateLimiter } from '../auth/security/login-rate-limiter.js';
import { OutboxDispatcherService } from '../outbox/outbox.dispatcher.js';
import { OutboxService } from '../outbox/outbox.service.js';
import { RealtimeRevocationService } from '../../realtime/realtime-revocation.service.js';

const PROVISIONAL_TTL_MS = 15 * 60 * 1000;
const PROMOTION_WINDOW_MS = 5 * 60 * 1000;
const APPROVED_TTL_MS = 8 * 60 * 60 * 1000;
const BOOTSTRAP_TTL_MS = 30 * 60 * 1000;
const RECOVERY_WINDOW_MS = 5 * 60 * 1000;
const MAX_PENDING_PROVISIONAL_PER_SESSION = 5;

function hashOpaque(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

function generateCorrelationRef(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(4);
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[bytes[i]! % chars.length];
  }
  return `DF-${code}`;
}

function isUniqueViolation(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

/**
 * The device a visit belongs to. Expiry ends its access but not its place: until staff release it, no other browser,
 * nor the same one, may take over.
 */
const HOLDER = { status: { in: ['APPROVED', 'EXPIRED'] }, approvedAt: { not: null }, revokedAt: null } satisfies Prisma.GuestCredentialWhereInput;

const alreadyClaimed = () =>
  new ConflictException({
    error: { code: 'TABLE_ALREADY_CLAIMED', message: 'Another device is already ordering for this table. Please ask your waiter.' },
  });

@Injectable()
export class SessionsService {
  private readonly guestIpLimiter: LoginRateLimiter;
  private readonly claimIpLimiter: LoginRateLimiter;
  private readonly claimTableLimiter: LoginRateLimiter;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
    @Optional() @Inject(OutboxDispatcherService) private readonly outboxDispatcher?: OutboxDispatcherService,
    @Optional() @Inject(RealtimeRevocationService) private readonly realtimeRevocation?: RealtimeRevocationService,
  ) {
    this.guestIpLimiter = new LoginRateLimiter(40, 60_000);
    const limits = guestClaimLimits();
    this.claimIpLimiter = new LoginRateLimiter(limits.GUEST_CLAIMS_PER_MINUTE_PER_IP, 60_000);
    this.claimTableLimiter = new LoginRateLimiter(limits.GUEST_CLAIMS_PER_MINUTE_PER_TABLE, 60_000);
  }

  resetRateLimiter(): void {
    this.guestIpLimiter.reset();
    this.claimIpLimiter.reset();
    this.claimTableLimiter.reset();
  }

  checkGuestIpRate(ip: string): void {
    this.checkRate(this.guestIpLimiter, ip);
  }

  private checkRate(limiter: LoginRateLimiter, key: string): void {
    const check = limiter.checkAndRecord(key);
    if (!check.allowed) {
      throw new HttpException(
        {
          error: {
            code: 'RATE_LIMITED',
            message: `Too many guest requests. Please wait ${check.retryAfterSeconds} seconds and try again.`,
            details: { retryAfterSeconds: check.retryAfterSeconds },
          },
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async validateBootstrapContext(
    observedSessionId: string,
    rawBootstrapToken: string | undefined,
    csrfHeader: string,
    ip: string,
  ): Promise<{ id: string; restaurantId: string; sessionId: string }> {
    this.checkGuestIpRate(ip);
    return this.authenticateBootstrap(observedSessionId, rawBootstrapToken, csrfHeader);
  }

  private async authenticateBootstrap(
    observedSessionId: string,
    rawBootstrapToken: string | undefined,
    csrfHeader: string,
  ): Promise<{ id: string; restaurantId: string; sessionId: string }> {
    if (!rawBootstrapToken) {
      throw new UnauthorizedException({
        error: { code: 'BOOTSTRAP_REQUIRED', message: 'Guest bootstrap session is required.' },
      });
    }
    const bootstrap = await this.prisma.guestBootstrap.findUnique({
      where: { tokenHash: hashOpaque(rawBootstrapToken) },
    });
    if (!bootstrap || bootstrap.revokedAt || bootstrap.expiresAt <= new Date()) {
      throw new UnauthorizedException({
        error: { code: 'BOOTSTRAP_EXPIRED', message: 'Guest bootstrap session is invalid or expired.' },
      });
    }
    if (bootstrap.sessionId !== observedSessionId) {
      throw new ConflictException({
        error: { code: 'STALE_VISIT_CONTEXT', message: 'Bootstrap session does not match observed visit.' },
      });
    }
    const presentedCsrf = Buffer.from(hashOpaque(csrfHeader), 'utf8');
    const expectedCsrf = Buffer.from(bootstrap.csrfTokenHash, 'utf8');
    if (!csrfHeader || presentedCsrf.length !== expectedCsrf.length || !timingSafeEqual(presentedCsrf, expectedCsrf)) {
      throw new ForbiddenException({ error: { code: 'CSRF_INVALID', message: 'Invalid CSRF token.' } });
    }
    return {
      id: bootstrap.id,
      restaurantId: bootstrap.restaurantId,
      sessionId: bootstrap.sessionId,
    };
  }

  /**
   * Start Ordering. The first browser to ask becomes the visit's one ordering device; staff still confirm every order.
   * The visit row lock puts claims, release, checkout and closing in one order, and one_approved_credential_per_session
   * backs it up. Repeating a claim from the same browser returns the same credential.
   */
  async claimGuestSession(
    input: GuestClaimInput,
    request: { rawBootstrapToken?: string; rawGuestToken?: string; csrfHeader: string; ip: string; requestId?: string },
  ): Promise<{ rawToken: string; rawCsrfToken: string; expiresAt: Date }> {
    this.checkRate(this.claimIpLimiter, request.ip);
    const bootstrap = await this.authenticateBootstrap(input.observedSessionId, request.rawBootstrapToken, request.csrfHeader);
    const table = await this.prisma.restaurantTable.findUnique({ where: { qrIdentifier: input.qrId }, include: { restaurant: true } });
    if (!table || !table.active || !table.restaurant.active || table.operationalStatus === 'DISABLED') {
      throw new NotFoundException({ error: { code: 'INVALID_QR', message: 'Invalid or disabled table QR.' } });
    }

    // Only a live credential in the cookie, or the bootstrap that created it, proves this is the same browser. One that
    // was released or has expired proves nothing.
    const presentedToken = request.rawGuestToken ? hashOpaque(request.rawGuestToken) : null;
    const own = { sessionId: bootstrap.sessionId, status: 'APPROVED' as const, revokedAt: null, expiresAt: { gt: new Date() }, OR: [{ bootstrapId: bootstrap.id }, ...(presentedToken ? [{ tokenHash: presentedToken }] : [])] };
    // Others may not use up the attempts the rightful browser needs to recover.
    if ((await this.prisma.guestCredential.count({ where: own })) === 0) this.checkRate(this.claimTableLimiter, table.id);

    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`
          SELECT id FROM dining_sessions
          WHERE id = ${bootstrap.sessionId} AND restaurant_id = ${bootstrap.restaurantId}
          FOR UPDATE
        `;
        // Everything below is read again now that nobody else can change it.
        const now = new Date();
        const session = await tx.diningSession.findUniqueOrThrow({ where: { id: bootstrap.sessionId } });
        if (session.tableId !== table.id) {
          throw new ConflictException({
            error: { code: 'STALE_VISIT_CONTEXT', message: 'This page belongs to another table visit. Please scan the code again.' },
          });
        }
        if (!(await tx.guestBootstrap.count({ where: { id: bootstrap.id, revokedAt: null, expiresAt: { gt: now } } }))) {
          throw new UnauthorizedException({
            error: { code: 'BOOTSTRAP_EXPIRED', message: 'Guest bootstrap session is invalid or expired.' },
          });
        }
        if (session.status !== 'OPEN') {
          throw new ConflictException({
            error: { code: 'SESSION_NOT_OPEN', message: 'This table is not open for ordering.' },
          });
        }

        const rawToken = randomBytes(32).toString('base64url');
        const rawCsrfToken = randomBytes(32).toString('base64url');
        const secrets = { tokenHash: hashOpaque(rawToken), csrfTokenHash: hashOpaque(rawCsrfToken) };
        const recoveryExpiresAt = new Date(now.getTime() + RECOVERY_WINDOW_MS);

        const holders = await tx.guestCredential.findMany({ where: { sessionId: session.id, ...HOLDER } });
        if (holders.length > 0) {
          const live = holders.find((c) => c.status === 'APPROVED' && c.expiresAt > now);
          const showsToken = live !== undefined && live.tokenHash === presentedToken;
          const repeats = live?.bootstrapId === bootstrap.id && live.recoveryExpiresAt !== null && live.recoveryExpiresAt > now;
          if (!live || !(showsToken || repeats)) throw alreadyClaimed();
          await tx.guestCredential.update({
            where: { id: live.id },
            data: {
              // A browser that shows the token only lost its CSRF value. Its other tabs are still using that token,
              // so it stays, and the credential moves to the bootstrap this browser has now.
              ...(showsToken ? { csrfTokenHash: secrets.csrfTokenHash, bootstrapId: bootstrap.id, recoveryExpiresAt } : secrets),
              version: { increment: 1 },
            },
          });
          await tx.auditLog.create({
            data: {
              restaurantId: session.restaurantId,
              actorType: 'GUEST',
              actorId: live.id,
              action: 'guest.credential.recovered',
              targetType: 'guest_credential',
              targetId: live.id,
              requestId: request.requestId ?? null,
              details: { sessionId: session.id, status: live.status },
            },
          });
          return { rawToken: showsToken ? request.rawGuestToken! : rawToken, rawCsrfToken, expiresAt: live.expiresAt };
        }

        const expiresAt = new Date(now.getTime() + APPROVED_TTL_MS);
        const credential = await tx.guestCredential.create({
          data: {
            restaurantId: session.restaurantId,
            sessionId: session.id,
            bootstrapId: bootstrap.id,
            status: 'APPROVED',
            ...secrets,
            correlationRef: generateCorrelationRef(),
            approvedAt: now,
            expiresAt,
            recoveryExpiresAt,
          },
        });
        await tx.auditLog.create({
          data: {
            restaurantId: session.restaurantId,
            actorType: 'GUEST',
            actorId: credential.id,
            action: 'guest.device.claimed',
            targetType: 'guest_credential',
            targetId: credential.id,
            requestId: request.requestId ?? null,
            details: { sessionId: session.id },
          },
        });
        await this.outbox.enqueueInTx(tx, {
          restaurantId: session.restaurantId,
          eventType: 'guest.approved',
          aggregateType: 'guestCredential',
          aggregateId: credential.id,
          aggregateVersion: credential.version,
          payload: { sessionId: session.id },
          actorType: 'GUEST',
          actorId: credential.id,
        });
        return { rawToken, rawCsrfToken, expiresAt };
      });
    } catch (err) {
      if (isUniqueViolation(err)) throw alreadyClaimed();
      throw err;
    } finally {
      this.outboxDispatcher?.triggerDispatch();
    }
  }

  async getStaffFloor(staff: StaffIdentityDto): Promise<StaffFloorResponseDto> {
    const [restaurant, areas, tables, activeSessions, waiterUsers] = await Promise.all([
      this.prisma.restaurant.findUniqueOrThrow({ where: { id: staff.restaurantId } }),
      this.prisma.diningArea.findMany({
        where: { restaurantId: staff.restaurantId, active: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.restaurantTable.findMany({
        where: { restaurantId: staff.restaurantId },
        include: { area: true },
        orderBy: [{ tableNumber: 'asc' }],
      }),
      this.prisma.diningSession.findMany({
        where: { restaurantId: staff.restaurantId, status: { in: ['OPEN', 'CLOSING'] } },
        include: {
          waiterAssignments: {
            where: { endedAt: null },
            include: { waiter: true },
          },
          guestCredentials: {
            where: { OR: [{ status: 'PROVISIONAL' }, HOLDER] },
            orderBy: { createdAt: 'desc' },
          },
        },
      }),
      this.prisma.user.findMany({
        where: {
          restaurantId: staff.restaurantId,
          active: true,
          userRoles: { some: { role: { key: 'WAITER' } } },
        },
        orderBy: { name: 'asc' },
      }),
    ]);

    const sessionByTableId = new Map(activeSessions.map((s) => [s.tableId, s]));
    const now = new Date();
    const counts = { available: 0, occupied: 0, cleaning: 0, disabled: 0 };

    const mappedTables = tables.map((t) => {
      if (!t.active || t.operationalStatus === 'DISABLED') counts.disabled++;
      else if (t.operationalStatus === 'AVAILABLE') counts.available++;
      else if (t.operationalStatus === 'OCCUPIED') counts.occupied++;
      else if (t.operationalStatus === 'CLEANING') counts.cleaning++;

      const s = sessionByTableId.get(t.id);
      const primary = s?.waiterAssignments[0];
      const approved = s?.guestCredentials.find((c) => c.status === 'APPROVED' && c.expiresAt > now);
      // Its time is over but it still blocks the table: staff have to see that to release it.
      const expiredHolder = !approved && s?.guestCredentials.some((c) => c.status !== 'PROVISIONAL');
      const pendingPromo = s?.guestCredentials.some(
        (c) =>
          c.status === 'PROVISIONAL' &&
          c.promotionAuthorizedAt !== null &&
          c.promotionConsumedAt === null &&
          c.promotionExpiresAt !== null &&
          c.promotionExpiresAt > now,
      );
      const anyProvisional = s?.guestCredentials.some((c) => c.status === 'PROVISIONAL' && c.expiresAt > now);

      return {
        id: t.id,
        areaId: t.areaId,
        areaName: t.area.name,
        tableNumber: t.tableNumber,
        capacity: t.capacity,
        operationalStatus: t.operationalStatus,
        active: t.active,
        gridX: t.gridX,
        gridY: t.gridY,
        version: t.version,
        activeSession: s
          ? {
              id: s.id,
              guestCount: s.guestCount,
              status: s.status,
              openedAt: s.openedAt.toISOString(),
              primaryWaiterId: primary?.waiterId ?? '',
              primaryWaiterName: primary?.waiter.name ?? 'Unassigned',
              guestAccessStatus: approved ? ('APPROVED' as const) : expiredHolder ? ('EXPIRED' as const) : anyProvisional ? ('PROVISIONAL' as const) : ('NONE' as const),
              pendingPromotionReady: Boolean(pendingPromo),
              version: s.version,
            }
          : null,
      };
    });

    return {
      restaurantName: restaurant.name,
      areas: areas.map((a) => ({
        id: a.id,
        restaurantId: a.restaurantId,
        name: a.name,
        sortOrder: a.sortOrder,
        active: a.active,
        version: a.version,
      })),
      tables: mappedTables,
      waiters: waiterUsers.map((w) => ({ id: w.id, name: w.name })),
      counts,
    };
  }

  async openSession(
    staff: StaffIdentityDto,
    input: OpenDiningSessionInput,
    idempotencyKey?: string,
    requestId?: string,
  ): Promise<{ status: number; body: DiningSessionDetailDto }> {
    const op = 'staff.sessions.open';
    const actorScope = `staff:${staff.restaurantId}`;
    const reqHash = hashOpaque(JSON.stringify(input));

    try {
      return await this.prisma.$transaction(async (tx) => {
        if (idempotencyKey) {
          const existingIdem = await findIdempotencyRecord(tx, actorScope, op, idempotencyKey);
          if (existingIdem) {
            if (existingIdem.requestHash !== reqHash) {
              throw new ConflictException({
                error: { code: 'IDEMPOTENCY_CONFLICT', message: 'Idempotency key reused with different payload.' },
              });
            }
            return {
              status: existingIdem.responseStatus,
              body: existingIdem.responseBody as unknown as DiningSessionDetailDto,
            };
          }
        }

        // Lock physical table row first
        const lockedTables = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM restaurant_tables
          WHERE id = ${input.tableId} AND restaurant_id = ${staff.restaurantId}
          FOR UPDATE
        `;
        if (lockedTables.length === 0) {
          throw new NotFoundException({ error: { code: 'TABLE_NOT_FOUND', message: 'Table not found in your restaurant.' } });
        }

        const table = await tx.restaurantTable.findUniqueOrThrow({
          where: { id: input.tableId },
          include: { area: true, restaurant: true },
        });
        if (!table.active || table.operationalStatus === 'DISABLED') {
          throw new ConflictException({
            error: { code: 'TABLE_DISABLED', message: 'Disabled tables cannot be activated.' },
          });
        }
        if (table.operationalStatus !== 'AVAILABLE') {
          throw new ConflictException({
            error: { code: 'TABLE_ALREADY_OCCUPIED', message: `Table ${table.tableNumber} is currently ${table.operationalStatus}.` },
          });
        }
        if (input.guestCount > table.capacity) {
          throw new UnprocessableEntityException({
            error: {
              code: 'GUEST_COUNT_EXCEEDS_CAPACITY',
              message: `Guest count (${input.guestCount}) exceeds table capacity (${table.capacity}).`,
            },
          });
        }

        const primaryWaiter = await tx.user.findFirst({
          where: {
            id: input.primaryWaiterId,
            restaurantId: staff.restaurantId,
            active: true,
            userRoles: { some: { role: { key: { in: ['WAITER', 'MANAGER', 'OWNER'] } } } },
          },
        });
        if (!primaryWaiter) {
          throw new UnprocessableEntityException({
            error: { code: 'INVALID_WAITER', message: 'Selected primary waiter is not eligible in this restaurant.' },
          });
        }

        const session = await tx.diningSession.create({
          data: {
            restaurantId: staff.restaurantId,
            tableId: table.id,
            guestCount: input.guestCount,
            status: 'OPEN',
            cgstBpsSnapshot: table.restaurant.demoCgstBps,
            sgstBpsSnapshot: table.restaurant.demoSgstBps,
            taxPolicyLabel: table.restaurant.taxPolicyLabel,
            openedByUserId: staff.id,
          },
        });

        await tx.waiterAssignment.create({
          data: {
            restaurantId: staff.restaurantId,
            sessionId: session.id,
            waiterId: primaryWaiter.id,
            assignedByUserId: staff.id,
          },
        });

        const bill = await tx.bill.create({
          data: {
            restaurantId: staff.restaurantId,
            sessionId: session.id,
            status: 'DRAFT',
            currency: table.restaurant.currency,
          },
        });

        await tx.restaurantTable.update({
          where: { id: table.id },
          data: { operationalStatus: 'OCCUPIED', version: { increment: 1 } },
        });

        await tx.auditLog.create({
          data: {
            restaurantId: staff.restaurantId,
            actorType: 'STAFF',
            actorId: staff.id,
            action: 'staff.session.opened',
            targetType: 'dining_session',
            targetId: session.id,
            requestId: requestId ?? null,
            details: { tableId: table.id, guestCount: input.guestCount, primaryWaiterId: primaryWaiter.id },
          },
        });

        await this.outbox.enqueueInTx(tx, {
          restaurantId: staff.restaurantId,
          eventType: 'session.opened',
          aggregateType: 'diningSession',
          aggregateId: session.id,
          aggregateVersion: session.version,
          payload: { tableId: table.id, tableNumber: table.tableNumber, guestCount: session.guestCount },
          actorType: 'STAFF',
          actorId: staff.id,
        });

        const dto: DiningSessionDetailDto = {
          id: session.id,
          restaurantId: session.restaurantId,
          tableId: table.id,
          tableNumber: table.tableNumber,
          areaName: table.area.name,
          guestCount: session.guestCount,
          status: session.status,
          cgstBpsSnapshot: session.cgstBpsSnapshot,
          sgstBpsSnapshot: session.sgstBpsSnapshot,
          taxPolicyLabel: session.taxPolicyLabel,
          openedAt: session.openedAt.toISOString(),
          primaryWaiterId: primaryWaiter.id,
          primaryWaiterName: primaryWaiter.name,
          billId: bill.id,
          billStatus: bill.status,
          guestCredentials: [],
          version: session.version,
        };

        if (idempotencyKey) {
          await tx.idempotencyRecord.create({
            data: {
              actorScope,
              operation: op,
              idempotencyKey,
              requestHash: reqHash,
              responseStatus: 201,
              responseBody: dto as unknown as Prisma.InputJsonValue,
              expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
            },
          });
        }

        return { status: 201, body: dto };
      });
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException({
          error: { code: 'TABLE_ALREADY_OCCUPIED', message: 'An active dining session already exists for this table.' },
        });
      }
      throw err;
    }
  }

  async getSessionDetail(staff: StaffIdentityDto, sessionId: string): Promise<DiningSessionDetailDto> {
    const session = await this.prisma.diningSession.findFirst({
      where: { id: sessionId, restaurantId: staff.restaurantId },
      include: {
        table: { include: { area: true } },
        waiterAssignments: { where: { endedAt: null }, include: { waiter: true } },
        bill: true,
        guestCredentials: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!session) {
      throw new NotFoundException({ error: { code: 'SESSION_NOT_FOUND', message: 'Dining session not found.' } });
    }
    const primary = session.waiterAssignments[0];
    return {
      id: session.id,
      restaurantId: session.restaurantId,
      tableId: session.tableId,
      tableNumber: session.table.tableNumber,
      areaName: session.table.area.name,
      guestCount: session.guestCount,
      status: session.status,
      cgstBpsSnapshot: session.cgstBpsSnapshot,
      sgstBpsSnapshot: session.sgstBpsSnapshot,
      taxPolicyLabel: session.taxPolicyLabel,
      openedAt: session.openedAt.toISOString(),
      primaryWaiterId: primary?.waiterId ?? '',
      primaryWaiterName: primary?.waiter.name ?? 'Unassigned',
      billId: session.bill?.id ?? '',
      billStatus: session.bill?.status ?? 'DRAFT',
      guestCredentials: session.guestCredentials.map((c) => ({
        id: c.id,
        status: c.status,
        correlationRef: c.correlationRef,
        isReplacement: c.isReplacement,
        promotionPending:
          c.status === 'PROVISIONAL' &&
          c.promotionAuthorizedAt !== null &&
          c.promotionConsumedAt === null &&
          c.promotionExpiresAt !== null &&
          c.promotionExpiresAt > new Date(),
        expiresAt: c.expiresAt.toISOString(),
        approvedAt: c.approvedAt ? c.approvedAt.toISOString() : null,
        revokedAt: c.revokedAt ? c.revokedAt.toISOString() : null,
        version: c.version,
      })),
      version: session.version,
    };
  }

  async resolvePublicTable(qrId: string): Promise<PublicTableResolutionDto> {
    const table = await this.prisma.restaurantTable.findUnique({
      where: { qrIdentifier: qrId },
      include: {
        restaurant: true,
        area: true,
        sessions: {
          where: { status: { in: ['OPEN', 'CLOSING'] } },
          include: {
            guestCredentials: { where: HOLDER, select: { id: true }, take: 1 },
          },
          take: 1,
        },
      },
    });

    if (!table || !table.active || !table.restaurant.active || table.operationalStatus === 'DISABLED') {
      throw new NotFoundException({
        error: { code: 'INVALID_QR', message: 'This table QR code is invalid or currently disabled.' },
      });
    }

    const activeSession = table.sessions[0] ?? null;

    return {
      restaurantName: table.restaurant.name,
      restaurantTagline: table.restaurant.tagline ?? null,
      tableNumber: table.tableNumber,
      areaName: table.area.name,
      tableStatus: table.operationalStatus,
      hasActiveSession: activeSession !== null,
      sessionStatus: activeSession ? activeSession.status : null,
      canBrowseMenu: true,
      requiresReplacement: Boolean(activeSession?.guestCredentials.length),
      observedSessionId: activeSession ? activeSession.id : null,
      taxPolicy: {
        demoCgstBps: table.restaurant.demoCgstBps,
        demoSgstBps: table.restaurant.demoSgstBps,
        taxPolicyLabel: table.restaurant.taxPolicyLabel,
      },
    };
  }

  async getPublicMenu(qrId: string): Promise<PublicMenuResponseDto> {
    const table = await this.prisma.restaurantTable.findUnique({
      where: { qrIdentifier: qrId },
      include: { restaurant: true },
    });
    if (!table || !table.active || !table.restaurant.active || table.operationalStatus === 'DISABLED') {
      throw new NotFoundException({
        error: { code: 'INVALID_QR', message: 'This table QR code is invalid or currently disabled.' },
      });
    }

    const [categories, items] = await Promise.all([
      this.prisma.menuCategory.findMany({
        where: { restaurantId: table.restaurantId, archivedAt: null },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.menuItem.findMany({
        where: { restaurantId: table.restaurantId, archivedAt: null },
        include: {
          category: true,
          station: true,
          variants: { where: { active: true }, orderBy: { name: 'asc' } },
          modifierGroups: {
            where: { active: true },
            orderBy: { name: 'asc' },
            include: { options: { where: { active: true }, orderBy: { name: 'asc' } } },
          },
        },
        orderBy: [{ category: { sortOrder: 'asc' } }, { sortOrder: 'asc' }, { name: 'asc' }],
      }),
    ]);

    return {
      restaurantName: table.restaurant.name,
      restaurantTagline: table.restaurant.tagline ?? null,
      tableNumber: table.tableNumber,
      categories: categories.map((c) => ({
        id: c.id,
        restaurantId: c.restaurantId,
        name: c.name,
        sortOrder: c.sortOrder,
        archivedAt: null,
        version: c.version,
      })),
      items: items.map((i) => ({
        id: i.id,
        restaurantId: i.restaurantId,
        categoryId: i.categoryId,
        categoryName: i.category.name,
        stationId: i.stationId,
        stationName: i.station.name,
        name: i.name,
        description: i.description,
        basePriceMinor: i.basePriceMinor.toString(),
        pricingStatus: i.pricingStatus,
        sourcePriceType: i.sourcePriceType,
        sortOrder: i.sortOrder,
        imageKey: i.imageKey,
        prepTargetSeconds: i.prepTargetSeconds,
        dietaryTags: i.dietaryTags,
        allergens: i.allergens,
        available: i.available,
        archivedAt: null,
        pricingVersion: i.pricingVersion,
        version: i.version,
        variants: i.variants.map((v) => ({
          id: v.id,
          menuItemId: v.menuItemId,
          name: v.name,
          priceMinor: v.priceMinor.toString(),
          active: v.active,
          version: v.version,
        })),
        modifierGroups: i.modifierGroups.map((g) => ({
          id: g.id,
          menuItemId: g.menuItemId,
          name: g.name,
          minSelect: g.minSelect,
          maxSelect: g.maxSelect,
          active: g.active,
          version: g.version,
          options: g.options.map((o) => ({
            id: o.id,
            groupId: o.groupId,
            name: o.name,
            priceDeltaMinor: o.priceDeltaMinor.toString(),
            active: o.active,
            version: o.version,
          })),
        })),
      })),
    };
  }

  async bootstrapGuest(
    input: GuestBootstrapInput,
    ip: string,
  ): Promise<{ rawBootstrapToken: string; rawCsrfToken: string; observedSessionId: string }> {
    this.checkGuestIpRate(ip);

    const table = await this.prisma.restaurantTable.findUnique({
      where: { qrIdentifier: input.qrId },
      include: {
        sessions: { where: { status: 'OPEN' }, take: 1 },
      },
    });
    if (!table || !table.active || table.operationalStatus === 'DISABLED') {
      throw new NotFoundException({ error: { code: 'INVALID_QR', message: 'Invalid or disabled table QR.' } });
    }
    const activeSession = table.sessions[0];
    if (!activeSession) {
      throw new ConflictException({
        error: { code: 'SESSION_NOT_OPEN', message: 'This table does not have an open dining session.' },
      });
    }
    if (input.observedSessionId && input.observedSessionId !== activeSession.id) {
      throw new ConflictException({
        error: { code: 'STALE_VISIT_CONTEXT', message: 'This tab references a previous dining visit. Please refresh.' },
      });
    }

    const rawBootstrapToken = randomBytes(32).toString('base64url');
    const rawCsrfToken = randomBytes(32).toString('base64url');

    await this.prisma.guestBootstrap.create({
      data: {
        restaurantId: table.restaurantId,
        sessionId: activeSession.id,
        tokenHash: hashOpaque(rawBootstrapToken),
        csrfTokenHash: hashOpaque(rawCsrfToken),
        expiresAt: new Date(Date.now() + BOOTSTRAP_TTL_MS),
      },
    });

    return {
      rawBootstrapToken,
      rawCsrfToken,
      observedSessionId: activeSession.id,
    };
  }

  /**
   * Internal service method for issuing a PROVISIONAL credential linked to a valid GuestBootstrap.
   * Called by M2B integration tests and M2C initial order submission (never exposed as a public bypass endpoint).
   */
  async issueProvisionalInTx(
    tx: Prisma.TransactionClient,
    params: {
      sessionId: string;
      bootstrapId: string | null;
      isReplacement: boolean;
      now?: Date;
    },
  ): Promise<{
    credentialId: string;
    correlationRef: string;
    rawToken: string;
    rawCsrfToken: string;
    expiresAt: Date;
  }> {
    const now = params.now ?? new Date();
    const session = await tx.diningSession.findUniqueOrThrow({ where: { id: params.sessionId } });
    if (session.status !== 'OPEN') {
      throw new ConflictException({
        error: { code: 'SESSION_NOT_OPEN', message: 'Dining session is not open.' },
      });
    }

    // A visit is admitted one way only: once claimed directly, or while an expired device still holds it, this older
    // staff-verified path is closed. A claimed credential is the only kind approved without a promotion.
    if (!params.isReplacement) {
      const prior = await tx.guestCredential.findFirst({
        where: {
          sessionId: session.id,
          approvedAt: { not: null },
          OR: [{ promotionConsumedAt: null }, { revokedAt: null, OR: [{ status: 'EXPIRED' }, { status: 'APPROVED', expiresAt: { lte: now } }] }],
        },
        select: { id: true },
      });
      if (prior) {
        throw new ConflictException({
          error: { code: 'CLAIM_REQUIRED', message: 'Reload this page and press Start Ordering, or ask your waiter.' },
        });
      }
    }

    // Expire stale provisional/approved credentials first
    await tx.guestCredential.updateMany({
      where: { sessionId: session.id, status: { in: ['PROVISIONAL', 'APPROVED'] }, expiresAt: { lte: now } },
      data: { status: 'EXPIRED', version: { increment: 1 } },
    });

    const approvedCount = await tx.guestCredential.count({
      where: { sessionId: session.id, status: 'APPROVED' },
    });
    if (!params.isReplacement && approvedCount > 0) {
      throw new ConflictException({
        error: {
          code: 'APPROVED_CREDENTIAL_EXISTS',
          message: 'An approved ordering device already exists for this table. Request device replacement instead.',
        },
      });
    }
    if (params.isReplacement && approvedCount === 0) {
      throw new ConflictException({
        error: {
          code: 'NO_APPROVED_CREDENTIAL',
          message: 'No active approved device exists to replace.',
        },
      });
    }

    const pendingCount = await tx.guestCredential.count({
      where: { sessionId: session.id, status: 'PROVISIONAL' },
    });
    if (pendingCount >= MAX_PENDING_PROVISIONAL_PER_SESSION) {
      throw new HttpException(
        {
          error: {
            code: 'TOO_MANY_PENDING_REQUESTS',
            message: 'Maximum pending verification requests reached for this visit. Please ask your waiter.',
          },
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const rawToken = randomBytes(32).toString('base64url');
    const rawCsrfToken = randomBytes(32).toString('base64url');
    const correlationRef = generateCorrelationRef();
    const expiresAt = new Date(now.getTime() + PROVISIONAL_TTL_MS);

    const cred = await tx.guestCredential.create({
      data: {
        restaurantId: session.restaurantId,
        sessionId: session.id,
        bootstrapId: params.bootstrapId,
        status: 'PROVISIONAL',
        tokenHash: hashOpaque(rawToken),
        csrfTokenHash: hashOpaque(rawCsrfToken),
        correlationRef,
        isReplacement: params.isReplacement,
        expiresAt,
        recoveryExpiresAt: new Date(now.getTime() + RECOVERY_WINDOW_MS),
      },
    });

    await tx.auditLog.create({
      data: {
        restaurantId: session.restaurantId,
        actorType: 'GUEST',
        actorId: cred.id,
        action: params.isReplacement ? 'guest.replacement_requested' : 'guest.provisional_issued',
        targetType: 'guest_credential',
        targetId: cred.id,
        details: { sessionId: session.id, correlationRef, isReplacement: params.isReplacement },
      },
    });

    return {
      credentialId: cred.id,
      correlationRef,
      rawToken,
      rawCsrfToken,
      expiresAt,
    };
  }

  async issueProvisionalInternal(params: {
    sessionId: string;
    bootstrapId: string | null;
    isReplacement: boolean;
    now?: Date;
  }): Promise<{
    credentialId: string;
    correlationRef: string;
    rawToken: string;
    rawCsrfToken: string;
    expiresAt: Date;
  }> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM dining_sessions WHERE id = ${params.sessionId} FOR UPDATE`;
      return this.issueProvisionalInTx(tx, params);
    });
  }

  async requestReplacement(
    input: GuestReplacementRequestInput,
    rawBootstrapToken: string | undefined,
    csrfHeader: string,
    ip: string,
    idempotencyKey?: string,
  ): Promise<{
    credentialId: string;
    correlationRef: string;
    rawToken: string;
    rawCsrfToken: string;
    expiresAt: string;
    observedSessionId: string;
  }> {
    this.checkGuestIpRate(ip);

    if (!rawBootstrapToken) {
      throw new UnauthorizedException({
        error: { code: 'BOOTSTRAP_REQUIRED', message: 'Guest bootstrap session is required.' },
      });
    }
    const bootstrap = await this.prisma.guestBootstrap.findUnique({
      where: { tokenHash: hashOpaque(rawBootstrapToken) },
    });
    if (!bootstrap || bootstrap.revokedAt || bootstrap.expiresAt <= new Date()) {
      throw new UnauthorizedException({
        error: { code: 'BOOTSTRAP_EXPIRED', message: 'Guest bootstrap session is invalid or expired.' },
      });
    }
    if (bootstrap.sessionId !== input.observedSessionId) {
      throw new ConflictException({
        error: { code: 'STALE_VISIT_CONTEXT', message: 'Bootstrap session does not match observed visit.' },
      });
    }
    const presentedCsrf = Buffer.from(hashOpaque(csrfHeader), 'utf8');
    const expectedCsrf = Buffer.from(bootstrap.csrfTokenHash, 'utf8');
    if (!csrfHeader || presentedCsrf.length !== expectedCsrf.length || !timingSafeEqual(presentedCsrf, expectedCsrf)) {
      throw new ForbiddenException({ error: { code: 'CSRF_INVALID', message: 'Invalid CSRF token.' } });
    }

    const table = await this.prisma.restaurantTable.findUnique({
      where: { qrIdentifier: input.qrId },
    });
    if (!table || !table.active) {
      throw new NotFoundException({ error: { code: 'INVALID_QR', message: 'Invalid or disabled QR.' } });
    }

    const actorScope = `bootstrap:${bootstrap.id}`;
    const operation = 'guest.replacement_request';

    // One transaction: a concurrent repeat must not issue a second credential.
    return this.prisma.$transaction(async (tx) => {
      // Check idempotency without storing raw tokens
      if (idempotencyKey && (await findIdempotencyRecord(tx, actorScope, operation, idempotencyKey))) {
        throw new ConflictException({
          error: {
            code: 'USE_RECOVERY_ENDPOINT',
            message: 'Replacement request already recorded. Use /guest/session/recover if cookie was lost.',
          },
        });
      }

      await tx.$queryRaw`SELECT id FROM dining_sessions WHERE id = ${bootstrap.sessionId} FOR UPDATE`;
      const issued = await this.issueProvisionalInTx(tx, {
        sessionId: bootstrap.sessionId,
        bootstrapId: bootstrap.id,
        isReplacement: true,
      });

      if (idempotencyKey) {
        await tx.idempotencyRecord.create({
          data: {
            actorScope,
            operation,
            idempotencyKey,
            requestHash: hashOpaque(JSON.stringify(input)),
            responseStatus: 201,
            responseBody: { credentialId: issued.credentialId, correlationRef: issued.correlationRef },
            expiresAt: new Date(Date.now() + 60 * 60 * 1000),
          },
        });
      }

      return {
        credentialId: issued.credentialId,
        correlationRef: issued.correlationRef,
        rawToken: issued.rawToken,
        rawCsrfToken: issued.rawCsrfToken,
        expiresAt: issued.expiresAt.toISOString(),
        observedSessionId: bootstrap.sessionId,
      };
    });
  }

  async authorizeGuestApprovalInTx(
    tx: Prisma.TransactionClient,
    staff: StaffIdentityDto,
    sessionId: string,
    input: StaffGuestVerificationInput,
    mode: 'FIRST_APPROVAL' | 'REPLACEMENT',
    now = new Date(),
  ): Promise<void> {
    const session = await tx.diningSession.findFirst({
      where: { id: sessionId, restaurantId: staff.restaurantId },
    });
    if (!session) {
      throw new NotFoundException({ error: { code: 'SESSION_NOT_FOUND', message: 'Dining session not found.' } });
    }
    if (session.status !== 'OPEN') {
      throw new ConflictException({
        error: { code: 'SESSION_NOT_OPEN', message: 'Guest approval is only allowed while session is OPEN.' },
      });
    }

    // Expire stale credentials before checking uniqueness
    await tx.guestCredential.updateMany({
      where: { sessionId: session.id, status: { in: ['PROVISIONAL', 'APPROVED'] }, expiresAt: { lte: now } },
      data: { status: 'EXPIRED', version: { increment: 1 } },
    });

    const activeApproved = await tx.guestCredential.findFirst({
      where: { sessionId: session.id, status: 'APPROVED' },
    });

    if (mode === 'FIRST_APPROVAL' && activeApproved) {
      throw new ConflictException({
        error: {
          code: 'APPROVED_CREDENTIAL_EXISTS',
          message: 'An approved guest browser already exists. Use explicit device replacement instead.',
        },
      });
    }
    if (mode === 'REPLACEMENT' && !activeApproved) {
      throw new ConflictException({
        error: { code: 'NO_APPROVED_CREDENTIAL', message: 'No active approved device exists to replace.' },
      });
    }

    const livePendingPromo = await tx.guestCredential.findFirst({
      where: {
        sessionId: session.id,
        status: 'PROVISIONAL',
        promotionAuthorizedAt: { not: null },
        promotionConsumedAt: null,
      },
    });
    if (livePendingPromo) {
      if (livePendingPromo.promotionExpiresAt && livePendingPromo.promotionExpiresAt <= now) {
        // Clear expired grant so it does not permanently block legitimate recovery (B-R03)
        await tx.guestCredential.update({
          where: { id: livePendingPromo.id },
          data: { promotionAuthorizedAt: null, promotionExpiresAt: null, version: { increment: 1 } },
        });
      } else {
        throw new ConflictException({
          error: {
            code: 'PENDING_PROMOTION_EXISTS',
            message: 'Another guest promotion authorization is already pending for this visit.',
          },
        });
      }
    }

    const candidate = await tx.guestCredential.findFirst({
      where: { id: input.credentialId, sessionId: session.id, restaurantId: staff.restaurantId },
    });
    if (!candidate || candidate.status !== 'PROVISIONAL') {
      throw new ConflictException({
        error: { code: 'CREDENTIAL_NOT_PROVISIONAL', message: 'Target guest credential is not eligible for approval.' },
      });
    }
    if (candidate.correlationRef.toUpperCase() !== input.correlationRef.trim().toUpperCase()) {
      throw new UnprocessableEntityException({
        error: { code: 'CORRELATION_REF_MISMATCH', message: 'Correlation reference does not match.' },
      });
    }
    if (candidate.version !== input.expectedVersion) {
      throw new ConflictException({
        error: { code: 'STALE_VERSION', message: 'Guest credential was modified. Refresh and retry.' },
      });
    }

    const promoExpiry = new Date(Math.min(candidate.expiresAt.getTime(), now.getTime() + PROMOTION_WINDOW_MS));
    await tx.guestCredential.update({
      where: { id: candidate.id },
      data: {
        promotionAuthorizedAt: now,
        promotionExpiresAt: promoExpiry,
        approvedByUserId: staff.id,
        isReplacement: mode === 'REPLACEMENT',
        version: { increment: 1 },
      },
    });

    await tx.auditLog.create({
      data: {
        restaurantId: staff.restaurantId,
        actorType: 'STAFF',
        actorId: staff.id,
        action: mode === 'REPLACEMENT' ? 'staff.guest.replacement_authorized' : 'staff.guest.approval_authorized',
        targetType: 'guest_credential',
        targetId: candidate.id,
        details: { sessionId: session.id, correlationRef: candidate.correlationRef },
      },
    });

    await this.outbox.enqueueInTx(tx, {
      restaurantId: staff.restaurantId,
      eventType: 'guest.promotion.ready',
      aggregateType: 'guestCredential',
      aggregateId: candidate.id,
      aggregateVersion: candidate.version + 1,
      payload: { sessionId: session.id, isReplacement: mode === 'REPLACEMENT' },
      actorType: 'STAFF',
      actorId: staff.id,
    });
  }

  async authorizeGuestApproval(
    staff: StaffIdentityDto,
    sessionId: string,
    input: StaffGuestVerificationInput,
    mode: 'FIRST_APPROVAL' | 'REPLACEMENT',
    now = new Date(),
  ): Promise<DiningSessionDetailDto> {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM dining_sessions WHERE id = ${sessionId} AND restaurant_id = ${staff.restaurantId} FOR UPDATE`;
      await this.authorizeGuestApprovalInTx(tx, staff, sessionId, input, mode, now);
    });
    this.outboxDispatcher?.triggerDispatch();

    return this.getSessionDetail(staff, sessionId);
  }

  async promoteGuestCredential(
    guest: AuthenticatedGuestContext,
    now = new Date(),
  ): Promise<{ rawToken: string; rawCsrfToken: string; expiresAt: Date; sessionStatus: 'OPEN' | 'CLOSING' | 'CLOSED' }> {
    let revokedPriorId: string | null = null;
    const promoted = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM dining_sessions WHERE id = ${guest.sessionId} FOR UPDATE`;
      const cred = await tx.guestCredential.findUniqueOrThrow({
        where: { id: guest.credentialId },
        include: { session: true },
      });

      if (cred.session.status === 'CLOSED') {
        throw new UnauthorizedException({ error: { code: 'SESSION_EXPIRED', message: 'Dining session is closed.' } });
      }
      if (cred.status !== 'PROVISIONAL') {
        throw new ConflictException({
          error: { code: 'PROMOTION_ALREADY_USED', message: 'Credential is no longer provisional.' },
        });
      }
      if (!cred.promotionAuthorizedAt || cred.promotionConsumedAt !== null) {
        throw new ConflictException({
          error: { code: 'PROMOTION_NOT_AUTHORIZED', message: 'Staff verification has not been completed.' },
        });
      }
      if (!cred.promotionExpiresAt || cred.promotionExpiresAt <= now || cred.expiresAt <= now) {
        throw new UnauthorizedException({
          error: { code: 'PROMOTION_EXPIRED', message: 'Verification window expired. Please ask your waiter.' },
        });
      }

      // Atomic revocation of any existing APPROVED credential on replacement (B-R02)
      const priorApproved = await tx.guestCredential.findFirst({
        where: { sessionId: cred.sessionId, status: 'APPROVED' },
      });
      if (priorApproved) {
        if (!cred.isReplacement) {
          throw new ConflictException({
            error: { code: 'APPROVED_CREDENTIAL_EXISTS', message: 'Another approved credential is already active.' },
          });
        }
        revokedPriorId = priorApproved.id;
        await tx.guestCredential.update({
          where: { id: priorApproved.id },
          data: {
            status: 'REVOKED',
            revokedAt: now,
            revokedByUserId: cred.approvedByUserId,
            revokeReason: 'Replaced by staff-verified guest device',
            version: { increment: 1 },
          },
        });
        await this.outbox.enqueueInTx(tx, {
          restaurantId: cred.restaurantId,
          eventType: 'guest.revoked',
          aggregateType: 'guestCredential',
          aggregateId: priorApproved.id,
          aggregateVersion: priorApproved.version + 1,
          payload: { sessionId: cred.sessionId, reason: 'replaced' },
          actorType: 'SYSTEM',
        });
      }

      const newRawToken = randomBytes(32).toString('base64url');
      const newRawCsrf = randomBytes(32).toString('base64url');
      // B-R01: 8 hours measured from approval
      const newExpiresAt = new Date(now.getTime() + APPROVED_TTL_MS);

      await tx.guestCredential.update({
        where: { id: cred.id },
        data: {
          status: 'APPROVED',
          tokenHash: hashOpaque(newRawToken),
          csrfTokenHash: hashOpaque(newRawCsrf),
          promotionConsumedAt: now,
          approvedAt: now,
          expiresAt: newExpiresAt,
          recoveryExpiresAt: new Date(now.getTime() + RECOVERY_WINDOW_MS),
          version: { increment: 1 },
        },
      });

      await tx.auditLog.create({
        data: {
          restaurantId: cred.restaurantId,
          actorType: 'GUEST',
          actorId: cred.id,
          action: 'guest.credential.promoted',
          targetType: 'guest_credential',
          targetId: cred.id,
          details: { sessionId: cred.sessionId, isReplacement: cred.isReplacement },
        },
      });

      await this.outbox.enqueueInTx(tx, {
        restaurantId: cred.restaurantId,
        eventType: 'guest.approved',
        aggregateType: 'guestCredential',
        aggregateId: cred.id,
        aggregateVersion: cred.version + 1,
        payload: { sessionId: cred.sessionId },
        actorType: 'GUEST',
        actorId: cred.id,
      });

      return {
        rawToken: newRawToken,
        rawCsrfToken: newRawCsrf,
        expiresAt: newExpiresAt,
        sessionStatus: cred.session.status,
      };
    });
    if (revokedPriorId) {
      this.realtimeRevocation?.revokeGuestCredential(revokedPriorId, 'replaced');
    }
    this.outboxDispatcher?.triggerDispatch();
    return promoted;
  }

  async recoverGuestCredential(
    input: GuestRecoverInput,
    rawBootstrapToken: string | undefined,
    csrfHeader: string,
    ip: string,
    now = new Date(),
  ): Promise<{
    rawToken: string;
    rawCsrfToken: string;
    expiresAt: Date;
    status: 'PROVISIONAL' | 'APPROVED';
  }> {
    this.checkGuestIpRate(ip);

    if (!rawBootstrapToken) {
      throw new UnauthorizedException({
        error: { code: 'BOOTSTRAP_REQUIRED', message: 'Browser-bound bootstrap credential is required for recovery.' },
      });
    }

    const bootstrap = await this.prisma.guestBootstrap.findUnique({
      where: { tokenHash: hashOpaque(rawBootstrapToken) },
    });
    if (!bootstrap || bootstrap.revokedAt || bootstrap.expiresAt <= now) {
      throw new UnauthorizedException({
        error: { code: 'BOOTSTRAP_EXPIRED', message: 'Bootstrap credential is invalid or expired.' },
      });
    }
    if (bootstrap.sessionId !== input.observedSessionId) {
      throw new ConflictException({
        error: { code: 'STALE_VISIT_CONTEXT', message: 'Bootstrap credential does not match observed visit.' },
      });
    }
    const presentedCsrf = Buffer.from(hashOpaque(csrfHeader), 'utf8');
    const expectedCsrf = Buffer.from(bootstrap.csrfTokenHash, 'utf8');
    if (!csrfHeader || presentedCsrf.length !== expectedCsrf.length || !timingSafeEqual(presentedCsrf, expectedCsrf)) {
      throw new ForbiddenException({ error: { code: 'CSRF_INVALID', message: 'Invalid CSRF token.' } });
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM dining_sessions WHERE id = ${bootstrap.sessionId} FOR UPDATE`;
      const session = await tx.diningSession.findUniqueOrThrow({ where: { id: bootstrap.sessionId } });
      if (session.status === 'CLOSED') {
        throw new UnauthorizedException({ error: { code: 'SESSION_EXPIRED', message: 'Dining session is closed.' } });
      }

      const cred = await tx.guestCredential.findFirst({
        where: { bootstrapId: bootstrap.id, sessionId: bootstrap.sessionId },
        orderBy: { createdAt: 'desc' },
      });
      if (
        !cred ||
        cred.revokedAt !== null ||
        (cred.status !== 'PROVISIONAL' && cred.status !== 'APPROVED') ||
        cred.expiresAt <= now ||
        !cred.recoveryExpiresAt ||
        cred.recoveryExpiresAt <= now
      ) {
        throw new UnauthorizedException({
          error: {
            code: 'RECOVERY_UNAVAILABLE',
            message: 'Safe automatic recovery is unavailable. Please request staff re-verification.',
          },
        });
      }

      const rotatedToken = randomBytes(32).toString('base64url');
      const rotatedCsrf = randomBytes(32).toString('base64url');

      // Rotate token without extending original approved/provisional expiresAt (B-R04)
      await tx.guestCredential.update({
        where: { id: cred.id },
        data: {
          tokenHash: hashOpaque(rotatedToken),
          csrfTokenHash: hashOpaque(rotatedCsrf),
          version: { increment: 1 },
        },
      });

      await tx.auditLog.create({
        data: {
          restaurantId: cred.restaurantId,
          actorType: 'GUEST',
          actorId: cred.id,
          action: 'guest.credential.recovered',
          targetType: 'guest_credential',
          targetId: cred.id,
          details: { sessionId: cred.sessionId, status: cred.status },
        },
      });

      return {
        rawToken: rotatedToken,
        rawCsrfToken: rotatedCsrf,
        expiresAt: cred.expiresAt,
        status: cred.status,
      };
    });
  }

  async revokeGuestCredential(
    staff: StaffIdentityDto,
    sessionId: string,
    input: StaffRevokeGuestInput,
    now = new Date(),
  ): Promise<DiningSessionDetailDto> {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM dining_sessions WHERE id = ${sessionId} AND restaurant_id = ${staff.restaurantId} FOR UPDATE`;
      const cred = await tx.guestCredential.findFirst({
        where: { id: input.credentialId, sessionId, restaurantId: staff.restaurantId },
      });
      if (!cred) {
        throw new NotFoundException({ error: { code: 'CREDENTIAL_NOT_FOUND', message: 'Guest credential not found.' } });
      }
      if (cred.version !== input.expectedVersion) {
        throw new ConflictException({
          error: { code: 'STALE_VERSION', message: 'Guest credential was modified. Refresh and retry.' },
        });
      }
      if (cred.status !== 'REVOKED') {
        await tx.guestCredential.update({
          where: { id: cred.id },
          data: {
            status: 'REVOKED',
            revokedAt: now,
            revokedByUserId: staff.id,
            revokeReason: input.reason,
            version: { increment: 1 },
          },
        });
        if (cred.bootstrapId) {
          await tx.guestBootstrap.updateMany({
            where: { id: cred.bootstrapId, revokedAt: null },
            data: { revokedAt: now },
          });
        }
        await tx.auditLog.create({
          data: {
            restaurantId: staff.restaurantId,
            actorType: 'STAFF',
            actorId: staff.id,
            action: 'staff.guest.revoked',
            targetType: 'guest_credential',
            targetId: cred.id,
            details: { sessionId, reason: input.reason },
          },
        });
        await this.outbox.enqueueInTx(tx, {
          restaurantId: staff.restaurantId,
          eventType: 'guest.revoked',
          aggregateType: 'guestCredential',
          aggregateId: cred.id,
          aggregateVersion: cred.version + 1,
          payload: { sessionId, reason: input.reason },
          actorType: 'STAFF',
          actorId: staff.id,
        });
      }
    });
    // The guest's browser receives this word. What staff typed is for staff.
    this.realtimeRevocation?.revokeGuestCredential(input.credentialId, 'released');
    this.outboxDispatcher?.triggerDispatch();

    return this.getSessionDetail(staff, sessionId);
  }

  async closeSession(
    staff: StaffIdentityDto,
    sessionId: string,
    input: CloseSessionInput,
    idempotencyKey?: string,
    requestId?: string,
    now = new Date(),
  ): Promise<CloseSessionResponseDto> {
    if (input.departureConfirmed !== true) {
      throw new UnprocessableEntityException({
        error: { code: 'DEPARTURE_NOT_CONFIRMED', message: 'Guest departure must be explicitly confirmed before closing the session.' },
      });
    }

    const requestHash = hashOpaque(JSON.stringify({ sessionId, input }));

    const sessionMeta = await this.prisma.diningSession.findFirst({
      where: { id: sessionId, restaurantId: staff.restaurantId },
      select: { id: true, tableId: true },
    });
    if (!sessionMeta) {
      throw new NotFoundException({ error: { code: 'SESSION_NOT_FOUND', message: 'Dining session not found.' } });
    }

    const actorScope = `STAFF:${staff.restaurantId}:${staff.id}`;
    const operation = 'POST:/staff/sessions/:id/close';
    const result = await this.prisma.$transaction(async (tx) => {
      if (idempotencyKey) {
        const existingIdem = await findIdempotencyRecord(tx, actorScope, operation, idempotencyKey);
        if (existingIdem) {
          if (existingIdem.requestHash !== requestHash) {
            throw new ConflictException({
              error: { code: 'IDEMPOTENCY_CONFLICT', message: 'Idempotency-Key reused with different parameters.' },
            });
          }
          return existingIdem.responseBody as unknown as CloseSessionResponseDto;
        }
      }

      // Canonical lock order: RestaurantTable -> DiningSession -> Orders/KitchenTasks/Credentials -> Bill
      await tx.$queryRaw`SELECT id FROM restaurant_tables WHERE id = ${sessionMeta.tableId} AND restaurant_id = ${staff.restaurantId} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM dining_sessions WHERE id = ${sessionId} AND restaurant_id = ${staff.restaurantId} FOR UPDATE`;

      const table = await tx.restaurantTable.findUniqueOrThrow({ where: { id: sessionMeta.tableId } });
      const session = await tx.diningSession.findUniqueOrThrow({ where: { id: sessionId } });

      if (session.status === 'CLOSED') {
        throw new ConflictException({ error: { code: 'SESSION_ALREADY_CLOSED', message: 'Dining session is already closed.' } });
      }
      if (session.version !== input.expectedVersion) {
        throw new ConflictException({
          error: { code: 'STALE_VERSION', message: 'Dining session was modified. Refresh and retry.' },
        });
      }

      await tx.$queryRaw`SELECT id FROM bills WHERE session_id = ${sessionId} AND restaurant_id = ${staff.restaurantId} FOR UPDATE`;
      const bill = await tx.bill.findUniqueOrThrow({ where: { sessionId } });

      const [pendingOrders, activeTasks, activeRequestGroups, uncertainPayments] = await Promise.all([
        tx.order.count({ where: { sessionId, decisionStatus: 'PENDING' } }),
        tx.kitchenTask.count({
          where: { orderItem: { order: { sessionId } }, status: { in: ['QUEUED', 'PREPARING', 'READY'] }, servedAt: null },
        }),
        tx.serviceRequest.groupBy({
          by: ['requestType'],
          where: { sessionId, status: { in: ['OPEN', 'ACKNOWLEDGED'] } },
          _count: { _all: true },
        }),
        tx.payment.count({
          where: { billId: bill.id, status: 'UNCERTAIN' },
        }),
      ]);
      const activeServiceRequests = activeRequestGroups.reduce((n, g) => n + g._count._all, 0);
      // R04-H L01: name the exact blocker categories and counts for this visit only (no cross-visit data).
      const openOperationsError = (prefix: string) => {
        const blockers: Array<{ code: string; count: number; byType?: Record<string, number> }> = [];
        const parts: string[] = [];
        if (pendingOrders > 0) {
          blockers.push({ code: 'PENDING_ORDERS', count: pendingOrders });
          parts.push(`${pendingOrders} pending order${pendingOrders === 1 ? '' : 's'}`);
        }
        if (activeTasks > 0) {
          blockers.push({ code: 'ACTIVE_KITCHEN_TASKS', count: activeTasks });
          parts.push(`${activeTasks} unserved kitchen item${activeTasks === 1 ? '' : 's'}`);
        }
        if (activeServiceRequests > 0) {
          const byType = Object.fromEntries(
            [...activeRequestGroups].sort((a, b) => a.requestType.localeCompare(b.requestType)).map((g) => [g.requestType, g._count._all]),
          );
          blockers.push({ code: 'ACTIVE_SERVICE_REQUESTS', count: activeServiceRequests, byType });
          for (const [type, n] of Object.entries(byType)) {
            parts.push(`${n} open ${type.toLowerCase()} request${n === 1 ? '' : 's'}`);
          }
        }
        const billHint = activeRequestGroups.some((g) => g.requestType === 'BILL')
          ? ' A bill request is completed by Begin checkout in Billing.'
          : '';
        return new ConflictException({
          error: {
            code: 'OPEN_OPERATIONS_REMAIN',
            message: `${prefix} Remaining: ${parts.join(', ')}.${billHint}`,
            details: { blockers },
          },
        });
      };

      const resolvedOutcome: SessionClosureOutcomeDto =
        input.outcome ??
        (bill.status === 'SETTLED' ? 'SETTLED' : bill.totalMinor === 0n ? 'NO_CHARGE' : 'UNPAID_EXCEPTION');

      if (resolvedOutcome === 'SETTLED') {
        if (bill.status !== 'SETTLED') {
          throw new ConflictException({
            error: { code: 'BILL_NOT_SETTLED', message: 'Cannot close session as SETTLED while the bill is unpaid.' },
          });
        }
        if (pendingOrders > 0 || activeTasks > 0 || activeServiceRequests > 0) {
          throw openOperationsError('Resolve or cancel pending orders, active kitchen tasks, and open service requests before closing the session.');
        }
      } else if (resolvedOutcome === 'NO_CHARGE') {
        if (bill.status === 'SETTLED' || bill.totalMinor !== 0n) {
          throw new ConflictException({
            error: {
              code: 'NO_CHARGE_NOT_ELIGIBLE',
              message: 'NO_CHARGE closure is only allowed when the net payable bill total is zero.',
            },
          });
        }
        if (pendingOrders > 0 || activeTasks > 0 || activeServiceRequests > 0) {
          throw openOperationsError('Cancel or resolve all pending orders, active kitchen tasks, and open service requests before NO_CHARGE closure.');
        }
      } else {
        // UNPAID_EXCEPTION
        if (!staff.permissions.includes(PERMISSIONS.SESSIONS_CLOSE_UNPAID)) {
          throw new ForbiddenException({
            error: {
              code: 'FORBIDDEN',
              message: 'Manager or Owner permission is required for UNPAID_EXCEPTION session closure.',
            },
          });
        }
        if (bill.status === 'PAYMENT_UNCERTAIN' || uncertainPayments > 0) {
          throw new ConflictException({
            error: {
              code: 'PAYMENT_UNCERTAIN_EXISTS',
              message: 'Resolve uncertain external payment before closing session as UNPAID_EXCEPTION.',
            },
          });
        }
        if (pendingOrders > 0 || activeTasks > 0 || activeServiceRequests > 0) {
          throw openOperationsError('Resolve or cancel pending orders, active kitchen tasks, and open service requests before UNPAID_EXCEPTION closure.');
        }
        if (bill.status === 'SETTLED' || bill.totalMinor <= 0n) {
          throw new ConflictException({
            error: {
              code: 'UNPAID_EXCEPTION_NOT_APPLICABLE',
              message: 'UNPAID_EXCEPTION closure applies only when an unsettled positive balance remains.',
            },
          });
        }
        if (!input.reason || input.reason.trim().length < 3) {
          throw new UnprocessableEntityException({
            error: {
              code: 'CLOSURE_REASON_REQUIRED',
              message: 'A descriptive reason (at least 3 characters) is required for UNPAID_EXCEPTION closure.',
            },
          });
        }
      }

      const activeCreds = await tx.guestCredential.findMany({
        where: { sessionId, status: { in: ['PROVISIONAL', 'APPROVED'] } },
        select: { id: true, version: true, bootstrapId: true },
      });

      const revokeReason = `SESSION_CLOSED_${resolvedOutcome}`;
      if (activeCreds.length > 0) {
        await tx.guestCredential.updateMany({
          where: { id: { in: activeCreds.map((c) => c.id) } },
          data: {
            status: 'REVOKED',
            revokedAt: now,
            revokedByUserId: staff.id,
            revokeReason,
            version: { increment: 1 },
          },
        });
        const bootstrapIds = activeCreds.map((c) => c.bootstrapId).filter((id): id is string => Boolean(id));
        if (bootstrapIds.length > 0) {
          await tx.guestBootstrap.updateMany({
            where: { id: { in: bootstrapIds }, revokedAt: null },
            data: { revokedAt: now },
          });
        }
      }

      await tx.waiterAssignment.updateMany({
        where: { sessionId, endedAt: null },
        data: { endedAt: now },
      });

      await tx.diningSession.update({
        where: { id: sessionId },
        data: {
          status: 'CLOSED',
          closedAt: now,
          closedByUserId: staff.id,
          closureOutcome: resolvedOutcome,
          version: { increment: 1 },
        },
      });

      await tx.restaurantTable.update({
        where: { id: table.id },
        data: {
          operationalStatus: 'CLEANING',
          version: { increment: 1 },
        },
      });

      let finalBillStatus = bill.status;
      if (resolvedOutcome === 'UNPAID_EXCEPTION') {
        if (bill.status === 'DRAFT' || !bill.currentRevisionId) {
          const fullBill = await tx.bill.findUniqueOrThrow({
            where: { id: bill.id },
            include: {
              session: {
                include: {
                  table: { include: { area: true } },
                },
              },
              restaurant: true,
              items: { orderBy: { createdAt: 'asc' } },
              revisions: { orderBy: { revisionNumber: 'desc' }, take: 1 },
            },
          });
          const { updatedBill } = await createImmutableBillRevisionInTx({
            tx,
            bill: fullBill,
            staff,
            now,
            targetStatus: 'UNPAID_EXCEPTION',
            requestId,
            outbox: this.outbox,
          });
          finalBillStatus = updatedBill.status;
        } else if (bill.status !== 'UNPAID_EXCEPTION') {
          const updatedBill = await tx.bill.update({
            where: { id: bill.id },
            data: { status: 'UNPAID_EXCEPTION', version: { increment: 1 } },
          });
          finalBillStatus = updatedBill.status;
        }

        await tx.exceptionRecord.create({
          data: {
            restaurantId: staff.restaurantId,
            sessionId,
            resourceType: 'dining_session',
            resourceId: sessionId,
            exceptionType: 'UNPAID_DEPARTURE',
            status: 'OPEN',
            reason: input.reason!.trim(),
            reportedByUserId: staff.id,
            reportedAt: now,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          restaurantId: staff.restaurantId,
          actorType: 'STAFF',
          actorId: staff.id,
          action: 'staff.session.closed',
          targetType: 'dining_session',
          targetId: sessionId,
          requestId: requestId ?? null,
          details: {
            tableId: table.id,
            outcome: resolvedOutcome,
            reason: input.reason?.trim() ?? null,
            revokedGuestCount: activeCreds.length,
            billStatus: finalBillStatus,
            billTotalMinor: bill.totalMinor.toString(),
          },
        },
      });

      await this.outbox.enqueueInTx(tx, {
        restaurantId: staff.restaurantId,
        eventType: 'session.closed',
        aggregateType: 'diningSession',
        aggregateId: sessionId,
        aggregateVersion: session.version + 1,
        payload: {
          sessionId,
          tableId: table.id,
          outcome: resolvedOutcome,
        },
        actorType: 'STAFF',
        actorId: staff.id,
      });

      await this.outbox.enqueueInTx(tx, {
        restaurantId: staff.restaurantId,
        eventType: 'table.updated',
        aggregateType: 'restaurantTable',
        aggregateId: table.id,
        aggregateVersion: table.version + 1,
        payload: {
          tableId: table.id,
          operationalStatus: 'CLEANING',
        },
        actorType: 'STAFF',
        actorId: staff.id,
      });

      for (const cred of activeCreds) {
        await this.outbox.enqueueInTx(tx, {
          restaurantId: staff.restaurantId,
          eventType: 'guest.revoked',
          aggregateType: 'guestCredential',
          aggregateId: cred.id,
          aggregateVersion: cred.version + 1,
          payload: { sessionId, reason: revokeReason },
          actorType: 'STAFF',
          actorId: staff.id,
        });
      }

      const response: CloseSessionResponseDto = {
        sessionId,
        tableId: table.id,
        tableNumber: table.tableNumber,
        sessionStatus: 'CLOSED',
        sessionVersion: session.version + 1,
        closureOutcome: resolvedOutcome,
        tableOperationalStatus: 'CLEANING',
        tableVersion: table.version + 1,
        revokedGuestCount: activeCreds.length,
        billStatus: finalBillStatus,
      };

      if (idempotencyKey) {
        await tx.idempotencyRecord.create({
          data: {
            actorScope,
            operation,
            idempotencyKey,
            requestHash,
            responseStatus: 200,
            responseBody: response as unknown as Prisma.InputJsonValue,
            expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
          },
        });
      }

      return response;
    });

    this.realtimeRevocation?.revokeSessionGuests(sessionId, 'session_closed');
    this.outboxDispatcher?.triggerDispatch();
    return result;
  }

  async markTableClean(
    staff: StaffIdentityDto,
    tableId: string,
    input: MarkTableCleanInput,
    idempotencyKey?: string,
    requestId?: string,
    now = new Date(),
  ): Promise<MarkTableCleanResponseDto> {
    const requestHash = hashOpaque(JSON.stringify({ tableId, input }));

    const actorScope = `STAFF:${staff.restaurantId}:${staff.id}`;
    const operation = 'POST:/staff/tables/:id/mark-clean';
    const result = await this.prisma.$transaction(async (tx) => {
      if (idempotencyKey) {
        const existingIdem = await findIdempotencyRecord(tx, actorScope, operation, idempotencyKey);
        if (existingIdem) {
          if (existingIdem.requestHash !== requestHash) {
            throw new ConflictException({
              error: { code: 'IDEMPOTENCY_CONFLICT', message: 'Idempotency-Key reused with different parameters.' },
            });
          }
          return existingIdem.responseBody as unknown as MarkTableCleanResponseDto;
        }
      }

      await tx.$queryRaw`SELECT id FROM restaurant_tables WHERE id = ${tableId} AND restaurant_id = ${staff.restaurantId} FOR UPDATE`;
      const table = await tx.restaurantTable.findFirst({
        where: { id: tableId, restaurantId: staff.restaurantId },
      });
      if (!table) {
        throw new NotFoundException({ error: { code: 'TABLE_NOT_FOUND', message: 'Table not found.' } });
      }
      if (table.version !== input.expectedVersion) {
        throw new ConflictException({
          error: { code: 'STALE_VERSION', message: 'Table was modified. Refresh and retry.' },
        });
      }
      if (table.operationalStatus !== 'CLEANING') {
        throw new ConflictException({
          error: { code: 'TABLE_NOT_CLEANING', message: 'Only tables in CLEANING state can be marked clean.' },
        });
      }

      const activeSessionCount = await tx.diningSession.count({
        where: { tableId: table.id, status: { in: ['OPEN', 'CLOSING'] } },
      });
      if (activeSessionCount > 0) {
        throw new ConflictException({
          error: { code: 'ACTIVE_SESSION_EXISTS', message: 'Cannot mark table available while an active dining session exists.' },
        });
      }

      const updated = await tx.restaurantTable.update({
        where: { id: table.id },
        data: {
          operationalStatus: 'AVAILABLE',
          version: { increment: 1 },
        },
      });

      await tx.auditLog.create({
        data: {
          restaurantId: staff.restaurantId,
          actorType: 'STAFF',
          actorId: staff.id,
          action: 'staff.table.marked_clean',
          targetType: 'restaurant_table',
          targetId: table.id,
          requestId: requestId ?? null,
          details: { tableNumber: table.tableNumber },
        },
      });

      await this.outbox.enqueueInTx(tx, {
        restaurantId: staff.restaurantId,
        eventType: 'table.updated',
        aggregateType: 'restaurantTable',
        aggregateId: table.id,
        aggregateVersion: updated.version,
        payload: {
          tableId: table.id,
          operationalStatus: 'AVAILABLE',
        },
        actorType: 'STAFF',
        actorId: staff.id,
      });

      const response: MarkTableCleanResponseDto = {
        tableId: updated.id,
        tableNumber: updated.tableNumber,
        operationalStatus: 'AVAILABLE',
        version: updated.version,
      };

      if (idempotencyKey) {
        await tx.idempotencyRecord.create({
          data: {
            actorScope,
            operation,
            idempotencyKey,
            requestHash,
            responseStatus: 200,
            responseBody: response as unknown as Prisma.InputJsonValue,
            expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
          },
        });
      }

      return response;
    });

    this.outboxDispatcher?.triggerDispatch();
    return result;
  }
}
