import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Patch, Post, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createMenuCategorySchema,
  createMenuItemSchema,
  createMenuVariantSchema,
  createModifierGroupSchema,
  toggleMenuAvailabilitySchema,
  updateMenuCategorySchema,
  updateMenuItemSchema,
  updateMenuVariantSchema,
  type CreateMenuCategoryInput,
  type CreateMenuItemInput,
  type CreateMenuVariantInput,
  type CreateModifierGroupInput,
  type StaffIdentityDto,
  type ToggleMenuAvailabilityInput,
  type UpdateMenuCategoryInput,
  type UpdateMenuItemInput,
  type UpdateMenuVariantInput,
} from '@dineflow/contracts';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { PERMISSIONS } from '../auth/auth.constants.js';
import { CurrentStaff, RequirePermissions } from '../auth/decorators/decorators.js';
import { MenuService } from './menu.service.js';

interface ReqWithId {
  requestId?: string;
}

@ApiTags('menu-config')
@Controller()
export class MenuController {
  constructor(@Inject(MenuService) private readonly menuService: MenuService) {}

  @Get('admin/menu')
  @RequirePermissions(PERMISSIONS.ADMIN_MANAGE)
  @ApiOperation({ summary: 'Get full restaurant menu catalog (categories, items, variants, modifiers)' })
  getAdminCatalog(@CurrentStaff() staff: StaffIdentityDto) {
    return this.menuService.getAdminCatalog(staff);
  }

  @Post('admin/menu/categories')
  @RequirePermissions(PERMISSIONS.ADMIN_MANAGE)
  @ApiOperation({ summary: 'Create a menu category' })
  createCategory(
    @CurrentStaff() staff: StaffIdentityDto,
    @Body(new ZodValidationPipe(createMenuCategorySchema)) body: CreateMenuCategoryInput,
    @Req() req: ReqWithId,
  ) {
    return this.menuService.createCategory(staff, body, req.requestId);
  }

  @Patch('admin/menu/categories/:id')
  @RequirePermissions(PERMISSIONS.ADMIN_MANAGE)
  @ApiOperation({ summary: 'Update or archive a menu category' })
  updateCategory(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateMenuCategorySchema)) body: UpdateMenuCategoryInput,
    @Req() req: ReqWithId,
  ) {
    return this.menuService.updateCategory(staff, id, body, req.requestId);
  }

  @Post('admin/menu/items')
  @RequirePermissions(PERMISSIONS.ADMIN_MANAGE)
  @ApiOperation({ summary: 'Create a menu item with station routing' })
  createItem(
    @CurrentStaff() staff: StaffIdentityDto,
    @Body(new ZodValidationPipe(createMenuItemSchema)) body: CreateMenuItemInput,
    @Req() req: ReqWithId,
  ) {
    return this.menuService.createItem(staff, body, req.requestId);
  }

  @Patch('admin/menu/items/:id')
  @RequirePermissions(PERMISSIONS.ADMIN_MANAGE)
  @ApiOperation({ summary: 'Update a menu item (increments pricingVersion on price change)' })
  updateItem(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateMenuItemSchema)) body: UpdateMenuItemInput,
    @Req() req: ReqWithId,
  ) {
    return this.menuService.updateItem(staff, id, body, req.requestId);
  }

  @Post('admin/menu/items/:id/variants')
  @RequirePermissions(PERMISSIONS.ADMIN_MANAGE)
  @ApiOperation({ summary: 'Add a portion/size variant to a menu item' })
  addVariant(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(createMenuVariantSchema)) body: CreateMenuVariantInput,
    @Req() req: ReqWithId,
  ) {
    return this.menuService.addVariant(staff, id, body, req.requestId);
  }

  @Patch('admin/menu/variants/:id')
  @RequirePermissions(PERMISSIONS.ADMIN_MANAGE)
  @ApiOperation({ summary: 'Update a menu variant' })
  updateVariant(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateMenuVariantSchema)) body: UpdateMenuVariantInput,
    @Req() req: ReqWithId,
  ) {
    return this.menuService.updateVariant(staff, id, body, req.requestId);
  }

  @Post('admin/menu/items/:id/modifier-groups')
  @RequirePermissions(PERMISSIONS.ADMIN_MANAGE)
  @ApiOperation({ summary: 'Add a modifier group and options to a menu item' })
  addModifierGroup(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(createModifierGroupSchema)) body: CreateModifierGroupInput,
    @Req() req: ReqWithId,
  ) {
    return this.menuService.addModifierGroup(staff, id, body, req.requestId);
  }

  @Post('admin/menu/items/:id/availability')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.ADMIN_MANAGE)
  @ApiOperation({ summary: 'Owner toggle for menu item availability' })
  adminToggleAvailability(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(toggleMenuAvailabilitySchema)) body: ToggleMenuAvailabilityInput,
    @Req() req: ReqWithId,
  ) {
    return this.menuService.toggleAvailability(staff, id, body, false, req.requestId);
  }

  @Post('kitchen/menu/items/:id/availability')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.KITCHEN_OPERATE)
  @ApiOperation({ summary: 'Kitchen station-scoped toggle for menu item availability' })
  kitchenToggleAvailability(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(toggleMenuAvailabilitySchema)) body: ToggleMenuAvailabilityInput,
    @Req() req: ReqWithId,
  ) {
    return this.menuService.toggleAvailability(staff, id, body, true, req.requestId);
  }
}
