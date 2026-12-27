import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { OrderLineInput, OrderQuotationDto, QuotationLineDto } from '@dineflow/contracts';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';

export interface TaxPolicySnapshot {
  cgstBps: number;
  sgstBps: number;
  taxPolicyLabel: string;
}

export interface ComputedQuotationLine {
  menuItemId: string;
  menuItemName: string;
  stationId: string;
  stationName: string;
  prepTargetSeconds: number;
  variantId: string | null;
  variantName: string | null;
  quantity: number;
  unitPriceMinor: bigint;
  lineAmountMinor: bigint;
  pricingVersion: number;
  modifiers: Array<{
    modifierOptionId: string;
    name: string;
    priceDeltaMinor: bigint;
  }>;
  instructions: string | null;
}

export interface ComputedQuotation {
  lines: ComputedQuotationLine[];
  subtotalMinor: bigint;
  cgstBps: number;
  sgstBps: number;
  cgstMinor: bigint;
  sgstMinor: bigint;
  estimatedTotalMinor: bigint;
  taxPolicyLabel: string;
}

/**
 * G04-REQ-07: Half-up rounding to the nearest paisa using integer division.
 * componentTax = (S * taxBps + 5000) / 10000
 */
export function calculateDemoTaxComponent(subtotalMinor: bigint, taxBps: number): bigint {
  if (subtotalMinor < 0n) {
    throw new UnprocessableEntityException({
      error: { code: 'INVALID_MONETARY_AMOUNT', message: 'Subtotal cannot be negative.' },
    });
  }
  if (!Number.isInteger(taxBps) || taxBps < 0) {
    throw new UnprocessableEntityException({
      error: { code: 'INVALID_TAX_POLICY', message: 'Tax basis points must be a non-negative integer.' },
    });
  }
  return (subtotalMinor * BigInt(taxBps) + 5000n) / 10000n;
}

export function calculateConsolidatedTax(
  subtotalMinor: bigint,
  cgstBps: number,
  sgstBps: number,
): { cgstMinor: bigint; sgstMinor: bigint; totalMinor: bigint } {
  const cgstMinor = calculateDemoTaxComponent(subtotalMinor, cgstBps);
  const sgstMinor = calculateDemoTaxComponent(subtotalMinor, sgstBps);
  return {
    cgstMinor,
    sgstMinor,
    totalMinor: subtotalMinor + cgstMinor + sgstMinor,
  };
}

