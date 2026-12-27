import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  BlockKitchenTaskInput,
  KitchenStationQueueSummaryDto,
  KitchenStationsResponseDto,
  KitchenTaskActionInput,
  KitchenTaskDto,
  KitchenTaskStatusDto,
  KitchenTasksResponseDto,
  StaffIdentityDto,
  UnblockKitchenTaskInput,
} from '@dineflow/contracts';
import { PrismaService } from '../../database/prisma.service.js';
import { PERMISSIONS } from '../auth/auth.constants.js';
import { OutboxDispatcherService } from '../outbox/outbox.dispatcher.js';
import { OutboxService } from '../outbox/outbox.service.js';

@Injectable()
export class KitchenService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
    @Inject(OutboxDispatcherService) private readonly outboxDispatcher: OutboxDispatcherService,
  ) {}

  private async getPermittedStationsForStaff(staff: StaffIdentityDto) {
    const canAccessAll = staff.permissions.includes(PERMISSIONS.KITCHEN_ALL_STATIONS);
    if (canAccessAll) {
      return this.prisma.kitchenStation.findMany({
        where: { restaurantId: staff.restaurantId, active: true },
        orderBy: { name: 'asc' },
      });
    }
    const assignments = await this.prisma.kitchenStaffAssignment.findMany({
      where: { restaurantId: staff.restaurantId, userId: staff.id },
      include: { station: true },
    });
    return assignments
      .map((a) => a.station)
      .filter((s) => s.active)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  private async assertStationAccess(
    tx: Pick<PrismaService, 'kitchenStation' | 'kitchenStaffAssignment'>,
    staff: StaffIdentityDto,
    stationId: string,
  ) {
    const station = await tx.kitchenStation.findFirst({
      where: { id: stationId, restaurantId: staff.restaurantId, active: true },
    });
    if (!station) {
      throw new NotFoundException({
        error: { code: 'STATION_NOT_FOUND', message: 'Kitchen station not found in your restaurant.' },
      });
    }
    if (!staff.permissions.includes(PERMISSIONS.KITCHEN_ALL_STATIONS)) {
      const assignment = await tx.kitchenStaffAssignment.findUnique({
        where: { userId_stationId: { userId: staff.id, stationId: station.id } },
      });
      if (!assignment || assignment.restaurantId !== staff.restaurantId) {
        throw new ForbiddenException({
          error: { code: 'STATION_FORBIDDEN', message: 'You are not assigned to this kitchen station.' },
        });
      }
    }
    return station;
  }

  private async buildStationSummaries(
    restaurantId: string,
    stations: Array<{ id: string; name: string; active: boolean }>,
  ): Promise<KitchenStationQueueSummaryDto[]> {
    if (stations.length === 0) return [];
    const tasks = await this.prisma.kitchenTask.findMany({
      where: {
        restaurantId,
        stationId: { in: stations.map((s) => s.id) },
        status: { in: ['QUEUED', 'PREPARING', 'READY'] },
        servedAt: null,
      },
      select: { stationId: true, status: true },
    });

    const counts = new Map<string, { queued: number; preparing: number; ready: number }>();
    for (const s of stations) {
      counts.set(s.id, { queued: 0, preparing: 0, ready: 0 });
    }
    for (const t of tasks) {
      const c = counts.get(t.stationId);
      if (!c) continue;
      if (t.status === 'QUEUED') c.queued += 1;
      else if (t.status === 'PREPARING') c.preparing += 1;
      else if (t.status === 'READY') c.ready += 1;
    }

    return stations.map((s) => {
      const c = counts.get(s.id)!;
      return {
        id: s.id,
        name: s.name,
        active: s.active,
        queuedCount: c.queued,
        preparingCount: c.preparing,
        readyCount: c.ready,
      };
    });
  }

  private mapTaskDto(t: {
    id: string;
    restaurantId: string;
    stationId: string;
    status: KitchenTaskStatusDto;
    isBlocked: boolean;
    targetSecondsSnapshot: number;
    queuedAt: Date;
    startedAt: Date | null;
    readyAt: Date | null;
    servedAt: Date | null;
    version: number;
    station: { name: string };
    orderItem: {
      id: string;
      nameSnapshot: string;
      variantNameSnapshot: string | null;
      quantity: number;
      instructions: string | null;
      modifiers: Array<{ nameSnapshot: string }>;
      order: {
        id: string;
        sessionId: string;
        displayNumber: string;
        session: {
          table: {
            id: string;
            tableNumber: string;
            area: { name: string };
          };
        };
      };
    };
  }): KitchenTaskDto {
    return {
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
      status: t.status,
      isBlocked: t.isBlocked,
      targetSecondsSnapshot: t.targetSecondsSnapshot,
      queuedAt: t.queuedAt.toISOString(),
      startedAt: t.startedAt ? t.startedAt.toISOString() : null,
      readyAt: t.readyAt ? t.readyAt.toISOString() : null,
      servedAt: t.servedAt ? t.servedAt.toISOString() : null,
      version: t.version,
    };
  }

  async listStations(staff: StaffIdentityDto): Promise<KitchenStationsResponseDto> {
    const stations = await this.getPermittedStationsForStaff(staff);
    const summaries = await this.buildStationSummaries(staff.restaurantId, stations);
    return { stations: summaries };
  }

  async getStationTasks(
    staff: StaffIdentityDto,
    stationId: string,
    statusFilter?: string,
  ): Promise<KitchenTasksResponseDto> {
    const station = await this.assertStationAccess(this.prisma, staff, stationId);
    const summaries = await this.buildStationSummaries(staff.restaurantId, [station]);

    const allowedStatuses: KitchenTaskStatusDto[] = ['QUEUED', 'PREPARING', 'READY'];
    const whereStatus =
      statusFilter && allowedStatuses.includes(statusFilter as KitchenTaskStatusDto)
        ? (statusFilter as KitchenTaskStatusDto)
        : undefined;

    const tasks = await this.prisma.kitchenTask.findMany({
      where: {
        restaurantId: staff.restaurantId,
        stationId: station.id,
        status: whereStatus ? whereStatus : { in: ['QUEUED', 'PREPARING', 'READY'] },
        servedAt: null,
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
                  },
                },
              },
            },
          },
        },
      },
      orderBy: [{ queuedAt: 'asc' }, { id: 'asc' }],
    });

    return {
      station: summaries[0]!,
      tasks: tasks.map((t) => this.mapTaskDto(t)),
    };
  }

  private async transitionTask(
    staff: StaffIdentityDto,
    taskId: string,
    input: KitchenTaskActionInput,
    targetStatus: 'PREPARING' | 'READY',
  ): Promise<KitchenTaskDto> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const initial = await tx.kitchenTask.findFirst({
        where: { id: taskId, restaurantId: staff.restaurantId },
        include: {
          orderItem: { select: { order: { select: { sessionId: true } } } },
        },
      });
      if (!initial) {
        throw new NotFoundException({
          error: { code: 'TASK_NOT_FOUND', message: 'Kitchen task not found.' },
        });
      }

      // Consistent lock order: DiningSession -> KitchenTask
      await tx.$queryRaw`SELECT id FROM dining_sessions WHERE id = ${initial.orderItem.order.sessionId} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM kitchen_tasks WHERE id = ${initial.id} FOR UPDATE`;

      const task = await tx.kitchenTask.findUniqueOrThrow({
        where: { id: initial.id },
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
                      status: true,
                      table: {
                        select: {
                          id: true,
                          tableNumber: true,
                          area: { select: { name: true } },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });

      await this.assertStationAccess(tx, staff, task.stationId);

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
      if (task.version !== input.expectedVersion) {
        throw new ConflictException({
          error: { code: 'STALE_VERSION', message: 'Kitchen task has been updated. Please refresh.' },
        });
      }

      const requiredCurrentStatus = targetStatus === 'PREPARING' ? 'QUEUED' : 'PREPARING';
      if (task.status !== requiredCurrentStatus) {
        throw new ConflictException({
          error: {
            code: 'INVALID_TRANSITION',
            message: `Cannot transition task from ${task.status} to ${targetStatus}.`,
          },
        });
      }

      const now = new Date();
      const nextVersion = task.version + 1;
      const saved = await tx.kitchenTask.update({
        where: { id: task.id },
        data:
          targetStatus === 'PREPARING'
            ? { status: 'PREPARING', startedAt: now, startedByUserId: staff.id, version: nextVersion }
            : { status: 'READY', readyAt: now, readyByUserId: staff.id, version: nextVersion },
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
                    },
                  },
                },
              },
            },
          },
        },
      });

      const eventType = targetStatus === 'PREPARING' ? 'kitchen.task.started' : 'kitchen.task.ready';
      await tx.auditLog.create({
        data: {
          restaurantId: staff.restaurantId,
          actorType: 'STAFF',
          actorId: staff.id,
          action: eventType,
          targetType: 'kitchen_task',
          targetId: saved.id,
          details: {
            stationId: saved.stationId,
            sessionId: saved.orderItem.order.sessionId,
            version: saved.version,
          },
        },
      });

      await this.outbox.enqueueInTx(tx, {
        restaurantId: staff.restaurantId,
        eventType,
        aggregateType: 'KitchenTask',
        aggregateId: saved.id,
        aggregateVersion: saved.version,
        payload: {
          taskId: saved.id,
          stationId: saved.stationId,
          sessionId: saved.orderItem.order.sessionId,
          version: saved.version,
        },
        actorType: 'STAFF',
        actorId: staff.id,
      });

      return this.mapTaskDto(saved);
    });

    this.outboxDispatcher.triggerDispatch();
    return updated;
  }

  async startTask(staff: StaffIdentityDto, taskId: string, input: KitchenTaskActionInput): Promise<KitchenTaskDto> {
    return this.transitionTask(staff, taskId, input, 'PREPARING');
  }

  async markTaskReady(staff: StaffIdentityDto, taskId: string, input: KitchenTaskActionInput): Promise<KitchenTaskDto> {
    return this.transitionTask(staff, taskId, input, 'READY');
  }

  async blockTask(staff: StaffIdentityDto, taskId: string, input: BlockKitchenTaskInput): Promise<KitchenTaskDto> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const scopeTask = await tx.kitchenTask.findFirst({
        where: { id: taskId, restaurantId: staff.restaurantId },
        include: { orderItem: { include: { order: { select: { sessionId: true } } } } },
      });
      if (!scopeTask) {
        throw new NotFoundException({
          error: { code: 'KITCHEN_TASK_NOT_FOUND', message: 'Kitchen task not found in your restaurant.' },
        });
      }

      await this.assertStationAccess(tx, staff, scopeTask.stationId);

      await tx.$queryRaw`
        SELECT id FROM dining_sessions
        WHERE id = ${scopeTask.orderItem.order.sessionId} AND restaurant_id = ${staff.restaurantId}
        FOR UPDATE
      `;
      await tx.$queryRaw`
        SELECT id FROM kitchen_tasks
        WHERE id = ${scopeTask.id} AND restaurant_id = ${staff.restaurantId}
        FOR UPDATE
      `;

      const task = await tx.kitchenTask.findUniqueOrThrow({ where: { id: scopeTask.id } });
      if (task.version !== input.expectedVersion) {
        throw new ConflictException({
          error: { code: 'STALE_VERSION', message: 'Kitchen task was updated by another user. Refresh and retry.' },
        });
      }
      if (task.status !== 'QUEUED' && task.status !== 'PREPARING') {
        throw new ConflictException({
          error: { code: 'INVALID_TASK_STATE', message: 'Only queued or preparing tasks can be blocked.' },
        });
      }
      if (task.servedAt !== null) {
        throw new ConflictException({
          error: { code: 'ALREADY_SERVED', message: 'Served items cannot be marked blocked.' },
        });
      }
      if (task.isBlocked) {
        throw new ConflictException({
          error: { code: 'TASK_ALREADY_BLOCKED', message: 'Kitchen task is already marked blocked.' },
        });
      }

      const now = new Date();
      const saved = await tx.kitchenTask.update({
        where: { id: task.id },
        data: {
          isBlocked: true,
          blockedReason: input.reason,
          blockedAt: now,
          blockedByUserId: staff.id,
          version: { increment: 1 },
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
                    },
                  },
                },
              },
            },
          },
        },
      });

      const exc = await tx.exceptionRecord.create({
        data: {
          restaurantId: staff.restaurantId,
          sessionId: saved.orderItem.order.sessionId,
          resourceType: 'kitchen_task',
          resourceId: saved.id,
          exceptionType: 'BLOCKED_PREPARATION',
          status: 'OPEN',
          reason: input.reason,
          reportedByUserId: staff.id,
          reportedAt: now,
          detailsJson: {
            stationId: saved.stationId,
            orderItemId: saved.orderItemId,
            taskStatus: saved.status,
          },
        },
      });

      await tx.auditLog.create({
        data: {
          restaurantId: staff.restaurantId,
          actorType: 'STAFF',
          actorId: staff.id,
          action: 'kitchen.task.blocked',
          targetType: 'kitchen_task',
          targetId: saved.id,
          details: {
            stationId: saved.stationId,
            sessionId: saved.orderItem.order.sessionId,
            exceptionId: exc.id,
            reason: input.reason,
            version: saved.version,
          },
        },
      });

      await this.outbox.enqueueInTx(tx, {
        restaurantId: staff.restaurantId,
        eventType: 'kitchen.task.blocked',
        aggregateType: 'KitchenTask',
        aggregateId: saved.id,
        aggregateVersion: saved.version,
        payload: {
          taskId: saved.id,
          stationId: saved.stationId,
          sessionId: saved.orderItem.order.sessionId,
          version: saved.version,
        },
        actorType: 'STAFF',
        actorId: staff.id,
      });

      return this.mapTaskDto(saved);
    });

    this.outboxDispatcher.triggerDispatch();
    return updated;
  }

  async unblockTask(staff: StaffIdentityDto, taskId: string, input: UnblockKitchenTaskInput): Promise<KitchenTaskDto> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const scopeTask = await tx.kitchenTask.findFirst({
        where: { id: taskId, restaurantId: staff.restaurantId },
        include: { orderItem: { include: { order: { select: { sessionId: true } } } } },
      });
      if (!scopeTask) {
        throw new NotFoundException({
          error: { code: 'KITCHEN_TASK_NOT_FOUND', message: 'Kitchen task not found in your restaurant.' },
        });
      }

      await this.assertStationAccess(tx, staff, scopeTask.stationId);

      await tx.$queryRaw`
        SELECT id FROM dining_sessions
        WHERE id = ${scopeTask.orderItem.order.sessionId} AND restaurant_id = ${staff.restaurantId}
        FOR UPDATE
      `;
      await tx.$queryRaw`
        SELECT id FROM kitchen_tasks
        WHERE id = ${scopeTask.id} AND restaurant_id = ${staff.restaurantId}
        FOR UPDATE
      `;

      const task = await tx.kitchenTask.findUniqueOrThrow({ where: { id: scopeTask.id } });
      if (task.version !== input.expectedVersion) {
        throw new ConflictException({
          error: { code: 'STALE_VERSION', message: 'Kitchen task was updated by another user. Refresh and retry.' },
        });
      }
      if (task.status === 'CANCELLED') {
        throw new ConflictException({
          error: { code: 'INVALID_TASK_STATE', message: 'Cancelled tasks cannot be unblocked.' },
        });
      }
      if (!task.isBlocked) {
        throw new ConflictException({
          error: { code: 'TASK_NOT_BLOCKED', message: 'Kitchen task is not currently blocked.' },
        });
      }

      const now = new Date();
      const saved = await tx.kitchenTask.update({
        where: { id: task.id },
        data: {
          isBlocked: false,
          unblockedAt: now,
          unblockedByUserId: staff.id,
          version: { increment: 1 },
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
                    },
                  },
                },
              },
            },
          },
        },
      });

      await tx.exceptionRecord.updateMany({
        where: {
          restaurantId: staff.restaurantId,
          resourceType: 'kitchen_task',
          resourceId: saved.id,
          exceptionType: 'BLOCKED_PREPARATION',
          status: 'OPEN',
        },
        data: {
          status: 'RESOLVED',
          resolvedByUserId: staff.id,
          resolvedAt: now,
          outcome: input.notes ? `RESUMED: ${input.notes}` : 'RESUMED',
        },
      });

      await tx.auditLog.create({
        data: {
          restaurantId: staff.restaurantId,
          actorType: 'STAFF',
          actorId: staff.id,
          action: 'kitchen.task.unblocked',
          targetType: 'kitchen_task',
          targetId: saved.id,
          details: {
            stationId: saved.stationId,
            sessionId: saved.orderItem.order.sessionId,
            notes: input.notes ?? null,
            version: saved.version,
          },
        },
      });

      await this.outbox.enqueueInTx(tx, {
        restaurantId: staff.restaurantId,
        eventType: 'kitchen.task.unblocked',
        aggregateType: 'KitchenTask',
        aggregateId: saved.id,
        aggregateVersion: saved.version,
        payload: {
          taskId: saved.id,
          stationId: saved.stationId,
          sessionId: saved.orderItem.order.sessionId,
          version: saved.version,
        },
        actorType: 'STAFF',
        actorId: staff.id,
      });

      return this.mapTaskDto(saved);
    });

    this.outboxDispatcher.triggerDispatch();
    return updated;
  }
}
