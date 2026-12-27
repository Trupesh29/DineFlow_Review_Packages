import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type {
  AdminMenuCatalogDto,
  CreateMenuCategoryInput,
  CreateMenuItemInput,
  CreateMenuVariantInput,
  CreateModifierGroupInput,
  MenuCategoryDto,
  MenuItemDto,
  MenuVariantDto,
  ModifierGroupDto,
  StaffIdentityDto,
  ToggleMenuAvailabilityInput,
  UpdateMenuCategoryInput,
  UpdateMenuItemInput,
  UpdateMenuVariantInput,
} from '@dineflow/contracts';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';

function isUniqueViolation(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

@Injectable()
export class MenuService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private mapItem(
    item: Prisma.MenuItemGetPayload<{
      include: {
        category: true;
        station: true;
        variants: true;
        modifierGroups: { include: { options: true } };
      };
    }>,
  ): MenuItemDto {
    return {
      id: item.id,
      restaurantId: item.restaurantId,
      categoryId: item.categoryId,
      categoryName: item.category.name,
      stationId: item.stationId,
      stationName: item.station.name,
      name: item.name,
      description: item.description,
      basePriceMinor: item.basePriceMinor.toString(),
      pricingStatus: item.pricingStatus,
      sourcePriceType: item.sourcePriceType,
      sortOrder: item.sortOrder,
      imageKey: item.imageKey,
      prepTargetSeconds: item.prepTargetSeconds,
      dietaryTags: item.dietaryTags,
      allergens: item.allergens,
      available: item.available,
      archivedAt: item.archivedAt ? item.archivedAt.toISOString() : null,
      pricingVersion: item.pricingVersion,
      version: item.version,
      variants: item.variants.map((v) => ({
        id: v.id,
        menuItemId: v.menuItemId,
        name: v.name,
        priceMinor: v.priceMinor.toString(),
        active: v.active,
        version: v.version,
      })),
      modifierGroups: item.modifierGroups.map((g) => ({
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
    };
  }

  async getAdminCatalog(staff: StaffIdentityDto): Promise<AdminMenuCatalogDto> {
    const [categories, items] = await Promise.all([
      this.prisma.menuCategory.findMany({
        where: { restaurantId: staff.restaurantId },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.menuItem.findMany({
        where: { restaurantId: staff.restaurantId },
        include: {
          category: true,
          station: true,
          variants: { orderBy: { name: 'asc' } },
          modifierGroups: {
            orderBy: { name: 'asc' },
            include: { options: { orderBy: { name: 'asc' } } },
          },
        },
        orderBy: [{ category: { sortOrder: 'asc' } }, { sortOrder: 'asc' }, { name: 'asc' }],
      }),
    ]);

    return {
      categories: categories.map((c) => ({
        id: c.id,
        restaurantId: c.restaurantId,
        name: c.name,
        sortOrder: c.sortOrder,
        archivedAt: c.archivedAt ? c.archivedAt.toISOString() : null,
        version: c.version,
      })),
      items: items.map((i) => this.mapItem(i)),
    };
  }

  async createCategory(
    staff: StaffIdentityDto,
    input: CreateMenuCategoryInput,
    requestId?: string,
  ): Promise<MenuCategoryDto> {
    try {
      const cat = await this.prisma.$transaction(async (tx) => {
        const created = await tx.menuCategory.create({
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
            action: 'admin.menu_category.created',
            targetType: 'menu_category',
            targetId: created.id,
            requestId: requestId ?? null,
            details: { name: created.name, sortOrder: created.sortOrder },
          },
        });
        return created;
      });
      return {
        id: cat.id,
        restaurantId: cat.restaurantId,
        name: cat.name,
        sortOrder: cat.sortOrder,
        archivedAt: cat.archivedAt ? cat.archivedAt.toISOString() : null,
        version: cat.version,
      };
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException({
          error: { code: 'DUPLICATE_CATEGORY_NAME', message: 'A menu category with this name already exists.' },
        });
      }
      throw err;
    }
  }

  async updateCategory(
    staff: StaffIdentityDto,
    categoryId: string,
    input: UpdateMenuCategoryInput,
    requestId?: string,
  ): Promise<MenuCategoryDto> {
    try {
      const cat = await this.prisma.$transaction(async (tx) => {
        const existing = await tx.menuCategory.findFirst({
          where: { id: categoryId, restaurantId: staff.restaurantId },
        });
        if (!existing) {
          throw new NotFoundException({ error: { code: 'CATEGORY_NOT_FOUND', message: 'Menu category not found.' } });
        }
        if (input.archived === true) {
          const activeItems = await tx.menuItem.count({
            where: { categoryId, restaurantId: staff.restaurantId, archivedAt: null },
          });
          if (activeItems > 0) {
            throw new ConflictException({
              error: {
                code: 'CATEGORY_IN_USE',
                message: 'Cannot archive a category that still has non-archived menu items.',
              },
            });
          }
        }
        const res = await tx.menuCategory.updateMany({
          where: { id: categoryId, restaurantId: staff.restaurantId, version: input.expectedVersion },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
            ...(input.archived !== undefined ? { archivedAt: input.archived ? new Date() : null } : {}),
            version: { increment: 1 },
          },
        });
        if (res.count === 0) {
          throw new ConflictException({
            error: { code: 'STALE_VERSION', message: 'Menu category was modified. Refresh and retry.' },
          });
        }
        const updated = await tx.menuCategory.findUniqueOrThrow({ where: { id: categoryId } });
        await tx.auditLog.create({
          data: {
            restaurantId: staff.restaurantId,
            actorType: 'STAFF',
            actorId: staff.id,
            action: 'admin.menu_category.updated',
            targetType: 'menu_category',
            targetId: updated.id,
            requestId: requestId ?? null,
            details: { name: updated.name, archivedAt: updated.archivedAt },
          },
        });
        return updated;
      });
      return {
        id: cat.id,
        restaurantId: cat.restaurantId,
        name: cat.name,
        sortOrder: cat.sortOrder,
        archivedAt: cat.archivedAt ? cat.archivedAt.toISOString() : null,
        version: cat.version,
      };
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException({
          error: { code: 'DUPLICATE_CATEGORY_NAME', message: 'A menu category with this name already exists.' },
        });
      }
      throw err;
    }
  }

  async createItem(staff: StaffIdentityDto, input: CreateMenuItemInput, requestId?: string): Promise<MenuItemDto> {
    const item = await this.prisma.$transaction(async (tx) => {
      // An interactive Prisma transaction is backed by one pg client. Keep its
      // queries sequential so the adapter never schedules concurrent queries
      // on the same PostgreSQL client.
      const category = await tx.menuCategory.findFirst({
        where: { id: input.categoryId, restaurantId: staff.restaurantId },
      });
      const station = await tx.kitchenStation.findFirst({
        where: { id: input.stationId, restaurantId: staff.restaurantId },
      });
      if (!category || category.archivedAt) {
        throw new UnprocessableEntityException({
          error: { code: 'INVALID_CATEGORY', message: 'Target menu category is missing or archived.' },
        });
      }
      if (!station || !station.active) {
        throw new UnprocessableEntityException({
          error: { code: 'INVALID_STATION', message: 'Target kitchen station is missing or inactive.' },
        });
      }
      const created = await tx.menuItem.create({
        data: {
          restaurantId: staff.restaurantId,
          categoryId: category.id,
          stationId: station.id,
          name: input.name,
          description: input.description ?? null,
          basePriceMinor: BigInt(input.basePriceMinor),
          pricingStatus: input.pricingStatus ?? 'FIXED',
          sourcePriceType: input.pricingStatus === 'PRICE_REQUIRED' ? 'MRP' : 'FIXED',
          prepTargetSeconds: input.prepTargetSeconds,
          dietaryTags: input.dietaryTags,
          allergens: input.allergens,
          available: input.pricingStatus === 'PRICE_REQUIRED' ? false : input.available,
        },
        include: {
          category: true,
          station: true,
          variants: true,
          modifierGroups: { include: { options: true } },
        },
      });
      await tx.auditLog.create({
        data: {
          restaurantId: staff.restaurantId,
          actorType: 'STAFF',
          actorId: staff.id,
          action: 'admin.menu_item.created',
          targetType: 'menu_item',
          targetId: created.id,
          requestId: requestId ?? null,
          details: { name: created.name, basePriceMinor: created.basePriceMinor.toString(), stationId: station.id },
        },
      });
      return created;
    });
    return this.mapItem(item);
  }

  async updateItem(
    staff: StaffIdentityDto,
    itemId: string,
    input: UpdateMenuItemInput,
    requestId?: string,
  ): Promise<MenuItemDto> {
    const item = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM menu_items WHERE id = ${itemId} AND restaurant_id = ${staff.restaurantId} FOR UPDATE`;
      const existing = await tx.menuItem.findFirst({
        where: { id: itemId, restaurantId: staff.restaurantId },
      });
      if (!existing) {
        throw new NotFoundException({ error: { code: 'MENU_ITEM_NOT_FOUND', message: 'Menu item not found.' } });
      }
      if (input.categoryId !== undefined) {
        const cat = await tx.menuCategory.findFirst({
          where: { id: input.categoryId, restaurantId: staff.restaurantId },
        });
        if (!cat || cat.archivedAt) {
          throw new UnprocessableEntityException({
            error: { code: 'INVALID_CATEGORY', message: 'Target menu category is missing or archived.' },
          });
        }
      }
      if (input.stationId !== undefined) {
        const st = await tx.kitchenStation.findFirst({
          where: { id: input.stationId, restaurantId: staff.restaurantId },
        });
        if (!st || !st.active) {
          throw new UnprocessableEntityException({
            error: { code: 'INVALID_STATION', message: 'Target kitchen station is missing or inactive.' },
          });
        }
      }

      const nextPrice = input.basePriceMinor !== undefined ? BigInt(input.basePriceMinor) : undefined;
      const priceChanged = nextPrice !== undefined && nextPrice !== existing.basePriceMinor;
      const nextPricingStatus =
        existing.pricingStatus === 'PRICE_REQUIRED' && nextPrice !== undefined && nextPrice > 0n
          ? 'FIXED'
          : existing.pricingStatus;

      if (nextPricingStatus === 'PRICE_REQUIRED' && input.available === true) {
        throw new UnprocessableEntityException({
          error: {
            code: 'PRICE_CONFIGURATION_REQUIRED',
            message: 'Configure a positive selling price before making this item available.',
          },
        });
      }

      const res = await tx.menuItem.updateMany({
        where: { id: itemId, restaurantId: staff.restaurantId, version: input.expectedVersion },
        data: {
          ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
          ...(input.stationId !== undefined ? { stationId: input.stationId } : {}),
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(nextPrice !== undefined ? { basePriceMinor: nextPrice } : {}),
          ...(nextPricingStatus !== existing.pricingStatus ? { pricingStatus: nextPricingStatus } : {}),
          ...(input.prepTargetSeconds !== undefined ? { prepTargetSeconds: input.prepTargetSeconds } : {}),
          ...(input.dietaryTags !== undefined ? { dietaryTags: input.dietaryTags } : {}),
          ...(input.allergens !== undefined ? { allergens: input.allergens } : {}),
          ...(input.available !== undefined ? { available: input.available } : {}),
          ...(input.archived !== undefined ? { archivedAt: input.archived ? new Date() : null } : {}),
          ...(priceChanged || nextPricingStatus !== existing.pricingStatus ? { pricingVersion: { increment: 1 } } : {}),
          version: { increment: 1 },
        },
      });
      if (res.count === 0) {
        throw new ConflictException({
          error: { code: 'STALE_VERSION', message: 'Menu item was modified by another user. Refresh and retry.' },
        });
      }
      const updated = await tx.menuItem.findUniqueOrThrow({
        where: { id: itemId },
        include: {
          category: true,
          station: true,
          variants: { orderBy: { name: 'asc' } },
          modifierGroups: { orderBy: { name: 'asc' }, include: { options: { orderBy: { name: 'asc' } } } },
        },
      });
      await tx.auditLog.create({
        data: {
          restaurantId: staff.restaurantId,
          actorType: 'STAFF',
          actorId: staff.id,
          action: 'admin.menu_item.updated',
          targetType: 'menu_item',
          targetId: updated.id,
          requestId: requestId ?? null,
          details: {
            name: updated.name,
            basePriceMinor: updated.basePriceMinor.toString(),
            pricingStatus: updated.pricingStatus,
            pricingVersion: updated.pricingVersion,
            available: updated.available,
          },
        },
      });
      return updated;
    });
    return this.mapItem(item);
  }

  async addVariant(
    staff: StaffIdentityDto,
    itemId: string,
    input: CreateMenuVariantInput,
    requestId?: string,
  ): Promise<MenuVariantDto> {
    try {
      const variant = await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM menu_items WHERE id = ${itemId} AND restaurant_id = ${staff.restaurantId} FOR UPDATE`;
        const item = await tx.menuItem.findFirst({
          where: { id: itemId, restaurantId: staff.restaurantId },
        });
        if (!item) {
          throw new NotFoundException({ error: { code: 'MENU_ITEM_NOT_FOUND', message: 'Menu item not found.' } });
        }
        const created = await tx.menuVariant.create({
          data: {
            restaurantId: staff.restaurantId,
            menuItemId: item.id,
            name: input.name,
            priceMinor: BigInt(input.priceMinor),
            active: input.active,
          },
        });
        await tx.menuItem.update({
          where: { id: item.id },
          data: { pricingVersion: { increment: 1 }, version: { increment: 1 } },
        });
        await tx.auditLog.create({
          data: {
            restaurantId: staff.restaurantId,
            actorType: 'STAFF',
            actorId: staff.id,
            action: 'admin.menu_variant.created',
            targetType: 'menu_variant',
            targetId: created.id,
            requestId: requestId ?? null,
            details: { menuItemId: item.id, name: created.name, priceMinor: created.priceMinor.toString() },
          },
        });
        return created;
      });
      return {
        id: variant.id,
        menuItemId: variant.menuItemId,
        name: variant.name,
        priceMinor: variant.priceMinor.toString(),
        active: variant.active,
        version: variant.version,
      };
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException({
          error: { code: 'DUPLICATE_VARIANT_NAME', message: 'A variant with this name already exists for this dish.' },
        });
      }
      throw err;
    }
  }

  async updateVariant(
    staff: StaffIdentityDto,
    variantId: string,
    input: UpdateMenuVariantInput,
    requestId?: string,
  ): Promise<MenuVariantDto> {
    const variant = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.menuVariant.findFirst({
        where: { id: variantId, restaurantId: staff.restaurantId },
      });
      if (!existing) {
        throw new NotFoundException({ error: { code: 'VARIANT_NOT_FOUND', message: 'Menu variant not found.' } });
      }
      await tx.$queryRaw`SELECT id FROM menu_items WHERE id = ${existing.menuItemId} AND restaurant_id = ${staff.restaurantId} FOR UPDATE`;
      const nextPrice = input.priceMinor !== undefined ? BigInt(input.priceMinor) : undefined;
      const priceChanged = nextPrice !== undefined && nextPrice !== existing.priceMinor;
      const activeChanged = input.active !== undefined && input.active !== existing.active;
      const res = await tx.menuVariant.updateMany({
        where: { id: variantId, restaurantId: staff.restaurantId, version: input.expectedVersion },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(nextPrice !== undefined ? { priceMinor: nextPrice } : {}),
          ...(input.active !== undefined ? { active: input.active } : {}),
          version: { increment: 1 },
        },
      });
      if (res.count === 0) {
        throw new ConflictException({
          error: { code: 'STALE_VERSION', message: 'Menu variant was modified. Refresh and retry.' },
        });
      }
      if (priceChanged || activeChanged) {
        await tx.menuItem.update({
          where: { id: existing.menuItemId },
          data: { pricingVersion: { increment: 1 }, version: { increment: 1 } },
        });
      }
      const updated = await tx.menuVariant.findUniqueOrThrow({ where: { id: variantId } });
      await tx.auditLog.create({
        data: {
          restaurantId: staff.restaurantId,
          actorType: 'STAFF',
          actorId: staff.id,
          action: 'admin.menu_variant.updated',
          targetType: 'menu_variant',
          targetId: updated.id,
          requestId: requestId ?? null,
          details: { name: updated.name, priceMinor: updated.priceMinor.toString(), active: updated.active },
        },
      });
      return updated;
    });
    return {
      id: variant.id,
      menuItemId: variant.menuItemId,
      name: variant.name,
      priceMinor: variant.priceMinor.toString(),
      active: variant.active,
      version: variant.version,
    };
  }

  async addModifierGroup(
    staff: StaffIdentityDto,
    itemId: string,
    input: CreateModifierGroupInput,
    requestId?: string,
  ): Promise<ModifierGroupDto> {
    try {
      const group = await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM menu_items WHERE id = ${itemId} AND restaurant_id = ${staff.restaurantId} FOR UPDATE`;
        const item = await tx.menuItem.findFirst({
          where: { id: itemId, restaurantId: staff.restaurantId },
        });
        if (!item) {
          throw new NotFoundException({ error: { code: 'MENU_ITEM_NOT_FOUND', message: 'Menu item not found.' } });
        }
        const created = await tx.modifierGroup.create({
          data: {
            restaurantId: staff.restaurantId,
            menuItemId: item.id,
            name: input.name,
            minSelect: input.minSelect,
            maxSelect: input.maxSelect,
            options: {
              create: input.options.map((o) => ({
                name: o.name,
                priceDeltaMinor: BigInt(o.priceDeltaMinor),
                active: o.active,
              })),
            },
          },
          include: { options: { orderBy: { name: 'asc' } } },
        });
        await tx.menuItem.update({
          where: { id: item.id },
          data: { pricingVersion: { increment: 1 }, version: { increment: 1 } },
        });
        await tx.auditLog.create({
          data: {
            restaurantId: staff.restaurantId,
            actorType: 'STAFF',
            actorId: staff.id,
            action: 'admin.modifier_group.created',
            targetType: 'modifier_group',
            targetId: created.id,
            requestId: requestId ?? null,
            details: { menuItemId: item.id, name: created.name, optionCount: created.options.length },
          },
        });
        return created;
      });
      return {
        id: group.id,
        menuItemId: group.menuItemId,
        name: group.name,
        minSelect: group.minSelect,
        maxSelect: group.maxSelect,
        active: group.active,
        version: group.version,
        options: group.options.map((o) => ({
          id: o.id,
          groupId: o.groupId,
          name: o.name,
          priceDeltaMinor: o.priceDeltaMinor.toString(),
          active: o.active,
          version: o.version,
        })),
      };
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException({
          error: { code: 'DUPLICATE_MODIFIER_NAME', message: 'Duplicate modifier group or option name.' },
        });
      }
      throw err;
    }
  }

  async toggleAvailability(
    staff: StaffIdentityDto,
    itemId: string,
    input: ToggleMenuAvailabilityInput,
    enforceStationScope: boolean,
    requestId?: string,
  ): Promise<MenuItemDto> {
    const item = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM menu_items WHERE id = ${itemId} AND restaurant_id = ${staff.restaurantId} FOR UPDATE`;
      const existing = await tx.menuItem.findFirst({
        where: { id: itemId, restaurantId: staff.restaurantId },
      });
      if (!existing) {
        throw new NotFoundException({ error: { code: 'MENU_ITEM_NOT_FOUND', message: 'Menu item not found.' } });
      }
      if (enforceStationScope) {
        const assigned = staff.assignedStations.some((s) => s.id === existing.stationId);
        if (!assigned) {
          throw new ForbiddenException({
            error: {
              code: 'STATION_FORBIDDEN',
              message: 'You are not assigned to the kitchen station for this dish.',
            },
          });
        }
      }
      if (existing.pricingStatus === 'PRICE_REQUIRED' && input.available === true) {
        throw new UnprocessableEntityException({
          error: {
            code: 'PRICE_CONFIGURATION_REQUIRED',
            message: 'Configure a selling price before making this item available.',
          },
        });
      }
      const res = await tx.menuItem.updateMany({
        where: { id: itemId, restaurantId: staff.restaurantId, version: input.expectedVersion },
        data: { available: input.available, version: { increment: 1 } },
      });
      if (res.count === 0) {
        throw new ConflictException({
          error: { code: 'STALE_VERSION', message: 'Menu item was modified. Refresh and retry.' },
        });
      }
      const updated = await tx.menuItem.findUniqueOrThrow({
        where: { id: itemId },
        include: {
          category: true,
          station: true,
          variants: { orderBy: { name: 'asc' } },
          modifierGroups: { orderBy: { name: 'asc' }, include: { options: { orderBy: { name: 'asc' } } } },
        },
      });
      await tx.auditLog.create({
        data: {
          restaurantId: staff.restaurantId,
          actorType: 'STAFF',
          actorId: staff.id,
          action: enforceStationScope ? 'kitchen.menu_item.availability_updated' : 'admin.menu_item.availability_updated',
          targetType: 'menu_item',
          targetId: updated.id,
          requestId: requestId ?? null,
          details: { available: updated.available, reason: input.reason ?? null },
        },
      });
      return updated;
    });
    return this.mapItem(item);
  }
}
