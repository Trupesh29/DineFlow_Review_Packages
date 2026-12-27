import { useEffect, useState } from 'react';
import type { MenuItemDto } from '@dineflow/contracts';
import { Button, StatusPill } from '@dineflow/ui';
import type { CartLineItem } from '../cart/cartStore.ts';

function formatRupees(paiseStr: string | bigint): string {
  const p = typeof paiseStr === 'bigint' ? Number(paiseStr) : Number(paiseStr);
  return `₹${(p / 100).toFixed(p % 100 === 0 ? 0 : 2)}`;
}

export function DishDetailSheet({
  item,
  canOrder,
  initialLine,
  onClose,
  onConfirm,
}: {
  item: MenuItemDto;
  canOrder: boolean;
  initialLine?: CartLineItem | null;
  onClose: () => void;
  onConfirm: (payload: {
    menuItemId: string;
    menuItemName: string;
    variantId: string | null;
    variantName: string | null;
    modifierOptionIds: string[];
    modifierNames: string[];
    quantity: number;
    unitPriceMinor: string;
    pricingVersion: number;
    instructions: string | null;
  }) => void;
}) {
  const activeVariants = item.variants.filter((v) => v.active);
  const activeGroups = item.modifierGroups.filter((g) => g.active);

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(() => {
    if (initialLine?.variantId && activeVariants.some((v) => v.id === initialLine.variantId)) {
      return initialLine.variantId;
    }
    return activeVariants[0]?.id ?? null;
  });

  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>(() => {
    if (initialLine) return initialLine.modifierOptionIds;
    const defaults: string[] = [];
    for (const g of activeGroups) {
      if (g.minSelect > 0) {
        const activeOpts = g.options.filter((o) => o.active);
        for (let i = 0; i < Math.min(g.minSelect, activeOpts.length); i++) {
          defaults.push(activeOpts[i]!.id);
        }
      }
    }
    return defaults;
  });

  const [quantity, setQuantity] = useState<number>(initialLine?.quantity ?? 1);
  const [instructions, setInstructions] = useState<string>(initialLine?.instructions ?? '');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const toggleOption = (groupId: string, optionId: string, maxSelect: number, minSelect: number) => {
    const group = activeGroups.find((g) => g.id === groupId);
    if (!group) return;
    const groupOptionIds = new Set(group.options.map((o) => o.id));

    setSelectedOptionIds((prev) => {
      const isSelected = prev.includes(optionId);
      if (maxSelect === 1 && minSelect === 1) {
        return [...prev.filter((id) => !groupOptionIds.has(id)), optionId];
      }
      if (isSelected) {
        return prev.filter((id) => id !== optionId);
      }
      const currentInGroup = prev.filter((id) => groupOptionIds.has(id));
      if (currentInGroup.length >= maxSelect) {
        if (maxSelect === 1) {
          return [...prev.filter((id) => !groupOptionIds.has(id)), optionId];
        }
        return prev;
      }
      return [...prev, optionId];
    });
  };

  const selectedVariant = activeVariants.find((v) => v.id === selectedVariantId) ?? null;
  const baseMinor = selectedVariant ? BigInt(selectedVariant.priceMinor) : BigInt(item.basePriceMinor);

  const selectedOptions = activeGroups.flatMap((g) =>
    g.options.filter((o) => o.active && selectedOptionIds.includes(o.id)),
  );
  const modDeltaMinor = selectedOptions.reduce((sum, o) => sum + BigInt(o.priceDeltaMinor), 0n);
  const unitMinor = baseMinor + modDeltaMinor;
  const lineMinor = unitMinor * BigInt(quantity);

  const missingGroups = activeGroups.filter((g) => {
    const groupOptIds = new Set(g.options.map((o) => o.id));
    const count = selectedOptionIds.filter((id) => groupOptIds.has(id)).length;
    return count < g.minSelect || count > g.maxSelect;
  });

  const isPriceRequired = item.pricingStatus === 'PRICE_REQUIRED';
  const isUnavailable = !item.available || isPriceRequired;
  const variantMissing = activeVariants.length > 0 && !selectedVariant;
  const canSubmit = canOrder && !isUnavailable && !variantMissing && missingGroups.length === 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dish-sheet-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="max-h-[90vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:max-w-lg sm:rounded-2xl"
        style={{ color: 'var(--df-text-primary)', fontFamily: 'var(--df-font-ui)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--df-brand-primary)' }}>
              {item.categoryName}
            </p>
            <h2 id="dish-sheet-title" className="mt-0.5 text-xl font-bold">
              {item.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customization"
            className="rounded-lg px-2.5 py-1 text-sm font-semibold"
            style={{ backgroundColor: 'var(--df-neutral-surface)', color: 'var(--df-text-primary)' }}
          >
            ✕
          </button>
        </div>

        {item.imageKey && (
          <img
            src={item.imageKey}
            alt={item.name}
            className="mt-3 h-44 w-full rounded-xl border object-cover"
            style={{ borderColor: 'var(--df-border-subtle)' }}
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-base font-bold" style={{ color: 'var(--df-brand-primary)' }}>
            {isPriceRequired ? 'Ask staff for price (MRP)' : formatRupees(unitMinor)}
          </span>
          {!item.available && !isPriceRequired && <StatusPill tone="neutral" label="Sold out" />}
          {item.dietaryTags.map((tag) => (
            <StatusPill key={tag} tone="success" label={tag} />
          ))}
        </div>

        {item.description && (
          <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--df-text-secondary)' }}>
            {item.description}
          </p>
        )}

        {activeVariants.length > 0 && (
          <fieldset className="mt-4 space-y-2 border-t pt-3" style={{ borderColor: 'var(--df-border-subtle)' }}>
            <legend className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--df-text-secondary)' }}>
              Choose portion (Required)
            </legend>
            <div className="grid gap-2">
              {activeVariants.map((v) => {
                const checked = selectedVariantId === v.id;
                return (
                  <label
                    key={v.id}
                    className="flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5 text-sm"
                    style={{
                      borderColor: checked ? 'var(--df-brand-primary)' : 'var(--df-border-subtle)',
                      backgroundColor: checked ? 'var(--df-brand-subtle)' : 'var(--df-surface)',
                    }}
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <input
                        type="radio"
                        name="variant"
                        checked={checked}
                        onChange={() => setSelectedVariantId(v.id)}
                      />
                      {v.name}
                    </span>
                    <span className="font-semibold">{formatRupees(v.priceMinor)}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        {activeGroups.map((group) => {
          const activeOpts = group.options.filter((o) => o.active);
          if (activeOpts.length === 0) return null;
          const isSingleRequired = group.minSelect === 1 && group.maxSelect === 1;
          return (
            <fieldset
              key={group.id}
              className="mt-4 space-y-2 border-t pt-3"
              style={{ borderColor: 'var(--df-border-subtle)' }}
            >
              <legend className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--df-text-secondary)' }}>
                {group.name} ·{' '}
                {group.minSelect > 0
                  ? `Required (${group.minSelect}–${group.maxSelect})`
                  : `Optional (up to ${group.maxSelect})`}
              </legend>
              <div className="grid gap-2">
                {activeOpts.map((opt) => {
                  const checked = selectedOptionIds.includes(opt.id);
                  const delta = BigInt(opt.priceDeltaMinor);
                  return (
                    <label
                      key={opt.id}
                      className="flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5 text-sm"
                      style={{
                        borderColor: checked ? 'var(--df-brand-primary)' : 'var(--df-border-subtle)',
                        backgroundColor: checked ? 'var(--df-brand-subtle)' : 'var(--df-surface)',
                      }}
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <input
                          type={isSingleRequired ? 'radio' : 'checkbox'}
                          name={`group-${group.id}`}
                          checked={checked}
                          onChange={() => toggleOption(group.id, opt.id, group.maxSelect, group.minSelect)}
                        />
                        {opt.name}
                      </span>
                      <span className="text-xs font-semibold" style={{ color: 'var(--df-text-secondary)' }}>
                        {delta === 0n ? 'Included' : `+${formatRupees(delta)}`}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          );
        })}

        <div className="mt-4 border-t pt-3" style={{ borderColor: 'var(--df-border-subtle)' }}>
          <label className="block text-xs font-semibold" style={{ color: 'var(--df-text-secondary)' }}>
            Kitchen note (optional)
            <input
              type="text"
              maxLength={240}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="e.g., less spicy, extra chutney"
              className="mt-1 w-full rounded-xl border px-3 py-2 text-sm"
              style={{ borderColor: 'var(--df-border-subtle)' }}
            />
          </label>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 rounded-xl border px-2 py-1" style={{ borderColor: 'var(--df-border-subtle)' }}>
            <button
              type="button"
              aria-label="Decrease quantity"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="h-8 w-8 rounded-lg font-bold"
            >
              −
            </button>
            <span className="w-6 text-center text-sm font-bold">{quantity}</span>
            <button
              type="button"
              aria-label="Increase quantity"
              onClick={() => setQuantity((q) => Math.min(20, q + 1))}
              className="h-8 w-8 rounded-lg font-bold"
            >
              +
            </button>
          </div>

          <Button
            className="flex-1"
            disabled={!canSubmit}
            onClick={() =>
              onConfirm({
                menuItemId: item.id,
                menuItemName: item.name,
                variantId: selectedVariant ? selectedVariant.id : null,
                variantName: selectedVariant ? selectedVariant.name : null,
                modifierOptionIds: selectedOptions.map((o) => o.id),
                modifierNames: selectedOptions.map((o) => o.name),
                quantity,
                unitPriceMinor: unitMinor.toString(),
                pricingVersion: item.pricingVersion,
                instructions: instructions.trim() ? instructions.trim() : null,
              })
            }
          >
            {!canOrder
              ? 'Table not open for ordering'
              : isUnavailable
                ? 'Unavailable'
                : missingGroups.length > 0
                  ? `Select ${missingGroups[0]!.name}`
                  : `${initialLine ? 'Update' : 'Add to order'} · ${formatRupees(lineMinor)}`}
          </Button>
        </div>
      </div>
    </div>
  );
}
