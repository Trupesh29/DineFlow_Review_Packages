import { Body, Controller, Get, Inject, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  blockKitchenTaskSchema,
  kitchenTaskActionSchema,
  unblockKitchenTaskSchema,
  type BlockKitchenTaskInput,
  type KitchenStationsResponseDto,
  type KitchenTaskActionInput,
  type KitchenTaskDto,
  type KitchenTasksResponseDto,
  type StaffIdentityDto,
  type UnblockKitchenTaskInput,
} from '@dineflow/contracts';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { PERMISSIONS } from '../auth/auth.constants.js';
import { CurrentStaff, RequirePermissions } from '../auth/decorators/decorators.js';
import { KitchenService } from './kitchen.service.js';

@ApiTags('kitchen')
@Controller('kitchen')
export class KitchenController {
  constructor(@Inject(KitchenService) private readonly kitchenService: KitchenService) {}

  @Get('stations')
  @RequirePermissions(PERMISSIONS.KITCHEN_READ)
  listStations(@CurrentStaff() staff: StaffIdentityDto): Promise<KitchenStationsResponseDto> {
    return this.kitchenService.listStations(staff);
  }

  @Get('stations/:id/tasks')
  @RequirePermissions(PERMISSIONS.KITCHEN_READ)
  getStationTasks(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') stationId: string,
    @Query('status') status?: string,
  ): Promise<KitchenTasksResponseDto> {
    return this.kitchenService.getStationTasks(staff, stationId, status);
  }

  @Post('tasks/:id/start')
  @RequirePermissions(PERMISSIONS.KITCHEN_OPERATE)
  startTask(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') taskId: string,
    @Body(new ZodValidationPipe(kitchenTaskActionSchema)) body: KitchenTaskActionInput,
  ): Promise<KitchenTaskDto> {
    return this.kitchenService.startTask(staff, taskId, body);
  }

  @Post('tasks/:id/ready')
  @RequirePermissions(PERMISSIONS.KITCHEN_OPERATE)
  markTaskReady(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') taskId: string,
    @Body(new ZodValidationPipe(kitchenTaskActionSchema)) body: KitchenTaskActionInput,
  ): Promise<KitchenTaskDto> {
    return this.kitchenService.markTaskReady(staff, taskId, body);
  }

  @Post('tasks/:id/block')
  @RequirePermissions(PERMISSIONS.KITCHEN_OPERATE)
  blockTask(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') taskId: string,
    @Body(new ZodValidationPipe(blockKitchenTaskSchema)) body: BlockKitchenTaskInput,
  ): Promise<KitchenTaskDto> {
    return this.kitchenService.blockTask(staff, taskId, body);
  }

  @Post('tasks/:id/unblock')
  @RequirePermissions(PERMISSIONS.KITCHEN_OPERATE)
  unblockTask(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') taskId: string,
    @Body(new ZodValidationPipe(unblockKitchenTaskSchema)) body: UnblockKitchenTaskInput,
  ): Promise<KitchenTaskDto> {
    return this.kitchenService.unblockTask(staff, taskId, body);
  }
}
