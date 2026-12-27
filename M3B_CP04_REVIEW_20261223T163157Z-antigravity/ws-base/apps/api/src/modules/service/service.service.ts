import { createHash } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type {
  CreateServiceRequestInput,
  DismissServiceRequestInput,
  ReadyItemDto,
  ReadyItemsResponseDto,
  ServeReadyItemInput,
  ServiceRequestActionInput,
  ServiceRequestDto,
  ServiceRequestsResponseDto,
  ServiceRequestStatusDto,
  StaffIdentityDto,
} from '@dineflow/contracts';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { AuthenticatedGuestContext } from '../auth/decorators/decorators.js';
import { OutboxDispatcherService } from '../outbox/outbox.dispatcher.js';
import { OutboxService } from '../outbox/outbox.service.js';

@Injectable()
export class ServiceService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
    @Inject(OutboxDispatcherService) private readonly outboxDispatcher: OutboxDispatcherService,
  ) {}

  private mapServiceRequestDto(r: {
    id: string;
    restaurantId: string;
    sessionId: string;
    requestType: ServiceRequestDto['requestType'];
    status: ServiceRequestDto['status'];
    notes: string | null;
    createdAt: Date;
    acknowledgedAt: Date | null;
    completedAt: Date | null;
    dismissedAt: Date | null;
    dismissReason: string | null;
    version: number;
    session: {
      table: {
        id: string;
        tableNumber: string;
        area: { name: string };
      };
      waiterAssignments: Array<{ waiter: { name: string } }>;
    };
  }): ServiceRequestDto {
    return {
      id: r.id,
      restaurantId: r.restaurantId,
      sessionId: r.sessionId,
      tableId: r.session.table.id,
      tableNumber: r.session.table.tableNumber,
      areaName: r.session.table.area.name,
      requestType: r.requestType,
      status: r.status,
      notes: r.notes,
      primaryWaiterName: r.session.waiterAssignments[0]?.waiter.name ?? null,
      createdAt: r.createdAt.toISOString(),
      acknowledgedAt: r.acknowledgedAt ? r.acknowledgedAt.toISOString() : null,
      completedAt: r.completedAt ? r.completedAt.toISOString() : null,
      dismissedAt: r.dismissedAt ? r.dismissedAt.toISOString() : null,
      dismissReason: r.dismissReason,
      version: r.version,
    };
  }

  async listReadyItems(staff: StaffIdentityDto): Promise<ReadyItemsResponseDto> {
    const tasks = await this.prisma.kitchenTask.findMany({
      where: {
        restaurantId: staff.restaurantId,
        status: 'READY',
        servedAt: null,
        isBlocked: false,
        orderItem: {
          order: {
            session: { status: { in: ['OPEN', 'CLOSING'] } },
          },
        },
      },
      include: {
        station: { select: { name: true } },
        orderItem: {
          include: {
            modifiers: { select: { nameSnapshot: true }, orderBy: { id: 'asc' } },
            order: {
              select: {
                id: true,
                sessionId: true,
                displayNumber: true,
                session: {
                  select: {
                    table: {
                      select: {
                        id: true,
                        tableNumber: true,
                        area: { select: { name: true } },
                      },
                    },
                    waiterAssignments: {
                      where: { endedAt: null },
                      select: { waiter: { select: { name: true } } },
                      take: 1,
                    },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: [{ readyAt: 'asc' }, { id: 'asc' }],
    });

    const items: ReadyItemDto[] = tasks.map((t) => ({
      id: t.id,
      restaurantId: t.restaurantId,
      sessionId: t.orderItem.order.sessionId,
      orderId: t.orderItem.order.id,
      orderDisplayNumber: t.orderItem.order.displayNumber,
      orderItemId: t.orderItem.id,
      tableId: t.orderItem.order.session.table.id,
      tableNumber: t.orderItem.order.session.table.tableNumber,
      areaName: t.orderItem.order.session.table.area.name,
      stationId: t.stationId,
      stationName: t.station.name,
      dishName: t.orderItem.nameSnapshot,
      variantName: t.orderItem.variantNameSnapshot,
      modifiers: t.orderItem.modifiers.map((m) => m.nameSnapshot),
      quantity: t.orderItem.quantity,
      instructions: t.orderItem.instructions,
      readyAt: (t.readyAt ?? t.updatedAt).toISOString(),
      primaryWaiterName: t.orderItem.order.session.waiterAssignments[0]?.waiter.name ?? null,
      version: t.version,
    }));

    return { items };
  }

  async serveReadyItem(
    staff: StaffIdentityDto,
    taskId: string,
    input: ServeReadyItemInput,
  ): Promise<{ id: string; servedAt: string; version: number }> {
    const result = await this.prisma.$transaction(async (tx) => {
      const initial = await tx.kitchenTask.findFirst({
        where: { id: taskId, restaurantId: staff.restaurantId },
        include: { orderItem: { select: { order: { select: { sessionId: true } } } } },
      });
      if (!initial) {
        throw new NotFoundException({
          error: { code: 'TASK_NOT_FOUND', message: 'Ready item not found.' },
        });
      }

      // Consistent lock order: DiningSession -> KitchenTask
      await tx.$queryRaw`SELECT id FROM dining_sessions WHERE id = ${initial.orderItem.order.sessionId} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM kitchen_tasks WHERE id = ${initial.id} FOR UPDATE`;

      const task = await tx.kitchenTask.findUniqueOrThrow({
        where: { id: initial.id },
        include: {
          orderItem: {
            select: {
              order: {
                select: {
                  sessionId: true,
                  session: { select: { status: true } },
                },
              },
            },
          },
        },
      });

      if (task.orderItem.order.session.status === 'CLOSED') {
        throw new ConflictException({
          error: { code: 'SESSION_NOT_OPEN', message: 'Dining session is already closed.' },
        });
      }
      if (task.isBlocked) {
        throw new ConflictException({
          error: { code: 'TASK_BLOCKED', message: 'Kitchen task is currently blocked.' },
        });
      }
      if (task.servedAt !== null) {
        throw new ConflictException({
          error: { code: 'ALREADY_SERVED', message: 'This item has already been marked served.' },
        });
      }
      if (task.version !== input.expectedVersion) {
        throw new ConflictException({
          error: { code: 'STALE_VERSION', message: 'Ready item has been updated. Please refresh.' },
        });
      }
      if (task.status !== 'READY') {
        throw new ConflictException({
          error: { code: 'INVALID_TRANSITION', message: `Cannot serve item in status ${task.status}.` },
        });
      }

      const now = new Date();
      const nextVersion = task.version + 1;
      await tx.kitchenTask.update({
        where: { id: task.id },
        data: {
          servedAt: now,
          servedByUserId: staff.id,
          version: nextVersion,
        },
      });

      await tx.auditLog.create({
        data: {
          restaurantId: staff.restaurantId,
          actorType: 'STAFF',
          actorId: staff.id,
          action: 'kitchen.task.served',
          targetType: 'kitchen_task',
          targetId: task.id,
          details: {
            sessionId: task.orderItem.order.sessionId,
            stationId: task.stationId,
            version: nextVersion,
          },
        },
      });

      await this.outbox.enqueueInTx(tx, {
        restaurantId: staff.restaurantId,
        eventType: 'kitchen.task.served',
        aggregateType: 'KitchenTask',
        aggregateId: task.id,
        aggregateVersion: nextVersion,
        payload: {
          taskId: task.id,
          stationId: task.stationId,
          sessionId: task.orderItem.order.sessionId,
          version: nextVersion,
        },
        actorType: 'STAFF',
        actorId: staff.id,
      });

      return { id: task.id, servedAt: now.toISOString(), version: nextVersion };
    });

    this.outboxDispatcher.triggerDispatch();
    return result;
  }

  async listGuestRequests(guest: AuthenticatedGuestContext): Promise<ServiceRequestsResponseDto> {
    const cred = await this.prisma.guestCredential.findUnique({
      where: { id: guest.credentialId },
      include: { session: { select: { status: true } } },
    });
    if (
      !cred ||
      cred.restaurantId !== guest.restaurantId ||
      cred.sessionId !== guest.sessionId ||
      cred.status !== 'APPROVED' ||
      cred.revokedAt !== null ||
      cred.expiresAt <= new Date() ||
      cred.session.status === 'CLOSED'
    ) {
      throw new UnauthorizedException({
        error: { code: 'SESSION_EXPIRED', message: 'Guest authorization is no longer active.' },
      });
    }

    const rows = await this.prisma.serviceRequest.findMany({
      where: { restaurantId: guest.restaurantId, sessionId: guest.sessionId },
      include: {
        session: {
          select: {
            table: { select: { id: true, tableNumber: true, area: { select: { name: true } } } },
            waiterAssignments: {
              where: { endedAt: null },
              select: { waiter: { select: { name: true } } },
              take: 1,
            },
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });

    return {
      requests: rows.map((r) => this.mapServiceRequestDto(r)),
      sessionStatus: cred.session.status,
    };
  }

  async createGuestRequest(
    guest: AuthenticatedGuestContext,
    input: CreateServiceRequestInput,
    idempotencyKey?: string,
  ): Promise<ServiceRequestDto> {
    if (!idempotencyKey || idempotencyKey.trim().length < 8) {
      throw new BadRequestException({
        error: { code: 'IDEMPOTENCY_KEY_REQUIRED', message: 'A valid Idempotency-Key header is required.' },
      });
    }
    const actorScope = `guest:${guest.credentialId}`;
    const operation = 'guest.service.request';
    const requestHash = createHash('sha256')
      .update(
        JSON.stringify({
          sessionId: guest.sessionId,
          requestType: input.requestType,
          notes: input.notes ?? null,
        }),
      )
      .digest('hex');

    const created = await this.prisma.$transaction(async (tx) => {
      // Consistent lock order: DiningSession -> GuestCredential
      await tx.$queryRaw`SELECT id FROM dining_sessions WHERE id = ${guest.sessionId} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM guest_credentials WHERE id = ${guest.credentialId} FOR UPDATE`;

      const cred = await tx.guestCredential.findUnique({
        where: { id: guest.credentialId },
        include: { session: true },
      });
      if (
        !cred ||
        cred.restaurantId !== guest.restaurantId ||
        cred.sessionId !== guest.sessionId ||
        cred.status !== 'APPROVED' ||
        cred.revokedAt !== null ||
        cred.expiresAt <= new Date()
      ) {
        throw new UnauthorizedException({
          error: { code: 'SESSION_EXPIRED', message: 'Guest authorization is no longer active.' },
        });
      }

      const existingIdemp = await tx.idempotencyRecord.findUnique({
        where: {
          actorScope_operation_idempotencyKey: {
            actorScope,
            operation,
            idempotencyKey,
          },
        },
      });
      if (existingIdemp) {
        if (existingIdemp.requestHash !== requestHash) {
          throw new ConflictException({
            error: { code: 'IDEMPOTENCY_CONFLICT', message: 'Idempotency-Key reused with different request.' },
          });
        }
        return existingIdemp.responseBody as unknown as ServiceRequestDto;
      }

      if (cred.session.status !== 'OPEN') {
        throw new ConflictException({
          error: {
            code: 'SESSION_NOT_OPEN',
            message:
              cred.session.status === 'CLOSING'
                ? 'Checkout has already started for this table.'
                : 'Dining session is closed.',
          },
        });
      }

      if (input.requestType === 'BILL') {
        const bill = await tx.bill.findUnique({
          where: { sessionId: guest.sessionId },
          select: {
            restaurantId: true,
            status: true,
            totalMinor: true,
            items: {
              where: { restaurantId: guest.restaurantId, voidedAt: null },
              select: {
                quantity: true,
                unitPriceMinor: true,
                lineAmountMinor: true,
                orderItem: {
                  select: {
                    quantity: true,
                    acceptedUnitPriceMinor: true,
                    acceptedLineAmountMinor: true,
                    cancelledAt: true,
                    order: {
                      select: {
                        restaurantId: true,
                        sessionId: true,
                        decisionStatus: true,
                      },
                    },
                  },
                },
              },
            },
          },
        });

        if (!bill || bill.restaurantId !== guest.restaurantId) {
          throw new ConflictException({
            error: { code: 'BILL_NOT_FOUND', message: 'No bill is available for this visit.' },
          });
        }
        if (bill.status !== 'DRAFT') {
          throw new ConflictException({
            error: { code: 'BILL_NOT_DRAFT', message: 'This bill is not available for normal checkout.' },
          });
        }

        const hasChargeableAcceptedItem = bill.items.some(
          (item) =>
            item.quantity > 0 &&
            item.unitPriceMinor > 0n &&
            item.lineAmountMinor > 0n &&
            item.orderItem.quantity === item.quantity &&
            item.orderItem.acceptedUnitPriceMinor === item.unitPriceMinor &&
            item.orderItem.acceptedLineAmountMinor === item.lineAmountMinor &&
            item.orderItem.cancelledAt === null &&
            item.orderItem.order.restaurantId === guest.restaurantId &&
            item.orderItem.order.sessionId === guest.sessionId &&
            item.orderItem.order.decisionStatus === 'ACCEPTED',
        );

        if (!hasChargeableAcceptedItem || bill.totalMinor <= 0n) {
          throw new ConflictException({
            error: {
              code: 'EMPTY_OR_ZERO_TOTAL_BILL',
              message: 'Your bill has no accepted items yet. You can continue ordering.',
            },
          });
        }
      }

      const duplicate = await tx.serviceRequest.findFirst({
        where: {
          sessionId: guest.sessionId,
          requestType: input.requestType,
          status: { in: ['OPEN', 'ACKNOWLEDGED'] },
        },
      });
      if (duplicate) {
        throw new ConflictException({
          error: {
            code: 'DUPLICATE_REQUEST',
            message: `A ${input.requestType.toLowerCase()} request is already active for your table.`,
          },
        });
      }

      const totalCount = await tx.serviceRequest.count({
        where: { sessionId: guest.sessionId },
      });
      if (totalCount >= 30) {
        throw new ConflictException({
          error: { code: 'REQUEST_LIMIT_REACHED', message: 'Service request limit reached for this visit.' },
        });
      }

      const now = new Date();
      let inserted;
      try {
        inserted = await tx.serviceRequest.create({
          data: {
            restaurantId: guest.restaurantId,
            sessionId: guest.sessionId,
            requestType: input.requestType,
            status: 'OPEN',
            notes: input.notes ?? null,
            requestedByGuestId: guest.credentialId,
          },
          include: {
            session: {
              select: {
                table: { select: { id: true, tableNumber: true, area: { select: { name: true } } } },
                waiterAssignments: {
                  where: { endedAt: null },
                  select: { waiter: { select: { name: true } } },
                  take: 1,
                },
              },
            },
          },
        });
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          throw new ConflictException({
            error: {
              code: 'DUPLICATE_REQUEST',
              message: `A ${input.requestType.toLowerCase()} request is already active for your table.`,
            },
          });
        }
        throw err;
      }

      if (input.requestType === 'BILL') {
        const nextSessionVersion = cred.session.version + 1;
        await tx.diningSession.update({
          where: { id: cred.session.id },
          data: {
            status: 'CLOSING',
            checkoutStartedAt: now,
            version: nextSessionVersion,
          },
        });
        await tx.auditLog.create({
          data: {
            restaurantId: guest.restaurantId,
            actorType: 'GUEST',
            actorId: guest.credentialId,
            action: 'session.closing',
            targetType: 'dining_session',
            targetId: cred.session.id,
            details: {
              trigger: 'BILL_SERVICE_REQUEST',
              serviceRequestId: inserted.id,
              version: nextSessionVersion,
            },
          },
        });
        await this.outbox.enqueueInTx(tx, {
          restaurantId: guest.restaurantId,
          eventType: 'session.closing',
          aggregateType: 'DiningSession',
          aggregateId: cred.session.id,
          aggregateVersion: nextSessionVersion,
          payload: {
            sessionId: cred.session.id,
            tableId: cred.session.tableId,
            version: nextSessionVersion,
          },
          actorType: 'GUEST',
          actorId: guest.credentialId,
        });
      }

      const dto = this.mapServiceRequestDto(inserted);

      await tx.auditLog.create({
        data: {
          restaurantId: guest.restaurantId,
          actorType: 'GUEST',
          actorId: guest.credentialId,
          action: 'service.requested',
          targetType: 'service_request',
          targetId: inserted.id,
          details: {
            sessionId: guest.sessionId,
            requestType: input.requestType,
            version: inserted.version,
          },
        },
      });

      await this.outbox.enqueueInTx(tx, {
        restaurantId: guest.restaurantId,
        eventType: 'service.requested',
        aggregateType: 'ServiceRequest',
        aggregateId: inserted.id,
        aggregateVersion: inserted.version,
        payload: {
          requestId: inserted.id,
          sessionId: guest.sessionId,
          requestType: input.requestType,
          version: inserted.version,
        },
        actorType: 'GUEST',
        actorId: guest.credentialId,
      });

      await tx.idempotencyRecord.create({
        data: {
          actorScope,
          operation,
          idempotencyKey,
          requestHash,
          responseStatus: 201,
          responseBody: dto as unknown as Prisma.InputJsonValue,
          expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
        },
      });

      return dto;
    });

    this.outboxDispatcher.triggerDispatch();
    return created;
  }

  async listStaffRequests(staff: StaffIdentityDto, statusFilter?: string): Promise<ServiceRequestsResponseDto> {
    const allowedStatuses: ServiceRequestStatusDto[] = ['OPEN', 'ACKNOWLEDGED', 'COMPLETED', 'DISMISSED'];
    const whereStatus =
      statusFilter && allowedStatuses.includes(statusFilter as ServiceRequestStatusDto)
        ? (statusFilter as ServiceRequestStatusDto)
        : undefined;

    const rows = await this.prisma.serviceRequest.findMany({
      where: {
        restaurantId: staff.restaurantId,
        ...(whereStatus ? { status: whereStatus } : {}),
        session: { status: { in: ['OPEN', 'CLOSING'] } },
      },
      include: {
        session: {
          select: {
            table: { select: { id: true, tableNumber: true, area: { select: { name: true } } } },
            waiterAssignments: {
              where: { endedAt: null },
              select: { waiter: { select: { name: true } } },
              take: 1,
            },
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });

    return {
      requests: rows.map((r) => this.mapServiceRequestDto(r)),
    };
  }

  private async transitionStaffRequest(
    staff: StaffIdentityDto,
    requestId: string,
    expectedVersion: number,
    targetStatus: 'ACKNOWLEDGED' | 'COMPLETED' | 'DISMISSED',
    reason?: string,
  ): Promise<ServiceRequestDto> {
    const dto = await this.prisma.$transaction(async (tx) => {
      const initial = await tx.serviceRequest.findFirst({
        where: { id: requestId, restaurantId: staff.restaurantId },
      });
      if (!initial) {
        throw new NotFoundException({
          error: { code: 'SERVICE_REQUEST_NOT_FOUND', message: 'Service request not found.' },
        });
      }

      // Consistent lock order: DiningSession -> ServiceRequest
      await tx.$queryRaw`SELECT id FROM dining_sessions WHERE id = ${initial.sessionId} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM service_requests WHERE id = ${initial.id} FOR UPDATE`;

      const req = await tx.serviceRequest.findUniqueOrThrow({
        where: { id: initial.id },
        include: { session: true },
      });

      if (req.session.status === 'CLOSED') {
        throw new ConflictException({
          error: { code: 'SESSION_NOT_OPEN', message: 'Dining session is already closed.' },
        });
      }
      if (req.version !== expectedVersion) {
        throw new ConflictException({
          error: { code: 'STALE_VERSION', message: 'Service request has been updated. Please refresh.' },
        });
      }

      if (req.requestType === 'BILL' && (targetStatus === 'COMPLETED' || targetStatus === 'DISMISSED')) {
        throw new ConflictException({
          error: {
            code: 'BILL_CHECKOUT_REQUIRED',
            message: 'Bill requests cannot be completed or dismissed via generic service actions; cashier begin-checkout is required.',
          },
        });
      }

      if (targetStatus === 'ACKNOWLEDGED' && req.status !== 'OPEN') {
        throw new ConflictException({
          error: { code: 'INVALID_TRANSITION', message: `Cannot acknowledge request in status ${req.status}.` },
        });
      }
      if ((targetStatus === 'COMPLETED' || targetStatus === 'DISMISSED') && !['OPEN', 'ACKNOWLEDGED'].includes(req.status)) {
        throw new ConflictException({
          error: { code: 'INVALID_TRANSITION', message: `Cannot transition request from ${req.status} to ${targetStatus}.` },
        });
      }

      const now = new Date();
      const nextVersion = req.version + 1;
      const updated = await tx.serviceRequest.update({
        where: { id: req.id },
        data:
          targetStatus === 'ACKNOWLEDGED'
            ? { status: 'ACKNOWLEDGED', acknowledgedByUserId: staff.id, acknowledgedAt: now, version: nextVersion }
            : targetStatus === 'COMPLETED'
              ? { status: 'COMPLETED', completedByUserId: staff.id, completedAt: now, version: nextVersion }
              : {
                  status: 'DISMISSED',
                  dismissedByUserId: staff.id,
                  dismissedAt: now,
                  dismissReason: reason ?? null,
                  version: nextVersion,
                },
        include: {
          session: {
            select: {
              table: { select: { id: true, tableNumber: true, area: { select: { name: true } } } },
              waiterAssignments: {
                where: { endedAt: null },
                select: { waiter: { select: { name: true } } },
                take: 1,
              },
            },
          },
        },
      });

      const eventType =
        targetStatus === 'ACKNOWLEDGED'
          ? 'service.acknowledged'
          : targetStatus === 'COMPLETED'
            ? 'service.completed'
            : 'service.dismissed';

      await tx.auditLog.create({
        data: {
          restaurantId: staff.restaurantId,
          actorType: 'STAFF',
          actorId: staff.id,
          action: eventType,
          targetType: 'service_request',
          targetId: updated.id,
          details: {
            sessionId: updated.sessionId,
            requestType: updated.requestType,
            version: updated.version,
          },
        },
      });

      await this.outbox.enqueueInTx(tx, {
        restaurantId: staff.restaurantId,
        eventType,
        aggregateType: 'ServiceRequest',
        aggregateId: updated.id,
        aggregateVersion: updated.version,
        payload: {
          requestId: updated.id,
          sessionId: updated.sessionId,
          requestType: updated.requestType,
          version: updated.version,
        },
        actorType: 'STAFF',
        actorId: staff.id,
      });

      return this.mapServiceRequestDto(updated);
    });

    this.outboxDispatcher.triggerDispatch();
    return dto;
  }

  async acknowledgeRequest(
    staff: StaffIdentityDto,
    requestId: string,
    input: ServiceRequestActionInput,
  ): Promise<ServiceRequestDto> {
    return this.transitionStaffRequest(staff, requestId, input.expectedVersion, 'ACKNOWLEDGED');
  }

  async completeRequest(
    staff: StaffIdentityDto,
    requestId: string,
    input: ServiceRequestActionInput,
  ): Promise<ServiceRequestDto> {
    return this.transitionStaffRequest(staff, requestId, input.expectedVersion, 'COMPLETED');
  }

  async dismissRequest(
    staff: StaffIdentityDto,
    requestId: string,
    input: DismissServiceRequestInput,
  ): Promise<ServiceRequestDto> {
    return this.transitionStaffRequest(staff, requestId, input.expectedVersion, 'DISMISSED', input.reason);
  }
}
