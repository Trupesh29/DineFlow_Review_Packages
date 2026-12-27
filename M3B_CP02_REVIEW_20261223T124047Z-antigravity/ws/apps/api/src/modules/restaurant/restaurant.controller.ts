import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Patch, Post, Put, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createDiningAreaSchema,
  createKitchenStationSchema,
  createTableSchema,
  rotateTableQrSchema,
  updateDiningAreaSchema,
  updateKitchenStationSchema,
  updateRestaurantTaxSchema,
  updateStaffStationsSchema,
  updateTableSchema,
  type CreateDiningAreaInput,
  type CreateKitchenStationInput,
  type CreateTableInput,
  type RotateTableQrInput,
  type StaffIdentityDto,
  type UpdateDiningAreaInput,
  type UpdateKitchenStationInput,
  type UpdateRestaurantTaxInput,
  type UpdateStaffStationsInput,
  type UpdateTableInput,
} from '@dineflow/contracts';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { PERMISSIONS } from '../auth/auth.constants.js';
import { CurrentStaff, RequirePermissions } from '../auth/decorators/decorators.js';
import { RestaurantService } from './restaurant.service.js';

interface ReqWithId {
  requestId?: string;
}

@ApiTags('admin-restaurant')
@Controller('admin')
export class RestaurantController {
  constructor(@Inject(RestaurantService) private readonly restaurantService: RestaurantService) {}

  @Get('config')
  @RequirePermissions(PERMISSIONS.ADMIN_MANAGE)
  @ApiOperation({ summary: 'Get restaurant configuration, areas, tables, stations, staff, and audit history' })
  getConfig(@CurrentStaff() staff: StaffIdentityDto) {
    return this.restaurantService.getAdminConfig(staff);
  }

  @Patch('settings/tax')
  @RequirePermissions(PERMISSIONS.ADMIN_MANAGE)
  @ApiOperation({ summary: 'Update demonstration CGST/SGST basis points' })
  updateTax(
    @CurrentStaff() staff: StaffIdentityDto,
    @Body(new ZodValidationPipe(updateRestaurantTaxSchema)) body: UpdateRestaurantTaxInput,
    @Req() req: ReqWithId,
  ) {
    return this.restaurantService.updateDemoTaxSettings(staff, body, req.requestId);
  }

  @Post('dining-areas')
  @RequirePermissions(PERMISSIONS.ADMIN_MANAGE)
  @ApiOperation({ summary: 'Create a dining area' })
  createDiningArea(
    @CurrentStaff() staff: StaffIdentityDto,
    @Body(new ZodValidationPipe(createDiningAreaSchema)) body: CreateDiningAreaInput,
    @Req() req: ReqWithId,
  ) {
    return this.restaurantService.createDiningArea(staff, body, req.requestId);
  }

  @Patch('dining-areas/:id')
  @RequirePermissions(PERMISSIONS.ADMIN_MANAGE)
  @ApiOperation({ summary: 'Update a dining area' })
  updateDiningArea(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateDiningAreaSchema)) body: UpdateDiningAreaInput,
    @Req() req: ReqWithId,
  ) {
    return this.restaurantService.updateDiningArea(staff, id, body, req.requestId);
  }

  @Post('tables')
  @RequirePermissions(PERMISSIONS.ADMIN_MANAGE)
  @ApiOperation({ summary: 'Create a physical table with opaque QR identifier' })
  createTable(
    @CurrentStaff() staff: StaffIdentityDto,
    @Body(new ZodValidationPipe(createTableSchema)) body: CreateTableInput,
    @Req() req: ReqWithId,
  ) {
    return this.restaurantService.createTable(staff, body, req.requestId);
  }

  @Patch('tables/:id')
  @RequirePermissions(PERMISSIONS.ADMIN_MANAGE)
  @ApiOperation({ summary: 'Update physical table configuration' })
  updateTable(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateTableSchema)) body: UpdateTableInput,
    @Req() req: ReqWithId,
  ) {
    return this.restaurantService.updateTable(staff, id, body, req.requestId);
  }

  @Post('tables/:id/rotate-qr')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.ADMIN_MANAGE)
  @ApiOperation({ summary: 'Rotate a table permanent opaque QR identifier' })
  rotateTableQr(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(rotateTableQrSchema)) body: RotateTableQrInput,
    @Req() req: ReqWithId,
  ) {
    return this.restaurantService.rotateTableQr(staff, id, body, req.requestId);
  }

  @Post('stations')
  @RequirePermissions(PERMISSIONS.ADMIN_MANAGE)
  @ApiOperation({ summary: 'Create a kitchen station' })
  createStation(
    @CurrentStaff() staff: StaffIdentityDto,
    @Body(new ZodValidationPipe(createKitchenStationSchema)) body: CreateKitchenStationInput,
    @Req() req: ReqWithId,
  ) {
    return this.restaurantService.createStation(staff, body, req.requestId);
  }

  @Patch('stations/:id')
  @RequirePermissions(PERMISSIONS.ADMIN_MANAGE)
  @ApiOperation({ summary: 'Update a kitchen station' })
  updateStation(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateKitchenStationSchema)) body: UpdateKitchenStationInput,
    @Req() req: ReqWithId,
  ) {
    return this.restaurantService.updateStation(staff, id, body, req.requestId);
  }

  @Put('users/:id/stations')
  @RequirePermissions(PERMISSIONS.ADMIN_MANAGE)
  @ApiOperation({ summary: 'Assign kitchen stations to a kitchen staff member (F-03 enforced)' })
  updateStaffStations(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateStaffStationsSchema)) body: UpdateStaffStationsInput,
    @Req() req: ReqWithId,
  ) {
    return this.restaurantService.updateStaffStations(staff, id, body, req.requestId);
  }
}
