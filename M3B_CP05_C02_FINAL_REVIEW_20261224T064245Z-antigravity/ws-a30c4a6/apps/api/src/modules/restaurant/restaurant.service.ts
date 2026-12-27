import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type {
  AdminAuditEntryDto,
  AdminKitchenStationDto,
  AdminStaffMemberDto,
  CreateDiningAreaInput,
  CreateKitchenStationInput,
  CreateTableInput,
  DiningAreaDto,
  GuestAddressDto,
  RestaurantConfigDto,
  RestaurantTableDto,
  RotateTableQrInput,
  StaffIdentityDto,
  UpdateDiningAreaInput,
  UpdateKitchenStationInput,
  UpdateRestaurantTaxInput,
  UpdateStaffStationsInput,
  UpdateTableInput,
} from '@dineflow/contracts';
import { parseGuestAddress } from '../../config/env.js';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import { PERMISSIONS } from '../auth/auth.constants.js';
import { RealtimeRevocationService } from '../../realtime/realtime-revocation.service.js';

function isUniqueViolation(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

function generateQrIdentifier(): string {
  return `tbl_${randomBytes(12).toString('base64url')}`;
}

function toTableDto(
  table: Prisma.RestaurantTableGetPayload<{ include: { area: true } }>,
  guestAddress = parseGuestAddress(process.env),
): RestaurantTableDto {
  const qrPath = `/guest/table/${encodeURIComponent(table.qrIdentifier)}`;
  return {
    id: table.id,
    restaurantId: table.restaurantId,
    areaId: table.areaId,
    areaName: table.area.name,
    tableNumber: table.tableNumber,
    capacity: table.capacity,
    qrIdentifier: table.qrIdentifier,
    qrPath,
    qrUrl: guestAddress && `${guestAddress.baseUrl}${qrPath}`,
    operationalStatus: table.operationalStatus,
    active: table.active,
    gridX: table.gridX,
    gridY: table.gridY,
    version: table.version,
  };
}

@Injectable()
export class RestaurantService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(RealtimeRevocationService) private readonly realtimeRevocation?: RealtimeRevocationService,
  ) {}

  async getAdminConfig(staff: StaffIdentityDto): Promise<{
    restaurant: RestaurantConfigDto;
    areas: DiningAreaDto[];
    tables: RestaurantTableDto[];
    stations: AdminKitchenStationDto[];
    staff: AdminStaffMemberDto[];
    recentAudit: AdminAuditEntryDto[];
    guestAddress: GuestAddressDto | null;
  }> {
    const guestAddress = parseGuestAddress(process.env);
    const [restaurant, areas, tables, stations, users, audits] = await Promise.all([
      this.prisma.restaurant.findUniqueOrThrow({ where: { id: staff.restaurantId } }),
      this.prisma.diningArea.findMany({
        where: { restaurantId: staff.restaurantId },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.restaurantTable.findMany({
        where: { restaurantId: staff.restaurantId },
        include: { area: true },
        orderBy: [{ tableNumber: 'asc' }],
      }),
      this.prisma.kitchenStation.findMany({
        where: { restaurantId: staff.restaurantId },
        orderBy: [{ name: 'asc' }],
      }),
      this.prisma.user.findMany({
        where: { restaurantId: staff.restaurantId },
        include: {
          userRoles: { include: { role: true } },
          stationAssignments: { include: { station: true } },
        },
        orderBy: [{ name: 'asc' }],
      }),
      this.prisma.auditLog.findMany({
        where: { restaurantId: staff.restaurantId },
        orderBy: [{ occurredAt: 'desc' }],
        take: 30,
      }),
    ]);

    return {
      restaurant: {
        id: restaurant.id,
        name: restaurant.name,
        tagline: restaurant.tagline ?? null,
        slug: restaurant.slug,
        currency: restaurant.currency,
        timezone: restaurant.timezone,
        demoCgstBps: restaurant.demoCgstBps,
        demoSgstBps: restaurant.demoSgstBps,
        taxPolicyLabel: restaurant.taxPolicyLabel,
        active: restaurant.active,
      },
      areas: areas.map((a) => ({
        id: a.id,
        restaurantId: a.restaurantId,
        name: a.name,
        sortOrder: a.sortOrder,
        active: a.active,
        version: a.version,
      })),
      guestAddress,
      tables: tables.map((t) => toTableDto(t, guestAddress)),
      stations: stations.map((s) => ({
        id: s.id,
        restaurantId: s.restaurantId,
        name: s.name,
        active: s.active,
        version: s.version,
      })),
      staff: users.map((u) => ({
        id: u.id,
        name: u.name,
        login: u.login,
        active: u.active,
        roles: u.userRoles.map((ur) => ur.role.key),
        assignedStations: u.stationAssignments.map((sa) => ({
          id: sa.station.id,
          name: sa.station.name,
        })),
      })),
      recentAudit: audits.map((al) => ({
        id: al.id,
        action: al.action,
        targetType: al.targetType,
        targetId: al.targetId,
        actorType: al.actorType,
        actorId: al.actorId,
        details: (al.details as Record<string, unknown>) ?? {},
        occurredAt: al.occurredAt.toISOString(),
      })),
    };
  }

  async updateDemoTaxSettings(
    staff: StaffIdentityDto,
    input: UpdateRestaurantTaxInput,
    requestId?: string,
  ): Promise<RestaurantConfigDto> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const rest = await tx.restaurant.update({
        where: { id: staff.restaurantId },
        data: {
          demoCgstBps: input.demoCgstBps,
          demoSgstBps: input.demoSgstBps,
        },
      });
      await tx.auditLog.create({
        data: {
          restaurantId: staff.restaurantId,
          actorType: 'STAFF',
          actorId: staff.id,
          action: 'admin.restaurant.tax_updated',
          targetType: 'restaurant',
          targetId: rest.id,
          requestId: requestId ?? null,
          details: { demoCgstBps: input.demoCgstBps, demoSgstBps: input.demoSgstBps },
        },
      });
      return rest;
    });

    return {
      id: updated.id,
      name: updated.name,
      tagline: updated.tagline ?? null,
      slug: updated.slug,
      currency: updated.currency,
      timezone: updated.timezone,
      demoCgstBps: updated.demoCgstBps,
      demoSgstBps: updated.demoSgstBps,
      taxPolicyLabel: updated.taxPolicyLabel,
      active: updated.active,
    };
  }

  async createDiningArea(
    staff: StaffIdentityDto,
    input: CreateDiningAreaInput,
    requestId?: string,
  ): Promise<DiningAreaDto> {
    try {
      const area = await this.prisma.$transaction(async (tx) => {
        const created = await tx.diningArea.create({
          data: {
            restaurantId: staff.restaurantId,
            name: input.name,
            sortOrder: input.sortOrder,
          },
        });
        await tx.auditLog.create({
          data: {
            restaurantId: staff.restaurantId,
            actorType: 'STAFF',
            actorId: staff.id,
            action: 'admin.dining_area.created',
            targetType: 'dining_area',
            targetId: created.id,
            requestId: requestId ?? null,
            details: { name: created.name, sortOrder: created.sortOrder },
          },
        });
        return created;
      });
      return {
        id: area.id,
        restaurantId: area.restaurantId,
        name: area.name,
        sortOrder: area.sortOrder,
        active: area.active,
        version: area.version,
      };
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException({
          error: { code: 'DUPLICATE_AREA_NAME', message: 'A dining area with this name already exists.' },
        });
      }
      throw err;
    }
  }

  async updateDiningArea(
    staff: StaffIdentityDto,
    areaId: string,
    input: UpdateDiningAreaInput,
    requestId?: string,
  ): Promise<DiningAreaDto> {
    try {
      const area = await this.prisma.$transaction(async (tx) => {
        const existing = await tx.diningArea.findFirst({
          where: { id: areaId, restaurantId: staff.restaurantId },
        });
        if (!existing) {
          throw new NotFoundException({ error: { code: 'AREA_NOT_FOUND', message: 'Dining area not found.' } });
        }
        const res = await tx.diningArea.updateMany({
          where: { id: areaId, restaurantId: staff.restaurantId, version: input.expectedVersion },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
            ...(input.active !== undefined ? { active: input.active } : {}),
            version: { increment: 1 },
          },
        });
        if (res.count === 0) {
          throw new ConflictException({
            error: { code: 'STALE_VERSION', message: 'Dining area was modified by another user. Refresh and retry.' },
          });
        }
        const updated = await tx.diningArea.findUniqueOrThrow({ where: { id: areaId } });
        await tx.auditLog.create({
          data: {
            restaurantId: staff.restaurantId,
            actorType: 'STAFF',
            actorId: staff.id,
            action: 'admin.dining_area.updated',
            targetType: 'dining_area',
            targetId: updated.id,
            requestId: requestId ?? null,
            details: { name: updated.name, active: updated.active, version: updated.version },
          },
        });
        return updated;
      });
      return {
        id: area.id,
        restaurantId: area.restaurantId,
        name: area.name,
        sortOrder: area.sortOrder,
        active: area.active,
        version: area.version,
      };
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException({
          error: { code: 'DUPLICATE_AREA_NAME', message: 'A dining area with this name already exists.' },
        });
      }
      throw err;
    }
  }

  async createTable(
    staff: StaffIdentityDto,
    input: CreateTableInput,
    requestId?: string,
  ): Promise<RestaurantTableDto> {
    try {
      const table = await this.prisma.$transaction(async (tx) => {
        const area = await tx.diningArea.findFirst({
          where: { id: input.areaId, restaurantId: staff.restaurantId, active: true },
        });
        if (!area) {
          throw new NotFoundException({
            error: { code: 'AREA_NOT_FOUND', message: 'Dining area not found in your restaurant.' },
          });
        }
        const created = await tx.restaurantTable.create({
          data: {
            restaurantId: staff.restaurantId,
            areaId: area.id,
            tableNumber: input.tableNumber,
            capacity: input.capacity,
            qrIdentifier: generateQrIdentifier(),
            gridX: input.gridX ?? null,
            gridY: input.gridY ?? null,
          },
          include: { area: true },
        });
        await tx.auditLog.create({
          data: {
            restaurantId: staff.restaurantId,
            actorType: 'STAFF',
            actorId: staff.id,
            action: 'admin.table.created',
            targetType: 'restaurant_table',
            targetId: created.id,
            requestId: requestId ?? null,
            details: { tableNumber: created.tableNumber, areaId: created.areaId, capacity: created.capacity },
          },
        });
        return created;
      });
      return toTableDto(table);
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException({
          error: { code: 'DUPLICATE_TABLE_NUMBER', message: 'A table with this number already exists.' },
        });
      }
      throw err;
    }
  }

  async updateTable(
    staff: StaffIdentityDto,
    tableId: string,
    input: UpdateTableInput,
    requestId?: string,
  ): Promise<RestaurantTableDto> {
    try {
      const table = await this.prisma.$transaction(async (tx) => {
        // F-B02: Lock RestaurantTable row first (matching SessionsService.openSession lock order)
        const locked = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM restaurant_tables
          WHERE id = ${tableId} AND restaurant_id = ${staff.restaurantId}
          FOR UPDATE
        `;
        if (locked.length === 0) {
          throw new NotFoundException({ error: { code: 'TABLE_NOT_FOUND', message: 'Table not found.' } });
        }
        const existing = await tx.restaurantTable.findUniqueOrThrow({
          where: { id: tableId },
        });
        if (existing.version !== input.expectedVersion) {
          throw new ConflictException({
            error: { code: 'STALE_VERSION', message: 'Table was modified by another user. Refresh and retry.' },
          });
        }
        const activeSession = await tx.diningSession.findFirst({
          where: { tableId, restaurantId: staff.restaurantId, status: { in: ['OPEN', 'CLOSING'] } },
        });
        if (activeSession) {
          if (input.active === false || input.areaId !== undefined) {
            throw new ConflictException({
              error: { code: 'SESSION_ACTIVE', message: 'Cannot disable or move a table with an active dining session.' },
            });
          }
          if (input.capacity !== undefined && input.capacity < activeSession.guestCount) {
            throw new ConflictException({
              error: {
                code: 'SESSION_ACTIVE',
                message: `Cannot reduce capacity below active party size (${activeSession.guestCount}).`,
              },
            });
          }
        }
        if (input.areaId !== undefined) {
          const area = await tx.diningArea.findFirst({
            where: { id: input.areaId, restaurantId: staff.restaurantId },
          });
          if (!area) {
            throw new NotFoundException({
              error: { code: 'AREA_NOT_FOUND', message: 'Target dining area not found in your restaurant.' },
            });
          }
        }
        const nextStatus =
          input.active === false
            ? 'DISABLED'
            : input.active === true && existing.operationalStatus === 'DISABLED'
              ? 'AVAILABLE'
              : undefined;

        const res = await tx.restaurantTable.updateMany({
          where: { id: tableId, restaurantId: staff.restaurantId, version: input.expectedVersion },
          data: {
            ...(input.areaId !== undefined ? { areaId: input.areaId } : {}),
            ...(input.tableNumber !== undefined ? { tableNumber: input.tableNumber } : {}),
            ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
            ...(input.active !== undefined ? { active: input.active } : {}),
            ...(nextStatus !== undefined ? { operationalStatus: nextStatus } : {}),
            ...(input.gridX !== undefined ? { gridX: input.gridX } : {}),
            ...(input.gridY !== undefined ? { gridY: input.gridY } : {}),
            version: { increment: 1 },
          },
        });
        if (res.count === 0) {
          throw new ConflictException({
            error: { code: 'STALE_VERSION', message: 'Table was modified by another user. Refresh and retry.' },
          });
        }
        const updated = await tx.restaurantTable.findUniqueOrThrow({
          where: { id: tableId },
          include: { area: true },
        });
        await tx.auditLog.create({
          data: {
            restaurantId: staff.restaurantId,
            actorType: 'STAFF',
            actorId: staff.id,
            action: 'admin.table.updated',
            targetType: 'restaurant_table',
            targetId: updated.id,
            requestId: requestId ?? null,
            details: { tableNumber: updated.tableNumber, capacity: updated.capacity, active: updated.active },
          },
        });
        return updated;
      });
      return toTableDto(table);
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException({
          error: { code: 'DUPLICATE_TABLE_NUMBER', message: 'A table with this number already exists.' },
        });
      }
      throw err;
    }
  }

  /**
   * Retires a table's printed code. Guests of an active visit order through that code, so the visit must end first.
   * The table row is locked before looking, as opening a visit does: the two can never overlap.
   */
  async rotateTableQr(
    staff: StaffIdentityDto,
    tableId: string,
    { expectedVersion, reason }: RotateTableQrInput,
    requestId?: string,
  ): Promise<RestaurantTableDto> {
    const table = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM restaurant_tables
        WHERE id = ${tableId} AND restaurant_id = ${staff.restaurantId}
        FOR UPDATE
      `;
      if (locked.length === 0) {
        throw new NotFoundException({ error: { code: 'TABLE_NOT_FOUND', message: 'Table not found.' } });
      }
      const activeVisits = await tx.diningSession.count({
        where: { tableId, restaurantId: staff.restaurantId, status: { in: ['OPEN', 'CLOSING'] } },
      });
      if (activeVisits > 0) {
        throw new ConflictException({
          error: {
            code: 'TABLE_HAS_ACTIVE_VISIT',
            message: 'This table has an active visit. Its QR code can be replaced after the visit is closed.',
          },
        });
      }
      const nextQr = generateQrIdentifier();
      const res = await tx.restaurantTable.updateMany({
        where: { id: tableId, restaurantId: staff.restaurantId, version: expectedVersion },
        data: { qrIdentifier: nextQr, version: { increment: 1 } },
      });
      if (res.count === 0) {
        throw new ConflictException({
          error: { code: 'STALE_VERSION', message: 'Table was modified by another user. Refresh and retry.' },
        });
      }
      const updated = await tx.restaurantTable.findUniqueOrThrow({
        where: { id: tableId },
        include: { area: true },
      });
      await tx.auditLog.create({
        data: {
          restaurantId: staff.restaurantId,
          actorType: 'STAFF',
          actorId: staff.id,
          action: 'admin.table.qr_rotated',
          targetType: 'restaurant_table',
          targetId: updated.id,
          requestId: requestId ?? null,
          details: { tableNumber: updated.tableNumber, ...(reason ? { reason } : {}) },
        },
      });
      return updated;
    });
    return toTableDto(table);
  }

  async createStation(
    staff: StaffIdentityDto,
    input: CreateKitchenStationInput,
    requestId?: string,
  ): Promise<AdminKitchenStationDto> {
    try {
      const station = await this.prisma.$transaction(async (tx) => {
        const created = await tx.kitchenStation.create({
          data: { restaurantId: staff.restaurantId, name: input.name },
        });
        await tx.auditLog.create({
          data: {
            restaurantId: staff.restaurantId,
            actorType: 'STAFF',
            actorId: staff.id,
            action: 'admin.station.created',
            targetType: 'kitchen_station',
            targetId: created.id,
            requestId: requestId ?? null,
            details: { name: created.name },
          },
        });
        return created;
      });
      return {
        id: station.id,
        restaurantId: station.restaurantId,
        name: station.name,
        active: station.active,
        version: station.version,
      };
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException({
          error: { code: 'DUPLICATE_STATION_NAME', message: 'A kitchen station with this name already exists.' },
        });
      }
      throw err;
    }
  }

  async updateStation(
    staff: StaffIdentityDto,
    stationId: string,
    input: UpdateKitchenStationInput,
    requestId?: string,
  ): Promise<AdminKitchenStationDto> {
    const releaseDeactivationFence = input.active === false
      ? this.realtimeRevocation?.beginStationDeactivation(stationId)
      : undefined;
    let committed = false;
    try {
      const station = await this.prisma.$transaction(async (tx) => {
        const existing = await tx.kitchenStation.findFirst({
          where: { id: stationId, restaurantId: staff.restaurantId },
        });
        if (!existing) {
          throw new NotFoundException({ error: { code: 'STATION_NOT_FOUND', message: 'Kitchen station not found.' } });
        }
        const res = await tx.kitchenStation.updateMany({
          where: { id: stationId, restaurantId: staff.restaurantId, version: input.expectedVersion },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.active !== undefined ? { active: input.active } : {}),
            version: { increment: 1 },
          },
        });
        if (res.count === 0) {
          throw new ConflictException({
            error: { code: 'STALE_VERSION', message: 'Kitchen station was modified. Refresh and retry.' },
          });
        }
        const updated = await tx.kitchenStation.findUniqueOrThrow({ where: { id: stationId } });
        await tx.auditLog.create({
          data: {
            restaurantId: staff.restaurantId,
            actorType: 'STAFF',
            actorId: staff.id,
            action: 'admin.station.updated',
            targetType: 'kitchen_station',
            targetId: updated.id,
            requestId: requestId ?? null,
            details: { name: updated.name, active: updated.active },
          },
        });
        return updated;
      });
      committed = true;
      if (!station.active) {
        await this.realtimeRevocation?.pruneInactiveStationRoom(staff.restaurantId, station.id, station.version);
      } else {
        this.realtimeRevocation?.recordStationActivation(station.id, station.version);
      }
      return {
        id: station.id,
        restaurantId: station.restaurantId,
        name: station.name,
        active: station.active,
        version: station.version,
      };
    } catch (err) {
      if (committed) this.realtimeRevocation?.revokeStationSockets(staff.restaurantId, stationId);
      if (isUniqueViolation(err)) {
        throw new ConflictException({
          error: { code: 'DUPLICATE_STATION_NAME', message: 'A kitchen station with this name already exists.' },
        });
      }
      throw err;
    } finally {
      releaseDeactivationFence?.();
    }
  }

  async updateStaffStations(
    staff: StaffIdentityDto,
    targetUserId: string,
    input: UpdateStaffStationsInput,
    requestId?: string,
  ): Promise<AdminStaffMemberDto> {
    const uniqueStationIds = [...new Set(input.stationIds)];
    // Fence existing and pending sockets before the first database await. The fence stays
    // active through the commit-to-notification interval and all room updates.
    const releaseStationFence = this.realtimeRevocation?.beginStaffStationMutation(targetUserId);
    let committed = false;
    try {
      const updated = await this.prisma.$transaction(async (tx) => {
      // Lock the target user row so concurrent station reassignments serialize in PostgreSQL commit order.
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${targetUserId} AND restaurant_id = ${staff.restaurantId} FOR UPDATE`;

      const targetUser = await tx.user.findFirst({
        where: { id: targetUserId, restaurantId: staff.restaurantId },
        include: {
          userRoles: {
            include: {
              role: {
                include: {
                  rolePermissions: {
                    include: { permission: true },
                  },
                },
              },
            },
          },
        },
      });
      if (!targetUser || !targetUser.active) {
        throw new NotFoundException({
          error: { code: 'STAFF_NOT_FOUND', message: 'Active staff member not found in your restaurant.' },
        });
      }
      const isKitchenRole = targetUser.userRoles.some((ur) => ur.role.key === 'KITCHEN');
      if (!isKitchenRole) {
        throw new BadRequestException({
          error: {
            code: 'STAFF_NOT_KITCHEN_ELIGIBLE',
            message: 'Only kitchen-role staff can be assigned to kitchen stations.',
          },
        });
      }

      if (uniqueStationIds.length > 0) {
        // Hold active station rows until assignment commits so deactivation cannot
        // commit between validation and the room notification.
        const stations = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM kitchen_stations
          WHERE id IN (${Prisma.join(uniqueStationIds)})
            AND restaurant_id = ${staff.restaurantId} AND active = true
          FOR SHARE
        `;
        if (stations.length !== uniqueStationIds.length) {
          throw new NotFoundException({
            error: {
              code: 'STATION_NOT_FOUND',
              message: 'One or more kitchen stations were not found or are inactive in your restaurant.',
            },
          });
        }
      }

      await tx.kitchenStaffAssignment.deleteMany({
        where: { userId: targetUser.id, restaurantId: staff.restaurantId },
      });

      if (uniqueStationIds.length > 0) {
        await tx.kitchenStaffAssignment.createMany({
          data: uniqueStationIds.map((stationId) => ({
            userId: targetUser.id,
            stationId,
            restaurantId: staff.restaurantId,
          })),
        });
      }

      const bumpedUser = await tx.user.update({
        where: { id: targetUser.id },
        data: { version: { increment: 1 } },
        select: { version: true },
      });

      await tx.auditLog.create({
        data: {
          restaurantId: staff.restaurantId,
          actorType: 'STAFF',
          actorId: staff.id,
          action: 'admin.staff.stations_updated',
          targetType: 'user',
          targetId: targetUser.id,
          requestId: requestId ?? null,
          details: { stationIds: uniqueStationIds },
        },
      });

      const refreshed = await tx.user.findUniqueOrThrow({
        where: { id: targetUser.id },
        include: {
          userRoles: { include: { role: true } },
          stationAssignments: { include: { station: true } },
        },
      });

      const canAccessAll = targetUser.userRoles.some((ur) =>
        ur.role.rolePermissions.some((rp) => rp.permission.key === PERMISSIONS.KITCHEN_ALL_STATIONS),
      );

      return {
        dto: {
          id: refreshed.id,
          name: refreshed.name,
          login: refreshed.login,
          active: refreshed.active,
          roles: refreshed.userRoles.map((ur) => ur.role.key),
          assignedStations: refreshed.stationAssignments.map((sa) => ({
            id: sa.station.id,
            name: sa.station.name,
          })),
        },
        dbRevision: bumpedUser.version,
        canAccessAll,
      };
      });
      committed = true;
      await this.realtimeRevocation?.syncStaffStationAssignments(
        targetUserId,
        staff.restaurantId,
        uniqueStationIds,
        updated.canAccessAll,
        updated.dbRevision,
      );
      return updated.dto;
    } catch (error) {
      // If the database committed but room reconciliation failed, sever old sockets.
      // A fresh handshake will re-read the committed authorization state.
      if (committed) this.realtimeRevocation?.revokeUserStaffSessions(targetUserId, 'station_sync_failed');
      throw error;
    } finally {
      releaseStationFence?.();
    }
  }
}
