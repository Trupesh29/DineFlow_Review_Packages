import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DineFlowApiError } from '@dineflow/api-client';
import type { MenuItemDto, OrderQuotationDto } from '@dineflow/contracts';
import { Button, Panel, StateBanner, StatusPill } from '@dineflow/ui';
import { opsApi } from '../../lib/api.ts';

function formatMoney(paiseStr: string): string {
  const p = Number(paiseStr);
  return `₹${(p / 100).toFixed(p % 100 === 0 ? 0 : 2)}`;
}

interface PosCartLine {
  lineKey: string;
  menuItemId: string;
  menuItemName: string;
  variantId: string | null;
  variantName: string | null;
  modifierOptionIds: string[];
  modifierNames: string[];
  quantity: number;
  unitPriceMinor: string;
  pricingVersion: number;
}

function buildLineKey(
  menuItemId: string,
  variantId: string | null,
  modifierOptionIds: string[],
): string {
  return `${menuItemId}::${variantId ?? 'BASE'}::${[...modifierOptionIds].sort().join(',')}`;
}

export function WaiterPosPanel({ initialSessionId }: { initialSessionId?: string | null }) {
  const qc = useQueryClient();
  const [selectedSessionId, setSelectedSessionId] = useState<string>(initialSessionId ?? '');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<PosCartLine[]>([]);
  const [customizingItem, setCustomizingItem] = useState<MenuItemDto | null>(null);
  const [selVariantId, setSelVariantId] = useState<string | null>(null);
  const [selOptionIds, setSelOptionIds] = useState<string[]>([]);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => crypto.randomUUID());
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null);

  const floorQuery = useQuery({
    queryKey: ['staff', 'floor'],
    queryFn: () => opsApi.getStaffFloor(),
    retry: false,
  });

  const menuQuery = useQuery({
    queryKey: ['staff', 'menu'],
    queryFn: () => opsApi.getStaffMenu(),
    retry: false,
  });

  const openTables = (floorQuery.data?.tables ?? []).filter(
    (t) => t.activeSession && t.activeSession.status === 'OPEN',
  );

  const activeTable =
    openTables.find((t) => t.activeSession?.id === selectedSessionId) ?? openTables[0] ?? null;
  const activeSessionId = activeTable?.activeSession?.id ?? '';

  const quotePayloadKey = cart.map((c) => `${c.lineKey}:${c.quantity}:${c.pricingVersion}`).join('|');
  const quoteQuery = useQuery<OrderQuotationDto, DineFlowApiError>({
    queryKey: ['staff', 'pos-quote', activeSessionId, quotePayloadKey],
    enabled: Boolean(activeSessionId) && cart.length > 0,
    retry: false,
    queryFn: () =>
      opsApi.quoteStaffPosOrder(activeSessionId, {
        items: cart.map((c) => ({
          menuItemId: c.menuItemId,
          variantId: c.variantId,
          modifierOptionIds: c.modifierOptionIds,
          quantity: c.quantity,
          expectedPricingVersion: c.pricingVersion,
        })),
      }),
  });

  const submitPosMutation = useMutation({
    mutationFn: () =>
      opsApi.createStaffPosOrder(
        activeSessionId,
        {
          items: cart.map((c) => ({
            menuItemId: c.menuItemId,
            variantId: c.variantId,
            modifierOptionIds: c.modifierOptionIds,
            quantity: c.quantity,
            expectedPricingVersion: c.pricingVersion,
          })),
        },
        idempotencyKey,
      ),
    onSuccess: (created) => {
      setCart([]);
      setIdempotencyKey(crypto.randomUUID());
      setFeedback({
        tone: 'success',
        message: `POS order ${created.displayNumber} for Table ${created.tableNumber} confirmed and sent to kitchen.`,
      });
      void qc.invalidateQueries({ queryKey: ['staff', 'orders'] });
      void qc.invalidateQueries({ queryKey: ['staff', 'floor'] });
    },
    onError: (err: Error) => {
      setFeedback({ tone: 'danger', message: err.message });
      void qc.invalidateQueries({ queryKey: ['staff', 'menu'] });
    },
  });

  const addSimpleOrOpenModal = (item: MenuItemDto) => {
    const activeVariants = item.variants.filter((v) => v.active);
    const activeGroups = item.modifierGroups.filter((g) => g.active);
    if (activeVariants.length === 0 && activeGroups.length === 0) {
      const lineKey = buildLineKey(item.id, null, []);
      setCart((prev) => {
        const idx = prev.findIndex((p) => p.lineKey === lineKey);
        if (idx >= 0) {
          return prev.map((p, i) => (i === idx ? { ...p, quantity: Math.min(20, p.quantity + 1) } : p));
        }
        return [
          ...prev,
          {
            lineKey,
            menuItemId: item.id,
            menuItemName: item.name,
            variantId: null,
            variantName: null,
            modifierOptionIds: [],
            modifierNames: [],
            quantity: 1,
            unitPriceMinor: item.basePriceMinor,
            pricingVersion: item.pricingVersion,
          },
        ];
      });
      return;
    }

    setCustomizingItem(item);
    setSelVariantId(activeVariants[0]?.id ?? null);
    const defaults: string[] = [];
    for (const g of activeGroups) {
      if (g.minSelect > 0) {
        const opts = g.options.filter((o) => o.active);
        for (let i = 0; i < Math.min(g.minSelect, opts.length); i++) {
          defaults.push(opts[i]!.id);
        }
      }
    }
    setSelOptionIds(defaults);
  };

  const confirmCustomItem = () => {
    if (!customizingItem) return;
    const activeVariants = customizingItem.variants.filter((v) => v.active);
    const activeGroups = customizingItem.modifierGroups.filter((g) => g.active);
    const variant = activeVariants.find((v) => v.id === selVariantId) ?? null;
    const opts = activeGroups.flatMap((g) => g.options.filter((o) => o.active && selOptionIds.includes(o.id)));
    const unitMinor =
      (variant ? BigInt(variant.priceMinor) : BigInt(customizingItem.basePriceMinor)) +
      opts.reduce((s, o) => s + BigInt(o.priceDeltaMinor), 0n);
    const lineKey = buildLineKey(
      customizingItem.id,
      variant ? variant.id : null,
      opts.map((o) => o.id),
    );
    setCart((prev) => {
      const idx = prev.findIndex((p) => p.lineKey === lineKey);
      if (idx >= 0) {
        return prev.map((p, i) => (i === idx ? { ...p, quantity: Math.min(20, p.quantity + 1) } : p));
      }
      return [
        ...prev,
        {
          lineKey,
          menuItemId: customizingItem.id,
          menuItemName: customizingItem.name,
          variantId: variant ? variant.id : null,
          variantName: variant ? variant.name : null,
          modifierOptionIds: opts.map((o) => o.id),
          modifierNames: opts.map((o) => o.name),
          quantity: 1,
          unitPriceMinor: unitMinor.toString(),
          pricingVersion: customizingItem.pricingVersion,
        },
      ];
    });
    setCustomizingItem(null);
  };

  if (floorQuery.isLoading || menuQuery.isLoading) {
    return (
      <Panel>
        <StateBanner tone="info" message="Loading Staff POS..." />
      </Panel>
    );
  }

  if (openTables.length === 0) {
    return (
      <Panel>
        <StateBanner
          tone="warning"
          message="No active OPEN dining sessions found. Open a table from Live floor before creating a Staff POS order."
        />
      </Panel>
    );
  }

  const categories = menuQuery.data?.categories ?? [];
  const allItems = menuQuery.data?.items ?? [];
  const trimmed = search.trim().toLowerCase();
  const filteredItems = allItems.filter((item) => {
    if (selectedCategoryId !== 'ALL' && item.categoryId !== selectedCategoryId) return false;
    if (
      trimmed &&
      !item.name.toLowerCase().includes(trimmed) &&
      !item.categoryName.toLowerCase().includes(trimmed)
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      {feedback && <StateBanner tone={feedback.tone} message={feedback.message} />}

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold">New table order</h2>
            <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
              Table {activeTable?.tableNumber} · {activeTable?.areaName} · Active visit
            </p>
          </div>
          <label className="text-xs font-semibold">
            Active table{' '}
            <select
              value={activeSessionId}
              onChange={(e) => {
                setSelectedSessionId(e.target.value);
                setCart([]);
                setIdempotencyKey(crypto.randomUUID());
                setFeedback(null);
              }}
              className="ml-1 rounded-lg border bg-white px-2.5 py-1.5 text-sm font-medium"
              style={{ borderColor: 'var(--df-border-subtle)' }}
            >
              {openTables.map((t) => (
                <option key={t.activeSession!.id} value={t.activeSession!.id}>
                  Table {t.tableNumber} ({t.areaName})
                </option>
              ))}
            </select>
          </label>
        </div>
      </Panel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${menuQuery.data?.restaurantName ?? ''} menu...`}
            aria-label="Search POS menu"
            className="w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm"
            style={{ borderColor: 'var(--df-border-subtle)' }}
          />

          <div className="flex gap-2 overflow-x-auto pb-1">
            <Button
              variant={selectedCategoryId === 'ALL' ? 'primary' : 'secondary'}
              className="shrink-0 whitespace-nowrap"
              onClick={() => setSelectedCategoryId('ALL')}
            >
              All
            </Button>
            {categories.map((cat) => (
              <Button
                key={cat.id}
                variant={selectedCategoryId === cat.id ? 'primary' : 'secondary'}
                className="shrink-0 whitespace-nowrap"
                onClick={() => setSelectedCategoryId(cat.id)}
              >
                {cat.name}
              </Button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {filteredItems.map((item) => {
              const isMrp = item.pricingStatus === 'PRICE_REQUIRED';
              const disabled = !item.available || isMrp;
              return (
                <Panel key={item.id} className="min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{item.name}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold" style={{ color: 'var(--df-brand-primary)' }}>
                          {isMrp ? 'MRP' : formatMoney(item.basePriceMinor)}
                        </span>
                        {isMrp ? (
                          <StatusPill tone="warning" label="Price required" />
                        ) : (
                          !item.available && <StatusPill tone="neutral" label="Sold out" />
                        )}
                      </div>
                    </div>
                    <Button
                      variant="secondary"
                      disabled={disabled}
                      aria-label={`Add ${item.name} to POS order`}
                      onClick={() => addSimpleOrOpenModal(item)}
                    >
                      + Add
                    </Button>
                  </div>
                </Panel>
              );
            })}
          </div>
        </div>

        <Panel className="h-fit min-w-0 lg:sticky lg:top-4">
          <h3 className="text-base font-bold">Current order</h3>
          <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
            Table {activeTable?.tableNumber} · Authorized staff entry
          </p>

          {cart.length === 0 ? (
            <div className="mt-4">
              <StateBanner tone="info" message="Select dishes from the menu to build an order." />
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              {quoteQuery.isError && <StateBanner tone="danger" message={quoteQuery.error.message} />}

              <div className="divide-y" style={{ borderColor: 'var(--df-border-subtle)' }}>
                {cart.map((line, idx) => {
                  const quoted = quoteQuery.data?.items[idx];
                  return (
                    <div key={line.lineKey} className="py-2">
                      <div className="flex items-start justify-between gap-2 text-sm">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">
                            {line.quantity} × {line.menuItemName}
                            {line.variantName ? ` (${line.variantName})` : ''}
                          </p>
                          {line.modifierNames.length > 0 && (
                            <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                              {line.modifierNames.join(', ')}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 font-semibold">
                          {quoted
                            ? formatMoney(quoted.lineAmountMinor)
                            : formatMoney(String(BigInt(line.unitPriceMinor) * BigInt(line.quantity)))}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          className="rounded border px-2 py-0.5 font-bold"
                          onClick={() =>
                            setCart((prev) =>
                              prev
                                .map((p) => (p.lineKey === line.lineKey ? { ...p, quantity: p.quantity - 1 } : p))
                                .filter((p) => p.quantity > 0),
                            )
                          }
                        >
                          −
                        </button>
                        <button
                          type="button"
                          className="rounded border px-2 py-0.5 font-bold"
                          onClick={() =>
                            setCart((prev) =>
                              prev.map((p) =>
                                p.lineKey === line.lineKey ? { ...p, quantity: Math.min(20, p.quantity + 1) } : p,
                              ),
                            )
                          }
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {quoteQuery.data && (
                <div className="space-y-1 border-t pt-2.5 text-sm" style={{ borderColor: 'var(--df-border-subtle)' }}>
                  <div className="flex justify-between font-bold">
                    <span>Food subtotal</span>
                    <span style={{ color: 'var(--df-brand-primary)' }}>
                      {formatMoney(quoteQuery.data.subtotalMinor)}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                    <span>Est. total incl. 5% demo tax</span>
                    <span>{formatMoney(quoteQuery.data.estimatedTotalMinor)}</span>
                  </div>
                </div>
              )}

              <Button
                className="w-full"
                disabled={submitPosMutation.isPending || quoteQuery.isLoading || quoteQuery.isError || !quoteQuery.data}
                onClick={() => submitPosMutation.mutate()}
              >
                {submitPosMutation.isPending ? 'Sending to kitchen...' : 'Confirm & send to kitchen'}
              </Button>
              <p className="text-center text-[11px]" style={{ color: 'var(--df-text-secondary)' }}>
                Authorized staff order entry. No guest credential is required.
              </p>
            </div>
          )}
        </Panel>
      </div>

      {customizingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">{customizingItem.name}</h3>
              <button
                type="button"
                onClick={() => setCustomizingItem(null)}
                className="rounded-lg px-2 py-1 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {customizingItem.variants.filter((v) => v.active).length > 0 && (
              <div className="mt-3 space-y-1.5">
                <p className="text-xs font-bold uppercase" style={{ color: 'var(--df-text-secondary)' }}>
                  Portion
                </p>
                {customizingItem.variants
                  .filter((v) => v.active)
                  .map((v) => (
                    <label key={v.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                      <span className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="pos-variant"
                          checked={selVariantId === v.id}
                          onChange={() => setSelVariantId(v.id)}
                        />
                        {v.name}
                      </span>
                      <span>{formatMoney(v.priceMinor)}</span>
                    </label>
                  ))}
              </div>
            )}

            {customizingItem.modifierGroups
              .filter((g) => g.active)
              .map((g) => (
                <div key={g.id} className="mt-3 space-y-1.5">
                  <p className="text-xs font-bold uppercase" style={{ color: 'var(--df-text-secondary)' }}>
                    {g.name} ({g.minSelect}–{g.maxSelect})
                  </p>
                  {g.options
                    .filter((o) => o.active)
                    .map((o) => {
                      const checked = selOptionIds.includes(o.id);
                      return (
                        <label key={o.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                          <span className="flex items-center gap-2">
                            <input
                              type={g.minSelect === 1 && g.maxSelect === 1 ? 'radio' : 'checkbox'}
                              name={`pos-group-${g.id}`}
                              checked={checked}
                              onChange={() => {
                                const groupIds = new Set(g.options.map((x) => x.id));
                                setSelOptionIds((prev) => {
                                  if (g.minSelect === 1 && g.maxSelect === 1) {
                                    return [...prev.filter((id) => !groupIds.has(id)), o.id];
                                  }
                                  if (checked) return prev.filter((id) => id !== o.id);
                                  const count = prev.filter((id) => groupIds.has(id)).length;
                                  if (count >= g.maxSelect) return prev;
                                  return [...prev, o.id];
                                });
                              }}
                            />
                            {o.name}
                          </span>
                          <span className="text-xs">+{formatMoney(o.priceDeltaMinor)}</span>
                        </label>
                      );
                    })}
                </div>
              ))}

            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setCustomizingItem(null)}>
                Cancel
              </Button>
              <Button onClick={confirmCustomItem}>Add to order</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
