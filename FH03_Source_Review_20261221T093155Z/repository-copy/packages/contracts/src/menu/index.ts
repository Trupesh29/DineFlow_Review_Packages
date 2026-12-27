import { z } from 'zod';

export const menuItemPricingStatusSchema = z.enum(['FIXED', 'PRICE_REQUIRED']);
export type MenuItemPricingStatusDto = z.infer<typeof menuItemPricingStatusSchema>;

export const moneyMinorStringSchema = z
  .string()
  .regex(/^\d{1,12}$/, 'Monetary amount must be a nonnegative integer string in paise');

export const createMenuCategorySchema = z
  .object({
    name: z.string().trim().min(1, 'Category name is required').max(80),
    sortOrder: z.number().int().min(0).max(1000).default(0),
  })
  .strict();
export type CreateMenuCategoryInput = z.infer<typeof createMenuCategorySchema>;

export const updateMenuCategorySchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    sortOrder: z.number().int().min(0).max(1000).optional(),
    archived: z.boolean().optional(),
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type UpdateMenuCategoryInput = z.infer<typeof updateMenuCategorySchema>;

export interface MenuCategoryDto {
  id: string;
  restaurantId: string;
  name: string;
  sortOrder: number;
  archivedAt: string | null;
  version: number;
}

export const createMenuVariantSchema = z
  .object({
    name: z.string().trim().min(1, 'Variant name is required').max(60),
    priceMinor: moneyMinorStringSchema,
    active: z.boolean().default(true),
  })
  .strict();
export type CreateMenuVariantInput = z.infer<typeof createMenuVariantSchema>;

export const updateMenuVariantSchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    priceMinor: moneyMinorStringSchema.optional(),
    active: z.boolean().optional(),
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type UpdateMenuVariantInput = z.infer<typeof updateMenuVariantSchema>;

export interface MenuVariantDto {
  id: string;
  menuItemId: string;
  name: string;
  priceMinor: string;
  active: boolean;
  version: number;
}

export const createModifierOptionSchema = z
  .object({
    name: z.string().trim().min(1, 'Option name is required').max(60),
    priceDeltaMinor: moneyMinorStringSchema,
    active: z.boolean().default(true),
  })
  .strict();
export type CreateModifierOptionInput = z.infer<typeof createModifierOptionSchema>;

export const createModifierGroupSchema = z
  .object({
    name: z.string().trim().min(1, 'Group name is required').max(60),
    minSelect: z.number().int().min(0).max(10),
    maxSelect: z.number().int().min(1).max(10),
    options: z.array(createModifierOptionSchema).min(1).max(20),
  })
  .strict()
  .refine((g) => g.maxSelect >= g.minSelect, {
    message: 'maxSelect must be greater than or equal to minSelect',
    path: ['maxSelect'],
  });
export type CreateModifierGroupInput = z.infer<typeof createModifierGroupSchema>;

export interface ModifierOptionDto {
  id: string;
  groupId: string;
  name: string;
  priceDeltaMinor: string;
  active: boolean;
  version: number;
}

export interface ModifierGroupDto {
  id: string;
  menuItemId: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  active: boolean;
  version: number;
  options: ModifierOptionDto[];
}

export const createMenuItemSchema = z
  .object({
    categoryId: z.string().uuid(),
    stationId: z.string().uuid(),
    name: z.string().trim().min(1, 'Dish name is required').max(120),
    description: z.string().trim().max(500).nullable().optional(),
    basePriceMinor: moneyMinorStringSchema,
    prepTargetSeconds: z.number().int().min(30).max(7200).default(900),
    dietaryTags: z.array(z.string().trim().min(1).max(32)).max(10).default([]),
    allergens: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
    available: z.boolean().default(true),
    pricingStatus: menuItemPricingStatusSchema.default('FIXED'),
  })
  .strict()
  .refine((v) => v.pricingStatus !== 'PRICE_REQUIRED' || v.available === false, {
    message: 'Items with PRICE_REQUIRED cannot be created as available',
    path: ['available'],
  });
export type CreateMenuItemInput = z.infer<typeof createMenuItemSchema>;

export const updateMenuItemSchema = z
  .object({
    categoryId: z.string().uuid().optional(),
    stationId: z.string().uuid().optional(),
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    basePriceMinor: moneyMinorStringSchema.optional(),
    prepTargetSeconds: z.number().int().min(30).max(7200).optional(),
    dietaryTags: z.array(z.string().trim().min(1).max(32)).max(10).optional(),
    allergens: z.array(z.string().trim().min(1).max(40)).max(15).optional(),
    available: z.boolean().optional(),
    archived: z.boolean().optional(),
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type UpdateMenuItemInput = z.infer<typeof updateMenuItemSchema>;

export const toggleMenuAvailabilitySchema = z
  .object({
    available: z.boolean(),
    reason: z.string().trim().max(200).optional(),
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export type ToggleMenuAvailabilityInput = z.infer<typeof toggleMenuAvailabilitySchema>;

export interface MenuItemDto {
  id: string;
  restaurantId: string;
  categoryId: string;
  categoryName: string;
  stationId: string;
  stationName: string;
  name: string;
  description: string | null;
  basePriceMinor: string;
  pricingStatus: MenuItemPricingStatusDto;
  sourcePriceType: string;
  sortOrder: number;
  imageKey: string | null;
  prepTargetSeconds: number;
  dietaryTags: string[];
  allergens: string[];
  available: boolean;
  archivedAt: string | null;
  pricingVersion: number;
  version: number;
  variants: MenuVariantDto[];
  modifierGroups: ModifierGroupDto[];
}

export interface AdminMenuCatalogDto {
  categories: MenuCategoryDto[];
  items: MenuItemDto[];
}
