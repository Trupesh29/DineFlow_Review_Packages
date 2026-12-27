import { Body, Controller, Get, Inject, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  dismissServiceRequestSchema,
  serveReadyItemSchema,
  serviceRequestActionSchema,
  type DismissServiceRequestInput,
  type ReadyItemsResponseDto,
  type ServeReadyItemInput,
  type ServiceRequestActionInput,
  type ServiceRequestDto,
  type ServiceRequestsResponseDto,
  type StaffIdentityDto,
} from '@dineflow/contracts';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { PERMISSIONS } from '../auth/auth.constants.js';
import { CurrentStaff, RequirePermissions } from '../auth/decorators/decorators.js';
import { ServiceService } from './service.service.js';

@ApiTags('service')
@Controller('service')
export class ServiceController {
  constructor(@Inject(ServiceService) private readonly serviceService: ServiceService) {}

  @Get('ready-items')
  @RequirePermissions(PERMISSIONS.ORDERS_CONFIRM)
  listReadyItems(@CurrentStaff() staff: StaffIdentityDto): Promise<ReadyItemsResponseDto> {
    return this.serviceService.listReadyItems(staff);
  }

  @Post('ready-items/:id/serve')
  @RequirePermissions(PERMISSIONS.ORDERS_CONFIRM)
  serveReadyItem(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') taskId: string,
    @Body(new ZodValidationPipe(serveReadyItemSchema)) body: ServeReadyItemInput,
  ): Promise<{ id: string; servedAt: string; version: number }> {
    return this.serviceService.serveReadyItem(staff, taskId, body);
  }

  @Get('requests')
  @RequirePermissions(PERMISSIONS.ORDERS_CONFIRM)
  listRequests(
    @CurrentStaff() staff: StaffIdentityDto,
    @Query('status') status?: string,
  ): Promise<ServiceRequestsResponseDto> {
    return this.serviceService.listStaffRequests(staff, status);
  }

  @Post('requests/:id/acknowledge')
  @RequirePermissions(PERMISSIONS.ORDERS_CONFIRM)
  acknowledgeRequest(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') requestId: string,
    @Body(new ZodValidationPipe(serviceRequestActionSchema)) body: ServiceRequestActionInput,
  ): Promise<ServiceRequestDto> {
    return this.serviceService.acknowledgeRequest(staff, requestId, body);
  }

  @Post('requests/:id/complete')
  @RequirePermissions(PERMISSIONS.ORDERS_CONFIRM)
  completeRequest(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') requestId: string,
    @Body(new ZodValidationPipe(serviceRequestActionSchema)) body: ServiceRequestActionInput,
  ): Promise<ServiceRequestDto> {
    return this.serviceService.completeRequest(staff, requestId, body);
  }

  @Post('requests/:id/dismiss')
  @RequirePermissions(PERMISSIONS.ORDERS_CONFIRM)
  dismissRequest(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') requestId: string,
    @Body(new ZodValidationPipe(dismissServiceRequestSchema)) body: DismissServiceRequestInput,
  ): Promise<ServiceRequestDto> {
    return this.serviceService.dismissRequest(staff, requestId, body);
  }
}
