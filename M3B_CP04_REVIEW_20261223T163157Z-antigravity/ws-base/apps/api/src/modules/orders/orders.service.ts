import { createHash } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type {
  CancelOrderItemInput,
  CancelOrderItemResponseDto,
  GuestInitialOrderInput,
  GuestInitialOrderResponseDto,
  GuestOrderCreateInput,
  GuestOrderReconcileInput,
  GuestOrdersResponseDto,
  GuestOrderWithdrawInput,
  GuestQuoteRequestInput,
  OrderDecisionStatusDto,
  OrderDto,
  OrderQuotationDto,
  OrderReconciliationDto,
  StaffIdentityDto,
  StaffMenuResponseDto,
  StaffOrderAcceptInput,
  StaffOrderRejectInput,
  StaffOrdersResponseDto,
  StaffPosOrderCreateInput,
  StaffPosQuoteRequestInput,
} from '@dineflow/contracts';
import { assertSameRequest, findIdempotencyRecord, settleIdempotencyKey } from '../../common/idempotency/find-idempotency-record.js';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { AuthenticatedGuestContext } from '../auth/decorators/decorators.js';
import { PERMISSIONS } from '../auth/auth.constants.js';
import { computeBillFinancials } from '../billing/billing-calculator.js';
import { MenuQuotationService, type TaxPolicySnapshot } from '../menu/menu-quotation.service.js';
import { MenuService } from '../menu/menu.service.js';
import { OutboxService } from '../outbox/outbox.service.js';
import { SessionsService } from '../sessions/sessions.service.js';
import { generateOrderDisplayNumber, OrderAcceptanceService } from './order-acceptance.service.js';

const PENDING_ORDER_TTL_MS = 15 * 60 * 1000;
const MAX_PENDING_ORDERS_PER_SESSION = 5;

