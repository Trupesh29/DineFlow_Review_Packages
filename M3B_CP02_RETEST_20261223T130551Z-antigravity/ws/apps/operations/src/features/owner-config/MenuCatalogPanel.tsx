import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AdminKitchenStationDto, MenuCategoryDto, MenuItemDto } from '@dineflow/contracts';
import { Button, Panel, StateBanner, StatusPill } from '@dineflow/ui';
import { opsApi } from '../../lib/api.ts';

function formatRupees(paiseStr: string): string {
  const paise = Number(paiseStr);
  return `₹${(paise / 100).toFixed(paise % 100 === 0 ? 0 : 2)}`;
}

export function MenuCatalogPanel({
  categories,
  items,
  stations,
}: {
  categories: MenuCategoryDto[];
  items: MenuItemDto[];
  stations: AdminKitchenStationDto[];
}) {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<'all' | 'available' | 'soldout' | 'price_required'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [selectedItemId, setSelectedItemId] = useState<string>(items[0]?.id ?? '');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newDishName, setNewDishName] = useState('');
  const [newDishPriceRupees, setNewDishPriceRupees] = useState('250');
  const [newDishCategoryId, setNewDishCategoryId] = useState(categories[0]?.id ?? '');
  const [newDishStationId, setNewDishStationId] = useState(stations[0]?.id ?? '');
  const [editPriceRupees, setEditPriceRupees] = useState('');
  const [editStationId, setEditStationId] = useState('');
  const [variantName, setVariantName] = useState('');
  const [variantPriceRupees, setVariantPriceRupees] = useState('');
  const [modGroupName, setModGroupName] = useState('');
  const [modOptionName, setModOptionName] = useState('');
  const [modOptionPriceRupees, setModOptionPriceRupees] = useState('20');
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin', 'menu'] });

  const filteredItems = items.filter((item) => {
    if (filter === 'available' && (item.pricingStatus === 'PRICE_REQUIRED' || !item.available)) return false;
    if (filter === 'soldout' && (item.pricingStatus === 'PRICE_REQUIRED' || item.available)) return false;
    if (filter === 'price_required' && item.pricingStatus !== 'PRICE_REQUIRED') return false;
    if (categoryFilter !== 'ALL' && item.categoryId !== categoryFilter) return false;
    if (search.trim() && !item.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
    return true;
  });

  const availableCount = items.filter((i) => i.pricingStatus === 'FIXED' && i.available).length;
  const soldOutCount = items.filter((i) => i.pricingStatus === 'FIXED' && !i.available).length;
  const priceRequiredCount = items.filter((i) => i.pricingStatus === 'PRICE_REQUIRED').length;

  const selectedItem = items.find((i) => i.id === selectedItemId) ?? filteredItems[0] ?? null;

  const createCategoryMut = useMutation({
    mutationFn: () => opsApi.createMenuCategory({ name: newCategoryName.trim(), sortOrder: categories.length + 1 }),
    onSuccess: (created) => {
      setNewCategoryName('');
      setNewDishCategoryId(created.id);
      setFeedback({ tone: 'success', message: `Category "${created.name}" created.` });
      void invalidate();
    },
    onError: (err: Error) => setFeedback({ tone: 'danger', message: err.message }),
  });

  const createItemMut = useMutation({
    mutationFn: () =>
      opsApi.createMenuItem({
        categoryId: newDishCategoryId || (categories[0]?.id ?? ''),
        stationId: newDishStationId || (stations[0]?.id ?? ''),
        name: newDishName.trim(),
        basePriceMinor: String(Math.round(Number(newDishPriceRupees) * 100)),
        prepTargetSeconds: 900,
        dietaryTags: ['Veg'],
        allergens: [],
        available: true,
        pricingStatus: 'FIXED',
      }),
    onSuccess: (created) => {
      setNewDishName('');
      setSelectedItemId(created.id);
      setFeedback({ tone: 'success', message: `Dish "${created.name}" added to catalog.` });
      void invalidate();
    },
    onError: (err: Error) => setFeedback({ tone: 'danger', message: err.message }),
  });

  const updateItemMut = useMutation({
    mutationFn: (item: MenuItemDto) => {
      const nextRupees = editPriceRupees !== '' ? Number(editPriceRupees) : Number(item.basePriceMinor) / 100;
      const nextPriceMinor = String(Math.round(nextRupees * 100));
      return opsApi.updateMenuItem(item.id, {
        basePriceMinor: nextPriceMinor,
        stationId: editStationId || item.stationId,
        ...(item.pricingStatus === 'PRICE_REQUIRED' && nextRupees > 0 ? { available: true } : {}),
        expectedVersion: item.version,
      });
    },
    onSuccess: (updated) => {
      setEditPriceRupees('');
      setEditStationId('');
      setFeedback({
        tone: 'success',
        message: `Saved "${updated.name}" (pricing v${updated.pricingVersion}).`,
      });
      void invalidate();
    },
    onError: (err: Error) => setFeedback({ tone: 'danger', message: err.message }),
  });

  const toggleAvailMut = useMutation({
    mutationFn: (item: MenuItemDto) =>
      opsApi.adminToggleMenuAvailability(item.id, {
        available: !item.available,
        expectedVersion: item.version,
      }),
    onSuccess: (updated) => {
      setFeedback({
        tone: 'success',
        message: `"${updated.name}" marked ${updated.available ? 'Available' : 'Sold out'}.`,
      });
      void invalidate();
    },
    onError: (err: Error) => setFeedback({ tone: 'danger', message: err.message }),
  });

  const addVariantMut = useMutation({
    mutationFn: (item: MenuItemDto) =>
      opsApi.addMenuVariant(item.id, {
        name: variantName.trim(),
        priceMinor: String(Math.round(Number(variantPriceRupees) * 100)),
        active: true,
      }),
    onSuccess: (v) => {
      setVariantName('');
      setVariantPriceRupees('');
      setFeedback({ tone: 'success', message: `Variant "${v.name}" added.` });
      void invalidate();
    },
    onError: (err: Error) => setFeedback({ tone: 'danger', message: err.message }),
  });

  const addModGroupMut = useMutation({
    mutationFn: (item: MenuItemDto) =>
      opsApi.addModifierGroup(item.id, {
        name: modGroupName.trim(),
        minSelect: 0,
        maxSelect: 1,
        options: [
          {
            name: modOptionName.trim(),
            priceDeltaMinor: String(Math.round(Number(modOptionPriceRupees || '0') * 100)),
            active: true,
          },
        ],
      }),
    onSuccess: (g) => {
      setModGroupName('');
      setModOptionName('');
      setFeedback({ tone: 'success', message: `Modifier group "${g.name}" added.` });
      void invalidate();
    },
    onError: (err: Error) => setFeedback({ tone: 'danger', message: err.message }),
  });

  return (
    <div className="min-w-0 space-y-4">
      {feedback && <StateBanner tone={feedback.tone} message={feedback.message} />}

      <div className="grid gap-3 sm:grid-cols-4">
        <Panel>
          <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>Menu items</p>
          <p className="mt-1 text-2xl font-bold">{items.length}</p>
        </Panel>
        <Panel>
          <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>Available</p>
          <p className="mt-1 text-2xl font-bold">{availableCount}</p>
        </Panel>
        <Panel>
          <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>Sold out</p>
          <p className="mt-1 text-2xl font-bold">{soldOutCount}</p>
        </Panel>
        <Panel>
          <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>Price required</p>
          <p className="mt-1 text-2xl font-bold">{priceRequiredCount}</p>
        </Panel>
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-12 xl:items-start">
        <div className="min-w-0 xl:col-span-7">
          <Panel>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search menu..."
                aria-label="Search menu"
                className="rounded-lg border px-3 py-1.5 text-sm"
                style={{ borderColor: 'var(--df-border-control)' }}
              />
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-lg border bg-white px-2.5 py-1.5 text-sm"
                style={{ borderColor: 'var(--df-border-control)' }}
              >
                <option value="ALL">All categories ({categories.length})</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              {(['all', 'available', 'soldout', 'price_required'] as const).map((tab) => (
                <Button
                  key={tab}
                  variant={filter === tab ? 'primary' : 'secondary'}
                  onClick={() => setFilter(tab)}
                >
                  {tab === 'all'
                    ? 'All'
                    : tab === 'available'
                      ? 'Available'
                      : tab === 'soldout'
                        ? 'Sold out'
                        : 'Price required'}
                </Button>
              ))}
            </div>

            <div className="mt-4 max-h-[460px] min-w-0 overflow-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="sticky top-0 bg-white">
                  <tr className="border-b text-xs" style={{ borderColor: 'var(--df-border-subtle)', color: 'var(--df-text-secondary)' }}>
                    <th className="py-2 pr-3">Dish</th>
                    <th className="py-2 pr-3">Category</th>
                    <th className="py-2 pr-3">Station</th>
                    <th className="py-2 pr-3">Price</th>
                    <th className="py-2">Availability</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item) => {
                    const isPriceReq = item.pricingStatus === 'PRICE_REQUIRED';
                    return (
                      <tr
                        key={item.id}
                        onClick={() => {
                          setSelectedItemId(item.id);
                          setEditPriceRupees(isPriceReq ? '' : String(Number(item.basePriceMinor) / 100));
                          setEditStationId(item.stationId);
                        }}
                        className="cursor-pointer border-b transition-colors"
                        style={{
                          borderColor: 'var(--df-border-subtle)',
                          backgroundColor: selectedItem?.id === item.id ? 'var(--df-brand-subtle)' : undefined,
                        }}
                      >
                        <td className="py-2.5 pr-3 font-medium">{item.name}</td>
                        <td className="py-2.5 pr-3">{item.categoryName}</td>
                        <td className="py-2.5 pr-3">{item.stationName}</td>
                        <td className="py-2.5 pr-3">
                          {isPriceReq ? (
                            <span className="font-semibold" style={{ color: 'var(--df-brand-primary)' }}>MRP</span>
                          ) : (
                            formatRupees(item.basePriceMinor)
                          )}
                        </td>
                        <td className="py-2.5">
                          {isPriceReq ? (
                            <StatusPill tone="warning" label="Price required" />
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleAvailMut.mutate(item);
                              }}
                            >
                              <StatusPill
                                tone={item.available ? 'success' : 'neutral'}
                                label={item.available ? 'Available' : 'Sold out'}
                              />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <div className="min-w-0 xl:col-span-5 xl:sticky xl:top-4">
          {selectedItem && (
            <Panel>
              <h3 className="text-base font-bold">Item editor · {selectedItem.name}</h3>
              {selectedItem.pricingStatus === 'PRICE_REQUIRED' && (
                <div className="mt-2">
                  <StateBanner
                    tone="warning"
                    message="Listed at M.R.P. in source menu. Configure a selling price (₹) and save to make this item orderable."
                  />
                </div>
              )}
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold" htmlFor="edit-dish-price">
                    {selectedItem.pricingStatus === 'PRICE_REQUIRED' ? 'Configure selling price (₹)' : 'Base price (₹)'}
                  </label>
                  <input
                    id="edit-dish-price"
                    type="number"
                    min={0}
                    step="1"
                    placeholder={selectedItem.pricingStatus === 'PRICE_REQUIRED' ? 'Enter ₹ price' : undefined}
                    value={
                      editPriceRupees !== ''
                        ? editPriceRupees
                        : selectedItem.pricingStatus === 'PRICE_REQUIRED'
                          ? ''
                          : String(Number(selectedItem.basePriceMinor) / 100)
                    }
                    onChange={(e) => setEditPriceRupees(e.target.value)}
                    className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                    style={{ borderColor: 'var(--df-border-control)' }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold" htmlFor="edit-dish-station">
                    Kitchen station
                  </label>
                  <select
                    id="edit-dish-station"
                    value={editStationId || selectedItem.stationId}
                    onChange={(e) => setEditStationId(e.target.value)}
                    className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                    style={{ borderColor: 'var(--df-border-control)' }}
                  >
                    {stations.filter((s) => s.active).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <Button
                    disabled={
                      updateItemMut.isPending ||
                      (selectedItem.pricingStatus === 'PRICE_REQUIRED' && (!editPriceRupees || Number(editPriceRupees) <= 0))
                    }
                    onClick={() => updateItemMut.mutate(selectedItem)}
                  >
                    {updateItemMut.isPending
                      ? 'Saving...'
                      : selectedItem.pricingStatus === 'PRICE_REQUIRED'
                        ? 'Save price & enable'
                        : 'Save item'}
                  </Button>
                </div>
              </div>

              <div className="mt-4 grid gap-4 border-t pt-4" style={{ borderColor: 'var(--df-border-subtle)' }}>
                <div>
                  <p className="text-xs font-semibold">Variants ({selectedItem.variants.length})</p>
                  <ul className="mt-1 space-y-1 text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                    {selectedItem.variants.map((v) => (
                      <li key={v.id}>{v.name} — {formatRupees(v.priceMinor)}</li>
                    ))}
                  </ul>
                  <div className="mt-2 flex gap-2">
                    <input
                      type="text"
                      placeholder="Variant (e.g., Half)"
                      value={variantName}
                      onChange={(e) => setVariantName(e.target.value)}
                      className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                      style={{ borderColor: 'var(--df-border-control)' }}
                    />
                    <input
                      type="number"
                      placeholder="₹"
                      value={variantPriceRupees}
                      onChange={(e) => setVariantPriceRupees(e.target.value)}
                      className="w-24 rounded-lg border px-2.5 py-1.5 text-xs"
                      style={{ borderColor: 'var(--df-border-control)' }}
                    />
                    <Button
                      variant="secondary"
                      disabled={!variantName.trim() || !variantPriceRupees || addVariantMut.isPending}
                      onClick={() => addVariantMut.mutate(selectedItem)}
                    >
                      Add
                    </Button>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold">Modifier groups ({selectedItem.modifierGroups.length})</p>
                  <ul className="mt-1 space-y-1 text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                    {selectedItem.modifierGroups.map((g) => (
                      <li key={g.id}>
                        {g.name}: {g.options.map((o) => `${o.name} (+${formatRupees(o.priceDeltaMinor)})`).join(', ')}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <input
                      type="text"
                      placeholder="Group (e.g., Add-ons)"
                      value={modGroupName}
                      onChange={(e) => setModGroupName(e.target.value)}
                      className="flex-1 rounded-lg border px-2.5 py-1.5 text-xs"
                      style={{ borderColor: 'var(--df-border-control)' }}
                    />
                    <input
                      type="text"
                      placeholder="Option (e.g., Extra Cheese)"
                      value={modOptionName}
                      onChange={(e) => setModOptionName(e.target.value)}
                      className="flex-1 rounded-lg border px-2.5 py-1.5 text-xs"
                      style={{ borderColor: 'var(--df-border-control)' }}
                    />
                    <input
                      type="number"
                      placeholder="+₹"
                      value={modOptionPriceRupees}
                      onChange={(e) => setModOptionPriceRupees(e.target.value)}
                      className="w-20 rounded-lg border px-2.5 py-1.5 text-xs"
                      style={{ borderColor: 'var(--df-border-control)' }}
                    />
                    <Button
                      variant="secondary"
                      disabled={!modGroupName.trim() || !modOptionName.trim() || addModGroupMut.isPending}
                      onClick={() => addModGroupMut.mutate(selectedItem)}
                    >
                      Add
                    </Button>
                  </div>
                </div>
              </div>
            </Panel>
          )}
        </div>
      </div>

      <Panel>
        <h3 className="text-sm font-bold">Add category or dish</h3>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (newCategoryName.trim()) createCategoryMut.mutate();
            }}
            className="space-y-2 rounded-lg border p-3"
            style={{ borderColor: 'var(--df-border-subtle)' }}
          >
            <label className="block text-xs font-semibold" htmlFor="new-cat-name">New category</label>
            <input
              id="new-cat-name"
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="e.g., Desserts"
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ borderColor: 'var(--df-border-control)' }}
            />
            <Button type="submit" disabled={createCategoryMut.isPending || !newCategoryName.trim()}>
              Add category
            </Button>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (newDishName.trim()) createItemMut.mutate();
            }}
            className="space-y-2 rounded-lg border p-3"
            style={{ borderColor: 'var(--df-border-subtle)' }}
          >
            <label className="block text-xs font-semibold" htmlFor="new-dish-name">New dish</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                id="new-dish-name"
                type="text"
                value={newDishName}
                onChange={(e) => setNewDishName(e.target.value)}
                placeholder="e.g., Gulab Jamun"
                className="rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'var(--df-border-control)' }}
              />
              <input
                aria-label="New dish price in rupees"
                type="number"
                min={0}
                value={newDishPriceRupees}
                onChange={(e) => setNewDishPriceRupees(e.target.value)}
                className="rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'var(--df-border-control)' }}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="New dish category"
                value={newDishCategoryId || (categories[0]?.id ?? '')}
                onChange={(e) => setNewDishCategoryId(e.target.value)}
                className="rounded-lg border bg-white px-3 py-2 text-sm"
                style={{ borderColor: 'var(--df-border-control)' }}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <select
                aria-label="New dish station"
                value={newDishStationId || (stations[0]?.id ?? '')}
                onChange={(e) => setNewDishStationId(e.target.value)}
                className="rounded-lg border bg-white px-3 py-2 text-sm"
                style={{ borderColor: 'var(--df-border-control)' }}
              >
                {stations.filter((s) => s.active).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <Button type="submit" disabled={createItemMut.isPending || !newDishName.trim() || categories.length === 0}>
              Add dish
            </Button>
          </form>
        </div>
      </Panel>
    </div>
  );
}
