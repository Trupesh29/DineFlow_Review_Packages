import { Controller, ForbiddenException, Get, Inject, NotFoundException, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { StaffIdentityDto, WorkspaceProbeResponse } from '@dineflow/contracts';
import { PERMISSIONS } from '../auth/auth.constants.js';
import { CurrentStaff, RequirePermissions } from '../auth/decorators/decorators.js';
import { PrismaService } from '../../database/prisma.service.js';

@ApiTags('ops-workspace')
@Controller('ops/workspace')
export class OpsWorkspaceController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Get('waiter')
  @RequirePermissions(PERMISSIONS.ORDERS_CONFIRM)
  waiter(@CurrentStaff() staff: StaffIdentityDto): WorkspaceProbeResponse {
    return {
      workspace: 'waiter',
      restaurantId: staff.restaurantId,
      restaurantName: staff.restaurantName,
      actorId: staff.id,
      roles: staff.roles,
    };
  }

  @Get('kitchen/stations/:stationId')
  @RequirePermissions(PERMISSIONS.KITCHEN_READ)
  async kitchenStation(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('stationId') stationId: string,
  ): Promise<WorkspaceProbeResponse> {
    const station = await this.prisma.kitchenStation.findFirst({
      where: { id: stationId, restaurantId: staff.restaurantId, active: true },
    });
    if (!station) {
      throw new NotFoundException({
        error: { code: 'STATION_NOT_FOUND', message: 'Kitchen station not found in your restaurant.' },
      });
    }

    const canAccessAll = staff.permissions.includes(PERMISSIONS.KITCHEN_ALL_STATIONS);
    const isAssigned = staff.assignedStations.some((s) => s.id === station.id);
    if (!canAccessAll && !isAssigned) {
      throw new ForbiddenException({
        error: { code: 'STATION_FORBIDDEN', message: 'You are not assigned to this kitchen station.' },
      });
    }

    return {
      workspace: 'kitchen',
      restaurantId: staff.restaurantId,
      restaurantName: staff.restaurantName,
      actorId: staff.id,
      roles: staff.roles,
      station: { id: station.id, name: station.name },
    };
  }

  @Get('cashier')
  @RequirePermissions(PERMISSIONS.BILLING_READ)
  cashier(@CurrentStaff() staff: StaffIdentityDto): WorkspaceProbeResponse {
    return {
      workspace: 'cashier',
      restaurantId: staff.restaurantId,
      restaurantName: staff.restaurantName,
      actorId: staff.id,
      roles: staff.roles,
    };
  }

  @Get('owner')
  @RequirePermissions(PERMISSIONS.ANALYTICS_READ)
  owner(@CurrentStaff() staff: StaffIdentityDto): WorkspaceProbeResponse {
    return {
      workspace: 'owner',
      restaurantId: staff.restaurantId,
      restaurantName: staff.restaurantName,
      actorId: staff.id,
      roles: staff.roles,
    };
  }
}