function hashRequest(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

const orderInclude = {
  session: {
    include: {
      table: {
        include: { area: true },
      },
    },
  },
  submittedByGuest: true,
  submittedByStaff: true,
  items: {
    orderBy: { createdAt: 'asc' as const },
    include: {
      station: true,
      modifiers: true,
      kitchenTask: true,
    },
  },
} satisfies Prisma.OrderInclude;

type OrderWithRelations = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

@Injectable()
export class OrdersService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(MenuQuotationService) private readonly quotationService: MenuQuotationService,
    @Inject(MenuService) private readonly menuService: MenuService,
    @Inject(SessionsService) private readonly sessionsService: SessionsService,
    @Inject(OrderAcceptanceService) private readonly acceptanceService: OrderAcceptanceService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
  ) {}

  private mapOrder(order: OrderWithRelations): OrderDto {
    let quotedSubtotal = 0n;
    let acceptedSubtotal = 0n;
    let hasAccepted = order.decisionStatus === 'ACCEPTED';

    const items = order.items.map((item) => {
      quotedSubtotal += item.quotedUnitPriceMinor * BigInt(item.quantity);
      if (item.acceptedLineAmountMinor !== null) {
        acceptedSubtotal += item.acceptedLineAmountMinor;
      } else {
        hasAccepted = false;
      }

      return {
        id: item.id,
        menuItemId: item.menuItemId,
        stationId: item.stationId,
        stationName: item.station.name,
        nameSnapshot: item.nameSnapshot,
        variantId: item.variantId,
        variantNameSnapshot: item.variantNameSnapshot,
        quantity: item.quantity,
        quotedUnitPriceMinor: item.quotedUnitPriceMinor.toString(),
        acceptedUnitPriceMinor: item.acceptedUnitPriceMinor !== null ? item.acceptedUnitPriceMinor.toString() : null,
        acceptedLineAmountMinor: item.acceptedLineAmountMinor !== null ? item.acceptedLineAmountMinor.toString() : null,
        pricingVersionSnapshot: item.pricingVersionSnapshot,
        instructions: item.instructions,
        modifiers: item.modifiers.map((m) => ({
          id: m.id,
          modifierOptionId: m.modifierOptionId,
          nameSnapshot: m.nameSnapshot,
          priceDeltaMinor: m.priceDeltaMinor.toString(),
        })),
        kitchenTaskStatus: item.kitchenTask ? item.kitchenTask.status : null,
        kitchenTaskServedAt: item.kitchenTask?.servedAt ? item.kitchenTask.servedAt.toISOString() : null,
        kitchenTaskVersion: item.kitchenTask ? item.kitchenTask.version : null,
      };
    });

    return {
      id: order.id,
      restaurantId: order.restaurantId,
      sessionId: order.sessionId,
      tableId: order.session.tableId,
      tableNumber: order.session.table.tableNumber,
      areaName: order.session.table.area.name,
      displayNumber: order.displayNumber,
      source: order.source,
      decisionStatus: order.decisionStatus,
      submittedByGuestId: order.submittedByGuestId,
      submittedByStaffId: order.submittedByStaffId,
      submittedByName: order.submittedByStaff ? order.submittedByStaff.name : null,
      correlationRef: order.submittedByGuest ? order.submittedByGuest.correlationRef : null,
      guestCredentialStatus: order.submittedByGuest ? order.submittedByGuest.status : null,
      guestIsReplacement: order.submittedByGuest ? order.submittedByGuest.isReplacement : false,
      decidedByUserId: order.decidedByUserId,
      decidedAt: order.decidedAt ? order.decidedAt.toISOString() : null,
      decisionReason: order.decisionReason,
      submittedAt: order.submittedAt.toISOString(),
      expiresAt: order.expiresAt ? order.expiresAt.toISOString() : null,
      version: order.version,
      quotedSubtotalMinor: quotedSubtotal.toString(),
      acceptedSubtotalMinor: hasAccepted ? acceptedSubtotal.toString() : null,
      items,
    };
  }

  private async expirePendingOrdersInTx(
    tx: Prisma.TransactionClient,
    where: { restaurantId: string; sessionId?: string },
    now: Date,
  ): Promise<void> {
    const expired = await tx.order.findMany({
      where: {
        restaurantId: where.restaurantId,
        ...(where.sessionId ? { sessionId: where.sessionId } : {}),
        decisionStatus: 'PENDING',
        expiresAt: { lte: now },
      },
      select: { id: true, sessionId: true, version: true },
    });

    if (expired.length === 0) return;

    await tx.order.updateMany({
      where: { id: { in: expired.map((e) => e.id) }, decisionStatus: 'PENDING' },
      data: { decisionStatus: 'EXPIRED', decidedAt: now, version: { increment: 1 } },
    });

    for (const o of expired) {
      await this.outbox.enqueueInTx(tx, {
        restaurantId: where.restaurantId,
        eventType: 'order.expired',
        aggregateType: 'order',
        aggregateId: o.id,
        aggregateVersion: o.version + 1,
        payload: { sessionId: o.sessionId },
        actorType: 'SYSTEM',
        actorId: null,
      });
    }
  }

  // -------------------------------------------------------------------------
  // Guest Quotation & Ordering
  // -------------------------------------------------------------------------

  async quoteGuestOrder(input: GuestQuoteRequestInput): Promise<OrderQuotationDto> {
    const table = await this.prisma.restaurantTable.findUnique({
      where: { qrIdentifier: input.qrId },
      include: { restaurant: true },
    });
    if (!table || !table.active) {
      throw new NotFoundException({ error: { code: 'INVALID_QR', message: 'Invalid or disabled table QR.' } });
    }

    let taxPolicy: TaxPolicySnapshot = {
      cgstBps: table.restaurant.demoCgstBps,
      sgstBps: table.restaurant.demoSgstBps,
      taxPolicyLabel: table.restaurant.taxPolicyLabel,
    };

    if (input.observedSessionId) {
      const session = await this.prisma.diningSession.findFirst({
        where: {
          id: input.observedSessionId,
          restaurantId: table.restaurantId,
          tableId: table.id,
        },
      });
      if (session) {
        taxPolicy = {
          cgstBps: session.cgstBpsSnapshot,
          sgstBps: session.sgstBpsSnapshot,
          taxPolicyLabel: session.taxPolicyLabel,
        };
      }
    }

    return this.quotationService.quotePublic(table.restaurantId, input.items, taxPolicy);
  }

  async submitInitialGuestOrder(
    input: GuestInitialOrderInput,
    rawBootstrapToken: string | undefined,
    csrfHeader: string,
    ip: string,
    idempotencyKey: string | undefined,
    requestId?: string,
  ): Promise<{
    response: GuestInitialOrderResponseDto;
    rawToken: string | null;
    rawCsrfToken: string | null;
    maxAgeMs: number;
  }> {
    const bootstrap = await this.sessionsService.validateBootstrapContext(
      input.observedSessionId,
      rawBootstrapToken,
      csrfHeader,
      ip,
    );

    const reqHash = hashRequest(input);
    const actorScope = `bootstrap:${bootstrap.id}`;
    const operation = 'guest.orders.initial';

    if (idempotencyKey) {
      const existing = await this.prisma.idempotencyRecord.findUnique({
        where: {
          actorScope_operation_idempotencyKey: {
            actorScope,
            operation,
            idempotencyKey,
          },
        },
      });
      if (existing) {
        assertSameRequest(existing, reqHash, 'Idempotency-Key was reused with a different order payload.');
        return {
          response: existing.responseBody as unknown as GuestInitialOrderResponseDto,
          rawToken: null,
          rawCsrfToken: null,
          maxAgeMs: 0,
        };
      }
    }

    const now = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      if (idempotencyKey) {
        const existingInTx = await findIdempotencyRecord(tx, actorScope, operation, idempotencyKey);
        if (existingInTx) {
          assertSameRequest(existingInTx, reqHash, 'Idempotency-Key was reused with a different order payload.');
          return {
            response: existingInTx.responseBody as unknown as GuestInitialOrderResponseDto,
            rawToken: null,
            rawCsrfToken: null,
            maxAgeMs: 0,
          };
        }
      }

      await tx.$queryRaw`
        SELECT id FROM dining_sessions
        WHERE id = ${bootstrap.sessionId} AND restaurant_id = ${bootstrap.restaurantId}
        FOR UPDATE
      `;

      const session = await tx.diningSession.findUniqueOrThrow({
        where: { id: bootstrap.sessionId },
        include: { table: true },
      });

      if (session.table.qrIdentifier !== input.qrId || !session.table.active) {
        throw new ConflictException({
          error: { code: 'STALE_VISIT_CONTEXT', message: 'Table QR does not match the observed dining visit.' },
        });
      }
      if (session.status !== 'OPEN') {
        throw new ConflictException({
          error: { code: 'SESSION_NOT_OPEN', message: 'Dining session is not open for ordering.' },
        });
      }

      await this.expirePendingOrdersInTx(tx, { restaurantId: session.restaurantId, sessionId: session.id }, now);

      const pendingOrdersCount = await tx.order.count({
        where: { sessionId: session.id, decisionStatus: 'PENDING' },
      });
      if (pendingOrdersCount >= MAX_PENDING_ORDERS_PER_SESSION) {
        throw new HttpException(
          {
            error: {
              code: 'TOO_MANY_PENDING_REQUESTS',
              message: 'Too many pending orders for this table. Please wait for staff confirmation.',
            },
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      const issued = await this.sessionsService.issueProvisionalInTx(tx, {
        sessionId: session.id,
        bootstrapId: bootstrap.id,
        isReplacement: false,
        now,
      });

      const taxPolicy: TaxPolicySnapshot = {
        cgstBps: session.cgstBpsSnapshot,
        sgstBps: session.sgstBpsSnapshot,
        taxPolicyLabel: session.taxPolicyLabel,
      };

      const computed = await this.quotationService.quoteInTx(
        tx,
        session.restaurantId,
        input.items,
        taxPolicy,
        { lockMenuItems: false, checkExpectedPricingVersion: true },
      );

      const expiresAt = new Date(now.getTime() + PENDING_ORDER_TTL_MS);
      const bareOrder = await tx.order.create({
        data: {
          restaurantId: session.restaurantId,
          sessionId: session.id,
          displayNumber: generateOrderDisplayNumber(now),
          source: 'QR',
          submittedByGuestId: issued.credentialId,
          decisionStatus: 'PENDING',
          submittedAt: now,
          expiresAt,
          version: 1,
        },
      });
      for (const line of computed.lines) {
        await tx.orderItem.create({
          data: {
            restaurantId: session.restaurantId,
            orderId: bareOrder.id,
            menuItemId: line.menuItemId,
            stationId: line.stationId,
            nameSnapshot: line.menuItemName,
            variantId: line.variantId,
            variantNameSnapshot: line.variantName,
            quantity: line.quantity,
            quotedUnitPriceMinor: line.unitPriceMinor,
            pricingVersionSnapshot: line.pricingVersion,
            instructions: line.instructions,
            modifiers: {
              create: line.modifiers.map((m) => ({
                modifierOptionId: m.modifierOptionId,
                nameSnapshot: m.name,
                priceDeltaMinor: m.priceDeltaMinor,
              })),
            },
          },
        });
      }
      const createdOrder = await tx.order.findUniqueOrThrow({
        where: { id: bareOrder.id },
        include: orderInclude,
      });

      await tx.auditLog.create({
        data: {
          restaurantId: session.restaurantId,
          actorType: 'GUEST',
          actorId: issued.credentialId,
          action: 'guest.order.initial_submitted',
          targetType: 'order',
          targetId: createdOrder.id,
          requestId: requestId ?? null,
          details: {
            sessionId: session.id,
            displayNumber: createdOrder.displayNumber,
            correlationRef: issued.correlationRef,
            lineCount: computed.lines.length,
          },
        },
      });

      await this.outbox.enqueueInTx(tx, {
        restaurantId: session.restaurantId,
        eventType: 'order.submitted',
        aggregateType: 'order',
        aggregateId: createdOrder.id,
        aggregateVersion: 1,
        payload: {
          sessionId: session.id,
          source: 'QR',
          isInitial: true,
        },
        actorType: 'GUEST',
        actorId: issued.credentialId,
      });

      const orderDto = this.mapOrder(createdOrder);

      // Never store raw bearer or CSRF secrets in IdempotencyRecord
      const storedResponse: GuestInitialOrderResponseDto = {
        order: orderDto,
        credentialId: issued.credentialId,
        correlationRef: issued.correlationRef,
        expiresAt: issued.expiresAt.toISOString(),
        observedSessionId: session.id,
        csrfToken: '',
      };

      if (idempotencyKey) {
        await tx.idempotencyRecord.create({
          data: {
            actorScope,
            operation,
            idempotencyKey,
            requestHash: reqHash,
            responseStatus: 201,
            responseBody: storedResponse as unknown as Prisma.InputJsonValue,
            expiresAt: new Date(now.getTime() + 60 * 60 * 1000),
          },
        });
      }

      return {
        response: {
          ...storedResponse,
          csrfToken: issued.rawCsrfToken,
        },
        rawToken: issued.rawToken,
        rawCsrfToken: issued.rawCsrfToken,
        maxAgeMs: issued.expiresAt.getTime() - now.getTime(),
      };
    });

    return result;
  }

  async submitGuestOrder(
    guest: AuthenticatedGuestContext,
    input: GuestOrderCreateInput,
    idempotencyKey: string | undefined,
    requestId?: string,
  ): Promise<OrderDto> {
    const reqHash = hashRequest(input);
    const actorScope = `guest:${guest.credentialId}`;
    const operation = 'guest.orders.create';

    return this.prisma.$transaction(async (tx) => {
      if (idempotencyKey) {
        const existing = await findIdempotencyRecord(tx, actorScope, operation, idempotencyKey);
        if (existing) {
          assertSameRequest(existing, reqHash, 'Idempotency-Key was reused with a different order payload.');
          return existing.responseBody as unknown as OrderDto;
        }
      }

      const now = new Date();
      await tx.$queryRaw`
        SELECT id FROM dining_sessions
        WHERE id = ${guest.sessionId} AND restaurant_id = ${guest.restaurantId}
        FOR UPDATE
      `;

      const cred = await tx.guestCredential.findUnique({ where: { id: guest.credentialId } });
      if (!cred || cred.revokedAt || cred.status !== 'APPROVED' || cred.expiresAt <= now) {
        throw new UnauthorizedException({
          error: { code: 'SESSION_EXPIRED', message: 'Guest credential is no longer valid.' },
        });
      }

      const session = await tx.diningSession.findUniqueOrThrow({
        where: { id: guest.sessionId },
        include: { table: true },
      });

      if (session.id !== input.observedSessionId || session.table.qrIdentifier !== input.qrId) {
        throw new ConflictException({
          error: { code: 'STALE_VISIT_CONTEXT', message: 'Order does not match the active table visit.' },
        });
      }
      if (session.status !== 'OPEN') {
        throw new ConflictException({
          error: { code: 'SESSION_NOT_OPEN', message: 'Dining session is not open for ordering.' },
        });
      }

      await this.expirePendingOrdersInTx(tx, { restaurantId: session.restaurantId, sessionId: session.id }, now);

      const pendingCount = await tx.order.count({
        where: { sessionId: session.id, decisionStatus: 'PENDING' },
      });
      if (pendingCount >= MAX_PENDING_ORDERS_PER_SESSION) {
        throw new HttpException(
          {
            error: {
              code: 'TOO_MANY_PENDING_REQUESTS',
              message: 'Too many pending orders for this table. Please wait for staff confirmation.',
            },
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      const taxPolicy: TaxPolicySnapshot = {
        cgstBps: session.cgstBpsSnapshot,
        sgstBps: session.sgstBpsSnapshot,
        taxPolicyLabel: session.taxPolicyLabel,
      };

      const computed = await this.quotationService.quoteInTx(
        tx,
        session.restaurantId,
        input.items,
        taxPolicy,
        { lockMenuItems: false, checkExpectedPricingVersion: true },
      );

      const bareOrder = await tx.order.create({
        data: {
          restaurantId: session.restaurantId,
          sessionId: session.id,
          displayNumber: generateOrderDisplayNumber(now),
          source: 'QR',
          submittedByGuestId: guest.credentialId,
          decisionStatus: 'PENDING',
          submittedAt: now,
          expiresAt: new Date(now.getTime() + PENDING_ORDER_TTL_MS),
          version: 1,
        },
      });
      for (const line of computed.lines) {
        await tx.orderItem.create({
          data: {
            restaurantId: session.restaurantId,
            orderId: bareOrder.id,
            menuItemId: line.menuItemId,
            stationId: line.stationId,
            nameSnapshot: line.menuItemName,
            variantId: line.variantId,
            variantNameSnapshot: line.variantName,
            quantity: line.quantity,
            quotedUnitPriceMinor: line.unitPriceMinor,
            pricingVersionSnapshot: line.pricingVersion,
            instructions: line.instructions,
            modifiers: {
              create: line.modifiers.map((m) => ({
                modifierOptionId: m.modifierOptionId,
                nameSnapshot: m.name,
                priceDeltaMinor: m.priceDeltaMinor,
              })),
            },
          },
        });
      }
      const createdOrder = await tx.order.findUniqueOrThrow({
        where: { id: bareOrder.id },
        include: orderInclude,
      });

      await tx.auditLog.create({
        data: {
          restaurantId: session.restaurantId,
          actorType: 'GUEST',
          actorId: guest.credentialId,
          action: 'guest.order.submitted',
          targetType: 'order',
          targetId: createdOrder.id,
          requestId: requestId ?? null,
          details: { sessionId: session.id, displayNumber: createdOrder.displayNumber },
        },
      });

      await this.outbox.enqueueInTx(tx, {
        restaurantId: session.restaurantId,
        eventType: 'order.submitted',
        aggregateType: 'order',
        aggregateId: createdOrder.id,
        aggregateVersion: 1,
        payload: { sessionId: session.id, source: 'QR', isInitial: false },
        actorType: 'GUEST',
        actorId: guest.credentialId,
      });

      const dto = this.mapOrder(createdOrder);

      if (idempotencyKey) {
        await tx.idempotencyRecord.create({
          data: {
            actorScope,
            operation,
            idempotencyKey,
            requestHash: reqHash,
            responseStatus: 201,
            responseBody: dto as unknown as Prisma.InputJsonValue,
            expiresAt: new Date(now.getTime() + 60 * 60 * 1000),
          },
        });
      }

      return dto;
    });
  }

  /** What became of a submission whose answer the client never saw. */
  private async settleSubmissionInTx(
    tx: Prisma.TransactionClient,
    visit: { restaurantId: string; sessionId: string },
    actorScope: string,
    operation: string,
    idempotencyKey: string,
  ): Promise<OrderReconciliationDto> {
    const stored = (await settleIdempotencyKey(tx, actorScope, operation, idempotencyKey)) as
      | { id?: string; order?: { id: string } }
      | null;
    if (!stored) return { outcome: 'NOT_COMMITTED' };
    await this.expirePendingOrdersInTx(tx, visit, new Date());
    const order = await tx.order.findFirstOrThrow({
      where: { id: stored.order?.id ?? stored.id, restaurantId: visit.restaurantId, sessionId: visit.sessionId },
      include: orderInclude,
    });
    return { outcome: 'COMMITTED', order: this.mapOrder(order) };
  }

  private requireKey(idempotencyKey: string | undefined): string {
    if (idempotencyKey) return idempotencyKey;
    throw new BadRequestException({
      error: { code: 'IDEMPOTENCY_KEY_REQUIRED', message: 'Idempotency-Key is required.' },
    });
  }

  async reconcileInitialGuestOrder(
    input: GuestOrderReconcileInput,
    rawBootstrapToken: string | undefined,
    csrfHeader: string,
    ip: string,
    idempotencyKey: string | undefined,
  ): Promise<OrderReconciliationDto> {
    const bootstrap = await this.sessionsService.validateBootstrapContext(
      input.observedSessionId,
      rawBootstrapToken,
      csrfHeader,
      ip,
    );
    const key = this.requireKey(idempotencyKey);
    return this.prisma.$transaction(async (tx) => {
      const session = await tx.diningSession.findUniqueOrThrow({ where: { id: bootstrap.sessionId } });
      if (session.status === 'CLOSED') {
        throw new ConflictException({
          error: { code: 'STALE_VISIT_CONTEXT', message: 'This dining visit has ended.' },
        });
      }
      return this.settleSubmissionInTx(tx, bootstrap, `bootstrap:${bootstrap.id}`, 'guest.orders.initial', key);
    });
  }

  async reconcileGuestOrder(
    guest: AuthenticatedGuestContext,
    input: GuestOrderReconcileInput,
    idempotencyKey: string | undefined,
  ): Promise<OrderReconciliationDto> {
    if (input.observedSessionId !== guest.sessionId) {
      throw new ConflictException({
        error: { code: 'STALE_VISIT_CONTEXT', message: 'Order does not match the active table visit.' },
      });
    }
    const key = this.requireKey(idempotencyKey);
    return this.prisma.$transaction((tx) =>
      this.settleSubmissionInTx(tx, guest, `guest:${guest.credentialId}`, 'guest.orders.create', key),
    );
  }

  async reconcileStaffPosOrder(
    staff: StaffIdentityDto,
    sessionId: string,
    idempotencyKey: string | undefined,
  ): Promise<OrderReconciliationDto> {
    const key = this.requireKey(idempotencyKey);
    return this.prisma.$transaction((tx) =>
      this.settleSubmissionInTx(
        tx,
        { restaurantId: staff.restaurantId, sessionId },
        `staff:${staff.id}`,
        `staff.pos_orders.create:${sessionId}`,
        key,
      ),
    );
  }

  async getGuestOrders(guest: AuthenticatedGuestContext): Promise<GuestOrdersResponseDto> {
    const now = new Date();
    await this.prisma.$transaction((tx) =>
      this.expirePendingOrdersInTx(tx, { restaurantId: guest.restaurantId, sessionId: guest.sessionId }, now),
    );

    const orders = await this.prisma.order.findMany({
      where: {
        restaurantId: guest.restaurantId,
        sessionId: guest.sessionId,
        ...(guest.status === 'PROVISIONAL' ? { submittedByGuestId: guest.credentialId } : {}),
      },
      include: orderInclude,
      orderBy: { submittedAt: 'desc' },
    });

    return {
      orders: orders.map((o) => this.mapOrder(o)),
    };
  }

  async withdrawGuestOrder(
    guest: AuthenticatedGuestContext,
    orderId: string,
    input: GuestOrderWithdrawInput,
    idempotencyKey?: string,
    requestId?: string,
  ): Promise<OrderDto> {
    const reqHash = hashRequest({ orderId, ...input });
    const actorScope = `guest:${guest.credentialId}`;
    const operation = `guest.orders.withdraw:${orderId}`;

    return this.prisma.$transaction(async (tx) => {
      if (idempotencyKey) {
        const existing = await findIdempotencyRecord(tx, actorScope, operation, idempotencyKey);
        if (existing) {
          if (existing.requestHash !== reqHash) {
            throw new ConflictException({
              error: { code: 'IDEMPOTENCY_CONFLICT', message: 'Idempotency-Key reused with different payload.' },
            });
          }
          return existing.responseBody as unknown as OrderDto;
        }
      }

      const now = new Date();
      await tx.$queryRaw`
        SELECT id FROM dining_sessions
        WHERE id = ${guest.sessionId} AND restaurant_id = ${guest.restaurantId}
        FOR UPDATE
      `;

      const cred = await tx.guestCredential.findUnique({ where: { id: guest.credentialId } });
      if (
        !cred ||
        cred.revokedAt ||
        cred.expiresAt <= now ||
        (cred.status !== 'PROVISIONAL' && cred.status !== 'APPROVED')
      ) {
        throw new UnauthorizedException({
          error: { code: 'SESSION_EXPIRED', message: 'Guest credential is no longer valid.' },
        });
      }

      const order = await tx.order.findFirst({
        where: { id: orderId, restaurantId: guest.restaurantId, sessionId: guest.sessionId },
      });
      if (!order) {
        throw new NotFoundException({ error: { code: 'ORDER_NOT_FOUND', message: 'Order not found.' } });
      }
      if (guest.status === 'PROVISIONAL' && order.submittedByGuestId !== guest.credentialId) {
        throw new ForbiddenException({
          error: { code: 'FORBIDDEN', message: 'You may only withdraw your own pending submission.' },
        });
      }
      if (order.decisionStatus !== 'PENDING') {
        throw new ConflictException({
          error: {
            code: 'ORDER_ALREADY_DECIDED',
            message: `Order cannot be withdrawn because it is already ${order.decisionStatus.toLowerCase()}.`,
          },
        });
      }
      if (order.expiresAt && order.expiresAt <= now) {
        throw new ConflictException({
          error: { code: 'ORDER_EXPIRED', message: 'Pending order has already expired.' },
        });
      }
      if (order.version !== input.expectedVersion) {
        throw new ConflictException({
          error: { code: 'STALE_VERSION', message: 'Order was modified. Refresh and retry.' },
        });
      }

      const updated = await tx.order.update({
        where: { id: order.id },
        data: {
          decisionStatus: 'WITHDRAWN',
          decidedAt: now,
          decisionReason: 'Withdrawn by guest',
          version: { increment: 1 },
        },
        include: orderInclude,
      });

      await tx.auditLog.create({
        data: {
          restaurantId: guest.restaurantId,
          actorType: 'GUEST',
          actorId: guest.credentialId,
          action: 'guest.order.withdrawn',
          targetType: 'order',
          targetId: order.id,
          requestId: requestId ?? null,
          details: { sessionId: guest.sessionId, displayNumber: order.displayNumber },
        },
      });

      await this.outbox.enqueueInTx(tx, {
        restaurantId: guest.restaurantId,
        eventType: 'order.withdrawn',
        aggregateType: 'order',
        aggregateId: order.id,
        aggregateVersion: updated.version,
        payload: { sessionId: guest.sessionId },
        actorType: 'GUEST',
        actorId: guest.credentialId,
      });

      const dto = this.mapOrder(updated);
      if (idempotencyKey) {
        await tx.idempotencyRecord.create({
          data: {
            actorScope,
            operation,
            idempotencyKey,
            requestHash: reqHash,
            responseStatus: 200,
            responseBody: dto as unknown as Prisma.InputJsonValue,
            expiresAt: new Date(now.getTime() + 60 * 60 * 1000),
          },
        });
      }

      return dto;
    });
  }

  // -------------------------------------------------------------------------
  // Staff Menu, Order Inbox, Decision & Staff POS
  // -------------------------------------------------------------------------

  async getStaffMenu(staff: StaffIdentityDto): Promise<StaffMenuResponseDto> {
    const [restaurant, catalog] = await Promise.all([
      this.prisma.restaurant.findUniqueOrThrow({ where: { id: staff.restaurantId } }),
      this.menuService.getAdminCatalog(staff),
    ]);

    return {
      restaurantName: restaurant.name,
      categories: catalog.categories.filter((c) => c.archivedAt === null),
      items: catalog.items.filter((i) => i.archivedAt === null),
      taxPolicy: {
        demoCgstBps: restaurant.demoCgstBps,
        demoSgstBps: restaurant.demoSgstBps,
        taxPolicyLabel: restaurant.taxPolicyLabel,
      },
    };
  }

  async quoteStaffPosOrder(
    staff: StaffIdentityDto,
    sessionId: string,
    input: StaffPosQuoteRequestInput,
  ): Promise<OrderQuotationDto> {
    const session = await this.prisma.diningSession.findFirst({
      where: { id: sessionId, restaurantId: staff.restaurantId },
    });
    if (!session) {
      throw new NotFoundException({ error: { code: 'SESSION_NOT_FOUND', message: 'Dining session not found.' } });
    }
    return this.quotationService.quotePublic(staff.restaurantId, input.items, {
      cgstBps: session.cgstBpsSnapshot,
      sgstBps: session.sgstBpsSnapshot,
      taxPolicyLabel: session.taxPolicyLabel,
    });
  }

  async getStaffOrders(
    staff: StaffIdentityDto,
    filter?: { status?: OrderDecisionStatusDto; sessionId?: string },
  ): Promise<StaffOrdersResponseDto> {
    const now = new Date();
    await this.prisma.$transaction((tx) =>
      this.expirePendingOrdersInTx(
        tx,
        { restaurantId: staff.restaurantId, sessionId: filter?.sessionId },
        now,
      ),
    );

    const [orders, pendingCount] = await Promise.all([
      this.prisma.order.findMany({
        where: {
          restaurantId: staff.restaurantId,
          ...(filter?.status ? { decisionStatus: filter.status } : {}),
          ...(filter?.sessionId ? { sessionId: filter.sessionId } : {}),
        },
        include: orderInclude,
        orderBy: { submittedAt: 'desc' },
        take: 100,
      }),
      this.prisma.order.count({
        where: {
          restaurantId: staff.restaurantId,
          decisionStatus: 'PENDING',
        },
      }),
    ]);

    return {
      orders: orders.map((o) => this.mapOrder(o)),
      pendingCount,
    };
  }

  async getStaffOrderDetail(staff: StaffIdentityDto, orderId: string): Promise<OrderDto> {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, restaurantId: staff.restaurantId },
      include: orderInclude,
    });
    if (!order) {
      throw new NotFoundException({ error: { code: 'ORDER_NOT_FOUND', message: 'Order not found.' } });
    }
    return this.mapOrder(order);
  }

  async acceptStaffOrder(
    staff: StaffIdentityDto,
    orderId: string,
    input: StaffOrderAcceptInput,
    idempotencyKey?: string,
    requestId?: string,
  ): Promise<OrderDto> {
    const reqHash = hashRequest({ orderId, ...input });
    const actorScope = `staff:${staff.id}`;
    const operation = `staff.orders.accept:${orderId}`;

    return this.prisma.$transaction(async (tx) => {
      if (idempotencyKey) {
        const existing = await findIdempotencyRecord(tx, actorScope, operation, idempotencyKey);
        if (existing) {
          if (existing.requestHash !== reqHash) {
            throw new ConflictException({
              error: { code: 'IDEMPOTENCY_CONFLICT', message: 'Idempotency-Key reused with different payload.' },
            });
          }
          return existing.responseBody as unknown as OrderDto;
        }
      }

      const now = new Date();
      await this.acceptanceService.acceptPendingOrderInTx(tx, {
        staff,
        orderId,
        expectedVersion: input.expectedVersion,
        verifyGuestCredentialId: input.verifyGuestCredentialId,
        correlationRef: input.correlationRef,
        requestId,
        now,
      });

      const updated = await tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: orderInclude,
      });

      const dto = this.mapOrder(updated);
      if (idempotencyKey) {
        await tx.idempotencyRecord.create({
          data: {
            actorScope,
            operation,
            idempotencyKey,
            requestHash: reqHash,
            responseStatus: 200,
            responseBody: dto as unknown as Prisma.InputJsonValue,
            expiresAt: new Date(now.getTime() + 60 * 60 * 1000),
          },
        });
      }

      return dto;
    });
  }

  async rejectStaffOrder(
    staff: StaffIdentityDto,
    orderId: string,
    input: StaffOrderRejectInput,
    idempotencyKey?: string,
    requestId?: string,
  ): Promise<OrderDto> {
    const reqHash = hashRequest({ orderId, ...input });
    const actorScope = `staff:${staff.id}`;
    const operation = `staff.orders.reject:${orderId}`;

    return this.prisma.$transaction(async (tx) => {
      if (idempotencyKey) {
        const existing = await findIdempotencyRecord(tx, actorScope, operation, idempotencyKey);
        if (existing) {
          if (existing.requestHash !== reqHash) {
            throw new ConflictException({
              error: { code: 'IDEMPOTENCY_CONFLICT', message: 'Idempotency-Key reused with different payload.' },
            });
          }
          return existing.responseBody as unknown as OrderDto;
        }
      }

      const orderMeta = await tx.order.findFirst({
        where: { id: orderId, restaurantId: staff.restaurantId },
        select: { id: true, sessionId: true },
      });
      if (!orderMeta) {
        throw new NotFoundException({ error: { code: 'ORDER_NOT_FOUND', message: 'Order not found.' } });
      }

      await tx.$queryRaw`
        SELECT id FROM dining_sessions
        WHERE id = ${orderMeta.sessionId} AND restaurant_id = ${staff.restaurantId}
        FOR UPDATE
      `;

      const now = new Date();
      const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });

      if (order.decisionStatus !== 'PENDING') {
        throw new ConflictException({
          error: {
            code: 'ORDER_ALREADY_DECIDED',
            message: `Order is already ${order.decisionStatus.toLowerCase()}.`,
          },
        });
      }
      if (order.version !== input.expectedVersion) {
        throw new ConflictException({
          error: { code: 'STALE_VERSION', message: 'Order was modified by another action. Refresh and retry.' },
        });
      }

      const updated = await tx.order.update({
        where: { id: order.id },
        data: {
          decisionStatus: 'REJECTED',
          decidedByUserId: staff.id,
          decidedAt: now,
          decisionReason: input.reason,
          version: { increment: 1 },
        },
        include: orderInclude,
      });

      await tx.auditLog.create({
        data: {
          restaurantId: staff.restaurantId,
          actorType: 'STAFF',
          actorId: staff.id,
          action: 'staff.order.rejected',
          targetType: 'order',
          targetId: order.id,
          requestId: requestId ?? null,
          details: { sessionId: order.sessionId, displayNumber: order.displayNumber, reason: input.reason },
        },
      });

      await this.outbox.enqueueInTx(tx, {
        restaurantId: staff.restaurantId,
        eventType: 'order.rejected',
        aggregateType: 'order',
        aggregateId: order.id,
        aggregateVersion: updated.version,
        payload: { sessionId: order.sessionId },
        actorType: 'STAFF',
        actorId: staff.id,
      });

      const dto = this.mapOrder(updated);
      if (idempotencyKey) {
        await tx.idempotencyRecord.create({
          data: {
            actorScope,
            operation,
            idempotencyKey,
            requestHash: reqHash,
            responseStatus: 200,
            responseBody: dto as unknown as Prisma.InputJsonValue,
            expiresAt: new Date(now.getTime() + 60 * 60 * 1000),
          },
        });
      }

      return dto;
    });
  }

  async createStaffPosOrder(
    staff: StaffIdentityDto,
    sessionId: string,
    input: StaffPosOrderCreateInput,
    idempotencyKey?: string,
    requestId?: string,
  ): Promise<OrderDto> {
    const reqHash = hashRequest({ sessionId, ...input });
    const actorScope = `staff:${staff.id}`;
    const operation = `staff.pos_orders.create:${sessionId}`;

    return this.prisma.$transaction(async (tx) => {
      if (idempotencyKey) {
        const existing = await findIdempotencyRecord(tx, actorScope, operation, idempotencyKey);
        if (existing) {
          assertSameRequest(existing, reqHash, 'Idempotency-Key reused with different payload.');
          return existing.responseBody as unknown as OrderDto;
        }
      }

      const now = new Date();
      const created = await this.acceptanceService.createAndAcceptPosOrderInTx(tx, {
        staff,
        sessionId,
        items: input.items,
        requestId,
        now,
      });

      const order = await tx.order.findUniqueOrThrow({
        where: { id: created.orderId },
        include: orderInclude,
      });

      const dto = this.mapOrder(order);
      if (idempotencyKey) {
        await tx.idempotencyRecord.create({
          data: {
            actorScope,
            operation,
            idempotencyKey,
            requestHash: reqHash,
            responseStatus: 201,
            responseBody: dto as unknown as Prisma.InputJsonValue,
            expiresAt: new Date(now.getTime() + 60 * 60 * 1000),
          },
        });
      }

      return dto;
    });
  }

  async cancelOrderItem(
    staff: StaffIdentityDto,
    orderItemId: string,
    input: CancelOrderItemInput,
    idempotencyKey?: string,
    requestId?: string,
  ): Promise<CancelOrderItemResponseDto> {
    const reqHash = hashRequest({ orderItemId, ...input });
    const actorScope = `staff:${staff.id}`;
    const operation = `staff.order_items.cancel:${orderItemId}`;

    const result = await this.prisma.$transaction(async (tx) => {
      const scopeItem = await tx.orderItem.findFirst({
        where: { id: orderItemId, restaurantId: staff.restaurantId },
        include: {
          order: { select: { id: true, sessionId: true, decisionStatus: true } },
        },
      });
      if (!scopeItem) {
        throw new NotFoundException({
          error: { code: 'ORDER_ITEM_NOT_FOUND', message: 'Order item not found in your restaurant.' },
        });
      }

      if (idempotencyKey) {
        const existing = await findIdempotencyRecord(tx, actorScope, operation, idempotencyKey);
        if (existing) {
          if (existing.requestHash !== reqHash) {
            throw new ConflictException({
              error: { code: 'IDEMPOTENCY_CONFLICT', message: 'Idempotency-Key reused with different payload.' },
            });
          }
          return existing.responseBody as unknown as CancelOrderItemResponseDto;
        }
      }

      await tx.$queryRaw`
        SELECT id FROM dining_sessions
        WHERE id = ${scopeItem.order.sessionId} AND restaurant_id = ${staff.restaurantId}
        FOR UPDATE
      `;
      await tx.$queryRaw`
        SELECT id FROM kitchen_tasks
        WHERE order_item_id = ${scopeItem.id} AND restaurant_id = ${staff.restaurantId}
        FOR UPDATE
      `;
      await tx.$queryRaw`
        SELECT id FROM bills
        WHERE session_id = ${scopeItem.order.sessionId} AND restaurant_id = ${staff.restaurantId}
        FOR UPDATE
      `;

      const item = await tx.orderItem.findUniqueOrThrow({
        where: { id: scopeItem.id },
        include: {
          order: true,
          kitchenTask: true,
          billItem: { include: { adjustment: true } },
        },
      });
      const session = await tx.diningSession.findUniqueOrThrow({ where: { id: item.order.sessionId } });
      const bill = await tx.bill.findUniqueOrThrow({ where: { sessionId: session.id } });

      if (item.order.decisionStatus !== 'ACCEPTED' || !item.kitchenTask || !item.billItem) {
        throw new ConflictException({
          error: { code: 'ORDER_NOT_ACCEPTED', message: 'Only accepted order lines can be cancelled.' },
        });
      }
      if (session.status === 'CLOSED') {
        throw new ConflictException({
          error: { code: 'SESSION_CLOSED', message: 'Cannot cancel items on a closed session.' },
        });
      }
      if (bill.status !== 'DRAFT') {
        throw new ConflictException({
          error: { code: 'BILL_NOT_DRAFT', message: `Bill is ${bill.status.toLowerCase()}. Reopen before cancelling items.` },
        });
      }
      if (item.kitchenTask.servedAt !== null) {
        throw new ConflictException({
          error: { code: 'ALREADY_SERVED', message: 'Served items cannot be cancelled. Use a served-charge waiver instead.' },
        });
      }
      if (item.kitchenTask.status === 'CANCELLED' || item.cancelledAt !== null || item.billItem.voidedAt !== null || item.billItem.adjustment) {
        throw new ConflictException({
          error: { code: 'ALREADY_CANCELLED', message: 'Order line has already been cancelled or adjusted.' },
        });
      }

      const taskStatus = item.kitchenTask.status;
      if (taskStatus === 'QUEUED') {
        if (
          !staff.permissions.includes(PERMISSIONS.ORDERS_CANCEL_QUEUED) &&
          !staff.permissions.includes(PERMISSIONS.EXCEPTIONS_RESOLVE_PREP)
        ) {
          throw new ForbiddenException({
            error: { code: 'FORBIDDEN', message: 'Missing permission to cancel queued order lines.' },
          });
        }
      } else if (taskStatus === 'PREPARING' || taskStatus === 'READY') {
        if (!staff.permissions.includes(PERMISSIONS.EXCEPTIONS_RESOLVE_PREP)) {
          throw new ForbiddenException({
            error: {
              code: 'MANAGER_AUTHORITY_REQUIRED',
              message: `Item is already ${taskStatus.toLowerCase()}. Manager authorization is required.`,
            },
          });
        }
      }

      if (item.kitchenTask.version !== input.expectedVersion) {
        throw new ConflictException({
          error: {
            code: taskStatus !== 'QUEUED' ? 'ALREADY_PREPARING' : 'STALE_VERSION',
            message: 'Kitchen task was modified. Refresh and retry.',
          },
        });
      }

      const now = new Date();
      const adjustmentType = taskStatus === 'QUEUED' ? 'PRE_PREP_CANCEL' : 'POST_PREP_WAIVER';

      await tx.orderItem.update({
        where: { id: item.id },
        data: {
          cancelledAt: now,
          cancelledByUserId: staff.id,
          cancelReason: input.reason,
        },
      });

      const updatedTask = await tx.kitchenTask.update({
        where: { id: item.kitchenTask.id },
        data: {
          status: 'CANCELLED',
          isBlocked: false,
          cancelledAt: now,
          cancelledByUserId: staff.id,
          version: { increment: 1 },
        },
      });

      await tx.billItem.update({
        where: { id: item.billItem.id },
        data: {
          voidedAt: now,
          voidedByUserId: staff.id,
          voidReason: input.reason,
        },
      });

      const adj = await tx.billAdjustment.create({
        data: {
          restaurantId: staff.restaurantId,
          billId: bill.id,
          billItemId: item.billItem.id,
          adjustmentType,
          amountMinor: item.billItem.lineAmountMinor,
          reason: input.reason,
          adjustedByUserId: staff.id,
          createdAt: now,
        },
      });

      if (taskStatus === 'PREPARING' || taskStatus === 'READY') {
        await tx.exceptionRecord.create({
          data: {
            restaurantId: staff.restaurantId,
            sessionId: session.id,
            resourceType: 'order_item',
            resourceId: item.id,
            exceptionType: 'POST_PREP_CANCELLATION',
            status: 'RESOLVED',
            reason: input.reason,
            reportedByUserId: staff.id,
            reportedAt: now,
            resolvedByUserId: staff.id,
            resolvedAt: now,
            outcome: `CANCELLED_${taskStatus}`,
            detailsJson: {
              kitchenTaskId: updatedTask.id,
              billAdjustmentId: adj.id,
              amountMinor: adj.amountMinor.toString(),
            },
          },
        });
      }

      if (item.kitchenTask.isBlocked) {
        await tx.exceptionRecord.updateMany({
          where: {
            restaurantId: staff.restaurantId,
            resourceType: 'kitchen_task',
            resourceId: item.kitchenTask.id,
            exceptionType: 'BLOCKED_PREPARATION',
            status: 'OPEN',
          },
          data: {
            status: 'RESOLVED',
            resolvedByUserId: staff.id,
            resolvedAt: now,
            outcome: `CANCELLED: ${input.reason}`,
          },
        });
      }

      const allBillItems = await tx.billItem.findMany({
        where: { billId: bill.id },
        select: { lineAmountMinor: true },
      });
      const allAdjustments = await tx.billAdjustment.findMany({
        where: { billId: bill.id },
        select: { amountMinor: true },
      });

      let totalAdjMinor = 0n;
      for (const a of allAdjustments) totalAdjMinor += a.amountMinor;

      const financials = computeBillFinancials({
        lineAmountsMinor: allBillItems.map((bi) => bi.lineAmountMinor),
        adjustmentMinor: totalAdjMinor,
        cgstBps: session.cgstBpsSnapshot,
        sgstBps: session.sgstBpsSnapshot,
      });

      const updatedBill = await tx.bill.update({
        where: { id: bill.id },
        data: {
          subtotalMinor: financials.subtotalMinor,
          adjustmentMinor: financials.adjustmentMinor,
          cgstMinor: financials.cgstMinor,
          sgstMinor: financials.sgstMinor,
          totalMinor: financials.totalMinor,
          version: { increment: 1 },
        },
      });

      await tx.auditLog.create({
        data: {
          restaurantId: staff.restaurantId,
          actorType: 'STAFF',
          actorId: staff.id,
          action: 'order_item.cancelled',
          targetType: 'order_item',
          targetId: item.id,
          requestId: requestId ?? null,
          details: {
            sessionId: session.id,
            billId: bill.id,
            previousTaskStatus: taskStatus,
            adjustmentType,
            adjustmentAmountMinor: adj.amountMinor.toString(),
            billTotalMinor: updatedBill.totalMinor.toString(),
            reason: input.reason,
          },
        },
      });

      await this.outbox.enqueueInTx(tx, {
        restaurantId: staff.restaurantId,
        eventType: 'kitchen.task.cancelled',
        aggregateType: 'KitchenTask',
        aggregateId: updatedTask.id,
        aggregateVersion: updatedTask.version,
        payload: {
          taskId: updatedTask.id,
          orderItemId: item.id,
          stationId: updatedTask.stationId,
          sessionId: session.id,
          billId: bill.id,
        },
        actorType: 'STAFF',
        actorId: staff.id,
      });

      await this.outbox.enqueueInTx(tx, {
        restaurantId: staff.restaurantId,
        eventType: 'bill.adjusted',
        aggregateType: 'Bill',
        aggregateId: updatedBill.id,
        aggregateVersion: updatedBill.version,
        payload: {
          billId: updatedBill.id,
          sessionId: session.id,
          adjustmentId: adj.id,
        },
        actorType: 'STAFF',
        actorId: staff.id,
      });

      const res: CancelOrderItemResponseDto = {
        orderItemId: item.id,
        orderId: item.orderId,
        sessionId: session.id,
        billId: updatedBill.id,
        kitchenTaskStatus: 'CANCELLED',
        kitchenTaskVersion: updatedTask.version,
        adjustmentId: adj.id,
        adjustmentType,
        adjustmentAmountMinor: adj.amountMinor.toString(),
        billTotalMinor: updatedBill.totalMinor.toString(),
        billVersion: updatedBill.version,
      };

      if (idempotencyKey) {
        await tx.idempotencyRecord.create({
          data: {
            actorScope,
            operation,
            idempotencyKey,
            requestHash: reqHash,
            responseStatus: 200,
            responseBody: res as unknown as Prisma.InputJsonValue,
            expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
          },
        });
      }

      return res;
    });

    return result;
  }
}