@Injectable()
export class MenuQuotationService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async quoteInTx(
    tx: Prisma.TransactionClient,
    restaurantId: string,
    itemsInput: OrderLineInput[],
    taxPolicy: TaxPolicySnapshot,
    options?: {
      lockMenuItems?: boolean;
      checkExpectedPricingVersion?: boolean;
    },
  ): Promise<ComputedQuotation> {
    if (itemsInput.length === 0) {
      throw new UnprocessableEntityException({
        error: { code: 'EMPTY_ORDER', message: 'At least one menu item is required.' },
      });
    }

    const uniqueMenuItemIds = [...new Set(itemsInput.map((l) => l.menuItemId))].sort();

    if (options?.lockMenuItems) {
      await tx.$queryRaw`
        SELECT id
        FROM menu_items
        WHERE restaurant_id = ${restaurantId}
          AND id IN (${Prisma.join(uniqueMenuItemIds)})
        ORDER BY id ASC
        FOR UPDATE
      `;
    }

    const menuItems = await tx.menuItem.findMany({
      where: {
        restaurantId,
        id: { in: uniqueMenuItemIds },
      },
      include: {
        category: true,
        station: true,
        variants: true,
        modifierGroups: {
          include: {
            options: true,
          },
        },
      },
    });

    const itemById = new Map(menuItems.map((m) => [m.id, m]));
    const computedLines: ComputedQuotationLine[] = [];
    let subtotalMinor = 0n;

    for (const line of itemsInput) {
      const item = itemById.get(line.menuItemId);
      if (!item) {
        throw new NotFoundException({
          error: {
            code: 'MENU_ITEM_NOT_FOUND',
            message: 'One or more selected menu items do not belong to this restaurant.',
          },
        });
      }

      if (item.archivedAt !== null || item.category.archivedAt !== null) {
        throw new ConflictException({
          error: {
            code: 'MENU_ITEM_UNAVAILABLE',
            message: `"${item.name}" is no longer on the active menu.`,
          },
        });
      }

      if (!item.station.active) {
        throw new ConflictException({
          error: {
            code: 'MENU_ITEM_UNAVAILABLE',
            message: `"${item.name}" cannot be routed because its kitchen station is inactive.`,
          },
        });
      }

      if (item.pricingStatus === 'PRICE_REQUIRED') {
        throw new ConflictException({
          error: {
            code: 'PRICE_CONFIGURATION_REQUIRED',
            message: `"${item.name}" is marked ask-staff-for-price (MRP) and cannot be ordered until priced.`,
          },
        });
      }

      if (!item.available) {
        throw new ConflictException({
          error: {
            code: 'MENU_ITEM_UNAVAILABLE',
            message: `"${item.name}" is currently sold out.`,
          },
        });
      }

      if (
        options?.checkExpectedPricingVersion &&
        line.expectedPricingVersion !== undefined &&
        line.expectedPricingVersion !== item.pricingVersion
      ) {
        throw new ConflictException({
          error: {
            code: 'PRICE_CHANGED',
            message: `Pricing or options for "${item.name}" changed. Please review the updated quotation.`,
          },
        });
      }

      // Variant validation
      const activeVariants = item.variants.filter((v) => v.active);
      let selectedVariant: (typeof item.variants)[number] | null = null;

      if (line.variantId) {
        const foundVariant = item.variants.find((v) => v.id === line.variantId);
        if (!foundVariant) {
          throw new UnprocessableEntityException({
            error: {
              code: 'INVALID_MENU_SELECTION',
              message: `Selected portion does not belong to "${item.name}".`,
            },
          });
        }
        if (!foundVariant.active) {
          throw new ConflictException({
            error: {
              code: 'MENU_ITEM_UNAVAILABLE',
              message: `Selected portion "${foundVariant.name}" for "${item.name}" is currently unavailable.`,
            },
          });
        }
        selectedVariant = foundVariant;
      } else if (activeVariants.length > 0) {
        throw new UnprocessableEntityException({
          error: {
            code: 'INVALID_MENU_SELECTION',
            message: `Please select a portion/variant for "${item.name}".`,
          },
        });
      }

      // Modifier validation
      const requestedOptionIds = line.modifierOptionIds ?? [];
      const uniqueRequestedOptionIds = new Set(requestedOptionIds);
      if (uniqueRequestedOptionIds.size !== requestedOptionIds.length) {
        throw new UnprocessableEntityException({
          error: {
            code: 'INVALID_MENU_SELECTION',
            message: `Duplicate modifier options selected for "${item.name}".`,
          },
        });
      }

      const activeGroups = item.modifierGroups.filter((g) => g.active);
      const optionById = new Map<
        string,
        { group: (typeof item.modifierGroups)[number]; option: (typeof item.modifierGroups)[number]['options'][number] }
      >();

      for (const group of item.modifierGroups) {
        for (const opt of group.options) {
          optionById.set(opt.id, { group, option: opt });
        }
      }

      const countByGroupId = new Map<string, number>();
      const selectedModifiers: ComputedQuotationLine['modifiers'] = [];
      let modifierDeltaSum = 0n;

      for (const optId of requestedOptionIds) {
        const match = optionById.get(optId);
        if (!match) {
          throw new UnprocessableEntityException({
            error: {
              code: 'INVALID_MENU_SELECTION',
              message: `Selected modifier option does not belong to "${item.name}".`,
            },
          });
        }
        if (!match.group.active || !match.option.active) {
          throw new ConflictException({
            error: {
              code: 'MENU_ITEM_UNAVAILABLE',
              message: `Modifier option "${match.option.name}" for "${item.name}" is currently unavailable.`,
            },
          });
        }
        countByGroupId.set(match.group.id, (countByGroupId.get(match.group.id) ?? 0) + 1);
        selectedModifiers.push({
          modifierOptionId: match.option.id,
          name: match.option.name,
          priceDeltaMinor: match.option.priceDeltaMinor,
        });
        modifierDeltaSum += match.option.priceDeltaMinor;
      }

      for (const group of activeGroups) {
        const count = countByGroupId.get(group.id) ?? 0;
        if (count < group.minSelect || count > group.maxSelect) {
          throw new UnprocessableEntityException({
            error: {
              code: 'INVALID_MENU_SELECTION',
              message: `Modifier group "${group.name}" for "${item.name}" requires between ${group.minSelect} and ${group.maxSelect} selection(s).`,
            },
          });
        }
      }

      const basePrice = selectedVariant ? selectedVariant.priceMinor : item.basePriceMinor;
      const unitPriceMinor = basePrice + modifierDeltaSum;
      const lineAmountMinor = unitPriceMinor * BigInt(line.quantity);
      subtotalMinor += lineAmountMinor;

      computedLines.push({
        menuItemId: item.id,
        menuItemName: item.name,
        stationId: item.stationId,
        stationName: item.station.name,
        prepTargetSeconds: item.prepTargetSeconds,
        variantId: selectedVariant ? selectedVariant.id : null,
        variantName: selectedVariant ? selectedVariant.name : null,
        quantity: line.quantity,
        unitPriceMinor,
        lineAmountMinor,
        pricingVersion: item.pricingVersion,
        modifiers: selectedModifiers,
        instructions: line.instructions?.trim() ? line.instructions.trim() : null,
      });
    }

    const tax = calculateConsolidatedTax(subtotalMinor, taxPolicy.cgstBps, taxPolicy.sgstBps);

    return {
      lines: computedLines,
      subtotalMinor,
      cgstBps: taxPolicy.cgstBps,
      sgstBps: taxPolicy.sgstBps,
      cgstMinor: tax.cgstMinor,
      sgstMinor: tax.sgstMinor,
      estimatedTotalMinor: tax.totalMinor,
      taxPolicyLabel: taxPolicy.taxPolicyLabel,
    };
  }

  async quotePublic(
    restaurantId: string,
    itemsInput: OrderLineInput[],
    taxPolicy: TaxPolicySnapshot,
  ): Promise<OrderQuotationDto> {
    const computed = await this.prisma.$transaction((tx) =>
      this.quoteInTx(tx, restaurantId, itemsInput, taxPolicy, {
        lockMenuItems: false,
        checkExpectedPricingVersion: false,
      }),
    );
    return this.toDto(computed);
  }

  toDto(computed: ComputedQuotation): OrderQuotationDto {
    const items: QuotationLineDto[] = computed.lines.map((l) => ({
      menuItemId: l.menuItemId,
      menuItemName: l.menuItemName,
      stationId: l.stationId,
      stationName: l.stationName,
      variantId: l.variantId,
      variantName: l.variantName,
      quantity: l.quantity,
      unitPriceMinor: l.unitPriceMinor.toString(),
      lineAmountMinor: l.lineAmountMinor.toString(),
      pricingVersion: l.pricingVersion,
      modifiers: l.modifiers.map((m) => ({
        modifierOptionId: m.modifierOptionId,
        name: m.name,
        priceDeltaMinor: m.priceDeltaMinor.toString(),
      })),
      instructions: l.instructions,
    }));

    return {
      items,
      subtotalMinor: computed.subtotalMinor.toString(),
      demoCgstBps: computed.cgstBps,
      demoSgstBps: computed.sgstBps,
      cgstMinor: computed.cgstMinor.toString(),
      sgstMinor: computed.sgstMinor.toString(),
      estimatedTotalMinor: computed.estimatedTotalMinor.toString(),
      taxPolicyLabel: computed.taxPolicyLabel,
      currency: 'INR',
    };
  }
}
