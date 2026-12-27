import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { QrCode, RefreshCw } from 'lucide-react';
import type { DiningAreaDto, GuestAddressDto, RestaurantTableDto } from '@dineflow/contracts';
import { Button, Panel, StateBanner, StatusPill } from '@dineflow/ui';
import { opsApi } from '../../lib/api.ts';
import { tableStatusPresentation } from '../../lib/tableStatus.ts';
import { isPrintable, PrintCodesButton, TableQrCode } from './TableQrCode.tsx';

export function TablesAndAreasPanel({
  areas,
  tables,
  guestAddress,
}: {
  areas: DiningAreaDto[];
  tables: RestaurantTableDto[];
  guestAddress: GuestAddressDto | null;
}) {
  const qc = useQueryClient();
  const [selectedTableId, setSelectedTableId] = useState<string>(tables[0]?.id ?? '');
  const [areaName, setAreaName] = useState('');
  const [tableNumber, setTableNumber] = useState('');
  const [tableAreaId, setTableAreaId] = useState(areas[0]?.id ?? '');
  const [tableCapacity, setTableCapacity] = useState('4');
  const [editCapacity, setEditCapacity] = useState('');
  const [confirmRotateId, setConfirmRotateId] = useState<string | null>(null);
  const [rotateReason, setRotateReason] = useState('');
  const [rotateFeedback, setRotateFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null);

  const selectedTable = tables.find((t) => t.id === selectedTableId) ?? tables[0] ?? null;

  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin', 'config'] });

  const createAreaMut = useMutation({
    mutationFn: () => opsApi.createDiningArea({ name: areaName.trim(), sortOrder: areas.length + 1 }),
    onSuccess: (created) => {
      setAreaName('');
      setTableAreaId(created.id);
      setFeedback({ tone: 'success', message: `Dining area "${created.name}" created.` });
      void invalidate();
    },
    onError: (err: Error) => setFeedback({ tone: 'danger', message: err.message }),
  });

  const createTableMut = useMutation({
    mutationFn: () =>
      opsApi.createTable({
        areaId: tableAreaId || (areas[0]?.id ?? ''),
        tableNumber: tableNumber.trim(),
        capacity: Number(tableCapacity),
      }),
    onSuccess: (created) => {
      setTableNumber('');
      setSelectedTableId(created.id);
      setFeedback({ tone: 'success', message: `Table ${created.tableNumber} created.` });
      void invalidate();
    },
    onError: (err: Error) => setFeedback({ tone: 'danger', message: err.message }),
  });

  const updateTableMut = useMutation({
    mutationFn: (vars: { table: RestaurantTableDto; capacity?: number; active?: boolean }) =>
      opsApi.updateTable(vars.table.id, {
        ...(vars.capacity !== undefined ? { capacity: vars.capacity } : {}),
        ...(vars.active !== undefined ? { active: vars.active } : {}),
        expectedVersion: vars.table.version,
      }),
    onSuccess: (updated) => {
      setEditCapacity('');
      setFeedback({ tone: 'success', message: `Table ${updated.tableNumber} updated.` });
      void invalidate();
    },
    onError: (err: Error) => setFeedback({ tone: 'danger', message: err.message }),
  });

  const rotateQrMut = useMutation({
    mutationFn: (table: RestaurantTableDto) =>
      opsApi.rotateTableQr(table.id, { expectedVersion: table.version, reason: rotateReason.trim() }),
    onSuccess: (updated) => {
      setConfirmRotateId(null);
      setRotateReason('');
      setRotateFeedback({
        tone: 'success',
        message: `Table ${updated.tableNumber} has a new QR code. The old one no longer works: print and place the new one.`,
      });
      void invalidate();
    },
    onError: (err: Error) => {
      setRotateFeedback({ tone: 'danger', message: err.message });
      void invalidate();
    },
  });

  return (
    <div className="space-y-4">
      {feedback && <StateBanner tone={feedback.tone} message={feedback.message} />}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Panel>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold">Dining areas & physical tables</h2>
                <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                  {tables.length} tables across {areas.length} dining areas · Permanent QR locators (not proof of presence)
                </p>
              </div>
              <PrintCodesButton tables={tables} testOnly={guestAddress?.testOnly ?? true}>
                Print all QR codes ({tables.filter(isPrintable).length})
              </PrintCodesButton>
            </div>

            {areas.length === 0 ? (
              <div className="mt-4">
                <StateBanner tone="info" message="No dining areas configured yet. Create an area below first." />
              </div>
            ) : (
              <div className="mt-4 space-y-5">
                {areas.map((area) => {
                  const areaTables = tables.filter((t) => t.areaId === area.id);
                  return (
                    <div key={area.id}>
                      <h3 className="text-sm font-semibold">{area.name}</h3>
                      {areaTables.length === 0 ? (
                        <p className="mt-1 text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                          No tables in this area yet.
                        </p>
                      ) : (
                        <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                          {areaTables.map((t) => {
                            const isSelected = selectedTable?.id === t.id;
                            return (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => {
                                  setSelectedTableId(t.id);
                                  setEditCapacity(String(t.capacity));
                                  setConfirmRotateId(null);
                                  setRotateReason('');
                                  setRotateFeedback(null);
                                }}
                                className="rounded-xl border p-3 text-left transition-colors"
                                style={{
                                  borderColor: isSelected ? 'var(--df-brand-primary)' : 'var(--df-border-subtle)',
                                  backgroundColor: isSelected ? 'var(--df-brand-subtle)' : 'var(--df-surface)',
                                }}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-bold">{t.tableNumber}</span>
                                  <StatusPill {...tableStatusPresentation(t)} />
                                </div>
                                <p className="mt-1.5 text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                                  {t.capacity} seats
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>

          <Panel>
            <h3 className="text-sm font-bold">Add dining area or table</h3>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (areaName.trim()) createAreaMut.mutate();
                }}
                className="space-y-2 rounded-lg border p-3"
                style={{ borderColor: 'var(--df-border-subtle)' }}
              >
                <label className="block text-xs font-semibold" htmlFor="new-area-name">
                  New dining area
                </label>
                <input
                  id="new-area-name"
                  type="text"
                  value={areaName}
                  onChange={(e) => setAreaName(e.target.value)}
                  placeholder="e.g., Rooftop Terrace"
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                  style={{ borderColor: 'var(--df-border-control)' }}
                />
                <Button type="submit" disabled={createAreaMut.isPending || !areaName.trim()}>
                  {createAreaMut.isPending ? 'Adding...' : 'Add dining area'}
                </Button>
              </form>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (tableNumber.trim() && Number(tableCapacity) >= 1) createTableMut.mutate();
                }}
                className="space-y-2 rounded-lg border p-3"
                style={{ borderColor: 'var(--df-border-subtle)' }}
              >
                <label className="block text-xs font-semibold" htmlFor="new-table-number">
                  New table
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    id="new-table-number"
                    type="text"
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    placeholder="e.g., T9"
                    className="rounded-lg border px-3 py-2 text-sm"
                    style={{ borderColor: 'var(--df-border-control)' }}
                  />
                  <input
                    aria-label="New table capacity"
                    type="number"
                    min={1}
                    max={40}
                    value={tableCapacity}
                    onChange={(e) => setTableCapacity(e.target.value)}
                    className="rounded-lg border px-3 py-2 text-sm"
                    style={{ borderColor: 'var(--df-border-control)' }}
                  />
                </div>
                <select
                  aria-label="Target dining area"
                  value={tableAreaId || (areas[0]?.id ?? '')}
                  onChange={(e) => setTableAreaId(e.target.value)}
                  className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                  style={{ borderColor: 'var(--df-border-control)' }}
                >
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                <Button type="submit" disabled={createTableMut.isPending || !tableNumber.trim() || areas.length === 0}>
                  {createTableMut.isPending ? 'Adding...' : 'Add table'}
                </Button>
              </form>
            </div>
          </Panel>
        </div>

        <Panel>
          <h3 className="text-base font-bold">
            {selectedTable ? `Table ${selectedTable.tableNumber}` : 'Select a table'}
          </h3>
          {!selectedTable ? (
            <p className="mt-2 text-xs" style={{ color: 'var(--df-text-secondary)' }}>
              Click any table tile to inspect its capacity and permanent QR destination.
            </p>
          ) : (
            <div className="mt-3 space-y-4">
              <div className="space-y-3 rounded-lg border p-3 text-xs" style={{ borderColor: 'var(--df-border-subtle)' }}>
                <div className="flex items-center gap-1.5 font-semibold">
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                  <span>Permanent QR code</span>
                </div>
                <TableQrCode key={selectedTable.id} table={selectedTable} guestAddress={guestAddress} />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold" htmlFor="edit-table-capacity">
                  Capacity (seats)
                </label>
                <div className="flex gap-2">
                  <input
                    id="edit-table-capacity"
                    type="number"
                    min={1}
                    max={40}
                    value={editCapacity || String(selectedTable.capacity)}
                    onChange={(e) => setEditCapacity(e.target.value)}
                    className="w-full rounded-lg border px-3 py-2 text-sm"
                    style={{ borderColor: 'var(--df-border-control)' }}
                  />
                  <Button
                    disabled={updateTableMut.isPending}
                    onClick={() => {
                      const cap = Number(editCapacity || selectedTable.capacity);
                      if (cap >= 1 && cap <= 40) {
                        updateTableMut.mutate({ table: selectedTable, capacity: cap });
                      }
                    }}
                  >
                    Save
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  disabled={updateTableMut.isPending}
                  onClick={() => updateTableMut.mutate({ table: selectedTable, active: !selectedTable.active })}
                >
                  {selectedTable.active ? 'Disable table' : 'Re-enable table'}
                </Button>

                {confirmRotateId !== selectedTable.id && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setConfirmRotateId(selectedTable.id);
                      setRotateFeedback(null);
                    }}
                    className="gap-1.5"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Rotate QR
                  </Button>
                )}
              </div>

              {confirmRotateId === selectedTable.id && (
                <form
                  className="space-y-2 rounded-lg border p-3"
                  style={{ borderColor: 'var(--df-border-subtle)' }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    rotateQrMut.mutate(selectedTable);
                  }}
                >
                  <StateBanner
                    tone="warning"
                    message={`Every printed code for Table ${selectedTable.tableNumber} stops working at once. Do this only if a code was lost, copied or misused.`}
                  />
                  <label className="block text-xs font-semibold" htmlFor="rotate-reason">
                    Reason
                  </label>
                  <input
                    id="rotate-reason"
                    type="text"
                    required
                    minLength={3}
                    maxLength={200}
                    value={rotateReason}
                    onChange={(e) => setRotateReason(e.target.value)}
                    className="w-full rounded-lg border px-3 py-2 text-sm"
                    style={{ borderColor: 'var(--df-border-control)' }}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" disabled={rotateQrMut.isPending || rotateReason.trim().length < 3}>
                      Confirm QR rotation
                    </Button>
                    <Button type="button" variant="secondary" disabled={rotateQrMut.isPending} onClick={() => setConfirmRotateId(null)}>
                      Keep the current code
                    </Button>
                  </div>
                </form>
              )}
              {rotateFeedback && <StateBanner tone={rotateFeedback.tone} message={rotateFeedback.message} />}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
