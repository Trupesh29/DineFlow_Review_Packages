import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DineFlowApiError } from '@dineflow/api-client';
import type { FloorTableDto, StaffFloorResponseDto, StaffOrdersResponseDto } from '@dineflow/contracts';
import { Button, Panel, StateBanner, StatusPill } from '@dineflow/ui';
import { useAuth } from '../auth/context/AuthContext.tsx';
import { opsApi } from '../../lib/api.ts';
import { tableStatusPresentation } from '../../lib/tableStatus.ts';
import { usePendingIds } from '../../lib/usePendingIds.ts';
import { ReleasePhoneForm } from './ReleasePhoneForm.tsx';

const GUEST_ACCESS: Record<string, string> = {
  NONE: 'Not yet verified',
  APPROVED: 'Ordering phone active',
  EXPIRED: 'Phone expired, waiting for release',
};

function computeFloorCounts(tables: FloorTableDto[]) {
  const counts = { available: 0, occupied: 0, cleaning: 0, disabled: 0 };
  for (const t of tables) {
    if (!t.active || t.operationalStatus === 'DISABLED') counts.disabled++;
    else if (t.operationalStatus === 'AVAILABLE') counts.available++;
    else if (t.operationalStatus === 'OCCUPIED') counts.occupied++;
    else if (t.operationalStatus === 'CLEANING') counts.cleaning++;
  }
  return counts;
}


export function WaiterFloorPanel({
  onOpenPos,
  onOpenOrders,
}: {
  onOpenPos?: (sessionId: string) => void;
  onOpenOrders?: () => void;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const pending = usePendingIds();
  const canRelease = user?.permissions.includes('orders:confirm') ?? false;
  const canCancelQueued = user?.permissions.includes('orders:cancel_queued') ?? false;
  const [selectedTableId, setSelectedTableId] = useState<string>('');
  const [guestCount, setGuestCount] = useState<number>(2);
  const [primaryWaiterId, setPrimaryWaiterId] = useState<string>('');
  const [departureConfirmed, setDepartureConfirmed] = useState(false);
  const [unpaidExceptionMode, setUnpaidExceptionMode] = useState(false);
  const [closureReason, setClosureReason] = useState('');
  const [cancelOrderItemId, setCancelOrderItemId] = useState<string | null>(null);
  const [cancelItemReason, setCancelItemReason] = useState('');
  /** The visit whose release form is open. */
  const [releasingSessionId, setReleasingSessionId] = useState<string | null>(null);
  const tableHeadingRef = useRef<HTMLHeadingElement>(null);
  const releaseButtonRef = useRef<HTMLDivElement>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null);

  const floorQuery = useQuery({
    queryKey: ['staff', 'floor'],
    refetchOnMount: 'always',
    queryFn: async () => {
      const incoming = await opsApi.getStaffFloor();
      const cached = qc.getQueryData<StaffFloorResponseDto>(['staff', 'floor']);
      if (!cached) return incoming;
      const cachedById = new Map(cached.tables.map((t) => [t.id, t]));
      const tables = incoming.tables.map((t) => {
        const prev = cachedById.get(t.id);
        if (!prev) return t;
        if (t.version < prev.version) return prev;
        if (
          t.version === prev.version &&
          prev.activeSession &&
          t.activeSession &&
          prev.activeSession.id === t.activeSession.id &&
          t.activeSession.version < prev.activeSession.version
        ) {
          return { ...t, activeSession: prev.activeSession };
        }
        return t;
      });
      return { ...incoming, tables, counts: computeFloorCounts(tables) };
    },
    retry: false,
  });

  const activeSessionIdForSelected = floorQuery.data?.tables.find(
    (t) => t.id === (selectedTableId || floorQuery.data?.tables[0]?.id),
  )?.activeSession?.id;

  const sessionOrdersQuery = useQuery({
    queryKey: ['staff', 'orders', 'session', activeSessionIdForSelected],
    enabled: Boolean(activeSessionIdForSelected),
    retry: false,
    queryFn: async () => {
      const incoming = await opsApi.getStaffOrders({ sessionId: activeSessionIdForSelected });
      const cached = qc.getQueryData<StaffOrdersResponseDto>([
        'staff',
        'orders',
        'session',
        activeSessionIdForSelected,
      ]);
      if (!cached) return incoming;
      const cachedOrdersById = new Map(cached.orders.map((o) => [o.id, o]));
      const orders = incoming.orders.map((o) => {
        const prevOrder = cachedOrdersById.get(o.id);
        if (!prevOrder) return o;
        if (o.version < prevOrder.version) return prevOrder;
        const prevItemsById = new Map(prevOrder.items.map((it) => [it.id, it]));
        const items = o.items.map((it) => {
          const prevIt = prevItemsById.get(it.id);
          if (
            prevIt &&
            prevIt.kitchenTaskVersion !== null &&
            prevIt.kitchenTaskVersion !== undefined &&
            (it.kitchenTaskVersion ?? 0) < prevIt.kitchenTaskVersion
          ) {
            return prevIt;
          }
          return it;
        });
        return { ...o, items };
      });
      return { ...incoming, orders };
    },
  });

  const openMutation = useMutation({
    mutationFn: (vars: { tableId: string; guestCount: number; primaryWaiterId: string }) =>
      opsApi.openDiningSession(vars, crypto.randomUUID()),
    onSuccess: (created) => {
      setFeedback({
        tone: 'success',
        message: `Table ${created.tableNumber} activated (${created.guestCount} guests, ${created.primaryWaiterName}).`,
      });
      void qc.invalidateQueries({ queryKey: ['staff', 'floor'] });
    },
    onError: (err: Error) => {
      setFeedback({ tone: 'danger', message: err.message });
      void qc.invalidateQueries({ queryKey: ['staff', 'floor'] });
    },
  });

  const closeSessionMutation = useMutation({
    mutationFn: ({
      sessionId,
      expectedVersion,
      outcome,
      reason,
    }: {
      sessionId: string;
      expectedVersion: number;
      outcome?: 'UNPAID_EXCEPTION';
      reason?: string;
    }) =>
      opsApi.closeSession(
        sessionId,
        {
          departureConfirmed: true,
          expectedVersion,
          ...(outcome ? { outcome } : {}),
          ...(reason ? { reason } : {}),
        },
        crypto.randomUUID(),
      ),
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: ['staff', 'floor'] });
    },
    onSuccess: (res) => {
      let applied = false;
      let alreadyApplied = false;
      qc.setQueryData<StaffFloorResponseDto>(['staff', 'floor'], (prev) => {
        if (!prev) return prev;
        const current = prev.tables.find((t) => t.id === res.tableId);
        if (!current) return prev;
        if (res.tableVersion < current.version) return prev;
        if (current.activeSession && current.activeSession.id !== res.sessionId) return prev;
        if (
          res.tableVersion === current.version &&
          current.operationalStatus === 'CLEANING' &&
          !current.activeSession
        ) {
          alreadyApplied = true;
          return prev;
        }
        applied = true;
        const nextTables = prev.tables.map((t) =>
          t.id === res.tableId
            ? {
                ...t,
                operationalStatus: 'CLEANING' as const,
                version: res.tableVersion,
                activeSession: null,
              }
            : t,
        );
        return { ...prev, tables: nextTables, counts: computeFloorCounts(nextTables) };
      });
      if (applied || alreadyApplied) {
        setDepartureConfirmed(false);
        setUnpaidExceptionMode(false);
        setClosureReason('');
        setFeedback({
          tone: 'success',
          message: `Table ${res.tableNumber} session closed (${res.closureOutcome}). Table moved to CLEANING.`,
        });
      }
      void qc.invalidateQueries({ queryKey: ['staff', 'floor'] });
      void qc.invalidateQueries({ queryKey: ['billing'] });
    },
    onError: (err: Error) => {
      setFeedback({ tone: 'danger', message: err.message });
      void qc.invalidateQueries({ queryKey: ['staff', 'floor'] });
    },
  });

  const markCleanMutation = useMutation({
    mutationFn: ({ tableId, expectedVersion }: { tableId: string; expectedVersion: number }) =>
      opsApi.markTableClean(tableId, { expectedVersion }, crypto.randomUUID()),
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: ['staff', 'floor'] });
    },
    onSuccess: (res) => {
      let applied = false;
      let alreadyApplied = false;
      qc.setQueryData<StaffFloorResponseDto>(['staff', 'floor'], (prev) => {
        if (!prev) return prev;
        const current = prev.tables.find((t) => t.id === res.tableId);
        if (!current) return prev;
        if (res.version < current.version) return prev;
        if (current.activeSession) return prev;
        if (res.version === current.version && current.operationalStatus === 'AVAILABLE') {
          alreadyApplied = true;
          return prev;
        }
        applied = true;
        const nextTables = prev.tables.map((t) =>
          t.id === res.tableId
            ? { ...t, operationalStatus: 'AVAILABLE' as const, version: res.version, activeSession: null }
            : t,
        );
        return { ...prev, tables: nextTables, counts: computeFloorCounts(nextTables) };
      });
      if (applied || alreadyApplied) {
        setFeedback({
          tone: 'success',
          message: `Table ${res.tableNumber} marked clean and is now AVAILABLE.`,
        });
      }
      void qc.invalidateQueries({ queryKey: ['staff', 'floor'] });
    },
    onError: (err: Error) => {
      setFeedback({ tone: 'danger', message: err.message });
      void qc.invalidateQueries({ queryKey: ['staff', 'floor'] });
    },
  });

  const cancelItemMutation = useMutation({
    mutationFn: ({ orderItemId, reason, expectedVersion }: { orderItemId: string; reason: string; expectedVersion: number }) =>
      opsApi.cancelOrderItem(orderItemId, { reason, expectedVersion }, crypto.randomUUID()),
    onMutate: async (vars) => {
      pending.start(vars.orderItemId);
      await qc.cancelQueries({ queryKey: ['staff', 'orders'] });
    },
    onSettled: (_d, _e, vars) => {
      pending.stop(vars.orderItemId);
    },
    onSuccess: (res) => {
      setCancelOrderItemId(null);
      setCancelItemReason('');
      qc.setQueriesData<StaffOrdersResponseDto>({ queryKey: ['staff', 'orders'] }, (prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          orders: prev.orders.map((o) =>
            o.id === res.orderId
              ? {
                  ...o,
                  items: o.items.map((it) =>
                    it.id === res.orderItemId
                      ? {
                          ...it,
                          kitchenTaskStatus: 'CANCELLED' as const,
                          kitchenTaskVersion: Math.max(it.kitchenTaskVersion ?? 0, res.kitchenTaskVersion),
                        }
                      : it,
                  ),
                }
              : o,
          ),
        };
      });
      setFeedback({
        tone: 'success',
        message: `Cancelled entire line (${res.adjustmentType} · -₹${(Number(res.adjustmentAmountMinor) / 100).toFixed(2)}).`,
      });
      void qc.invalidateQueries({ queryKey: ['staff', 'orders'] });
      void qc.invalidateQueries({ queryKey: ['kitchen'] });
      void qc.invalidateQueries({ queryKey: ['billing'] });
      void qc.invalidateQueries({ queryKey: ['staff', 'floor'] });
    },
    onError: (err: Error) => {
      setFeedback({ tone: 'danger', message: err.message });
      void qc.invalidateQueries({ queryKey: ['staff', 'orders'] });
    },
  });

  if (floorQuery.isLoading) {
    return (
      <Panel>
        <StateBanner tone="info" message="Loading live restaurant floor..." />
      </Panel>
    );
  }

  if (floorQuery.isError || !floorQuery.data) {
    const err = floorQuery.error as DineFlowApiError | null;
    return (
      <Panel>
        <StateBanner tone="danger" message={err?.message ?? 'Unable to load floor state.'} />
      </Panel>
    );
  }

  const floor = floorQuery.data;
  const selectedTable = floor.tables.find((t) => t.id === selectedTableId) ?? floor.tables[0] ?? null;
  const defaultWaiterId =
    primaryWaiterId ||
    floor.waiters.find((w) => w.id === user?.id)?.id ||
    floor.waiters[0]?.id ||
    '';

  return (
    <div className="space-y-4">
      {feedback && <StateBanner tone={feedback.tone} message={feedback.message} />}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Panel>
          <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>Available</p>
          <p className="mt-1 text-2xl font-bold" style={{ color: 'var(--df-success-text)' }}>{floor.counts.available}</p>
        </Panel>
        <Panel>
          <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>Occupied</p>
          <p className="mt-1 text-2xl font-bold" style={{ color: 'var(--df-warning-text)' }}>{floor.counts.occupied}</p>
        </Panel>
        <Panel>
          <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>Cleaning</p>
          <p className="mt-1 text-2xl font-bold">{floor.counts.cleaning}</p>
        </Panel>
        <Panel>
          <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>Disabled</p>
          <p className="mt-1 text-2xl font-bold">{floor.counts.disabled}</p>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel className="lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold">Live floor</h2>
              <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                Restaurant tables and active visits
              </p>
            </div>
            <Button variant="secondary" onClick={() => void floorQuery.refetch()}>
              Refresh
            </Button>
          </div>

          {floor.areas.length === 0 ? (
            <div className="mt-4">
              <StateBanner tone="info" message="No active dining areas configured." />
            </div>
          ) : (
            <div className="mt-4 space-y-5">
              {floor.areas.map((area) => {
                const areaTables = floor.tables.filter((t) => t.areaId === area.id);
                return (
                  <div key={area.id}>
                    <h3 className="text-sm font-semibold">{area.name}</h3>
                    <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {areaTables.map((t) => {
                        const isSelected = selectedTable?.id === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              setSelectedTableId(t.id);
                              setReleasingSessionId(null);
                              setGuestCount(Math.min(t.capacity, Math.max(1, guestCount)));
                              setFeedback(null);
                            }}
                            className="rounded-xl border p-3 text-left transition-colors"
                            style={{
                              borderColor: isSelected ? 'var(--df-brand-primary)' : 'var(--df-border-subtle)',
                              backgroundColor: isSelected ? 'var(--df-brand-subtle)' : 'var(--df-surface)',
                            }}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1">
                              <span className="font-bold">{t.tableNumber}</span>
                              <StatusPill {...tableStatusPresentation(t)} />
                            </div>
                            <p className="mt-1.5 text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                              {t.activeSession ? `${t.activeSession.guestCount} guests` : `${t.capacity} seats`}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel>
          <h3 ref={tableHeadingRef} tabIndex={-1} className="text-base font-bold outline-none">
            {selectedTable ? `Table ${selectedTable.tableNumber}` : 'Select a table'}
          </h3>
          {!selectedTable ? (
            <p className="mt-2 text-xs" style={{ color: 'var(--df-text-secondary)' }}>
              Select any table from the floor grid to inspect or open a dining session.
            </p>
          ) : selectedTable.activeSession ? (
            <div className="mt-3 space-y-3 text-sm">
              <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                {selectedTable.areaName} · Active visit · {selectedTable.activeSession.guestCount} guests
              </p>
              <div className="space-y-2 rounded-lg border p-3 text-xs" style={{ borderColor: 'var(--df-border-subtle)' }}>
                <div className="flex justify-between">
                  <span style={{ color: 'var(--df-text-secondary)' }}>Session status</span>
                  <span className="font-semibold">{selectedTable.activeSession.status}</span>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: 'var(--df-text-secondary)' }}>Primary waiter</span>
                  <span className="font-semibold">{selectedTable.activeSession.primaryWaiterName}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="shrink-0" style={{ color: 'var(--df-text-secondary)' }}>Guest access</span>
                  <span className="text-right font-semibold">
                    {GUEST_ACCESS[selectedTable.activeSession.guestAccessStatus] ?? selectedTable.activeSession.guestAccessStatus}
                  </span>
                </div>
              </div>
              {(() => {
                const sessionOrders = sessionOrdersQuery.data?.orders ?? [];
                const acceptedOrders = sessionOrders.filter((o) => o.decisionStatus === 'ACCEPTED');
                const pendingOrders = sessionOrders.filter((o) => o.decisionStatus === 'PENDING');
                const acceptedSubtotal = acceptedOrders.reduce(
                  (sum, o) => sum + BigInt(o.acceptedSubtotalMinor ?? '0'),
                  0n,
                );
                const visit = selectedTable.activeSession!;
                const held = visit.guestAccessStatus === 'APPROVED' || visit.guestAccessStatus === 'EXPIRED';
                return (
                  <div className="space-y-2.5">
                    {visit.guestAccessStatus === 'EXPIRED' && (
                      <StateBanner tone="warning" message="The ordering phone’s time is over. No phone can order until staff release it." />
                    )}
                    {canRelease && releasingSessionId === visit.id ? (
                      <ReleasePhoneForm
                        key={visit.id}
                        sessionId={visit.id}
                        tableNumber={selectedTable.tableNumber}
                        checkout={visit.status === 'CLOSING'}
                        pendingOrders={pendingOrders}
                        onOpenOrders={onOpenOrders}
                        onClose={() => {
                          setReleasingSessionId(null);
                          requestAnimationFrame(() => releaseButtonRef.current?.querySelector('button')?.focus());
                        }}
                        onDone={(tone, message) => {
                          setReleasingSessionId(null);
                          setFeedback({ tone, message });
                          void qc.invalidateQueries({ queryKey: ['staff', 'floor'] });
                          void qc.invalidateQueries({ queryKey: ['staff', 'orders'] });
                          requestAnimationFrame(() => tableHeadingRef.current?.focus());
                        }}
                      />
                    ) : (
                      canRelease &&
                      held && (
                        <div ref={releaseButtonRef}>
                          <Button
                            variant="secondary"
                            className="w-full"
                            onClick={() => {
                              setFeedback(null);
                              setReleasingSessionId(visit.id);
                            }}
                          >
                            Release phone
                          </Button>
                        </div>
                      )
                    )}
                    <div className="space-y-1.5 rounded-lg border p-3 text-xs" style={{ borderColor: 'var(--df-border-subtle)' }}>
                      <div className="flex justify-between">
                        <span style={{ color: 'var(--df-text-secondary)' }}>Accepted orders</span>
                        <span className="font-semibold">{acceptedOrders.length}</span>
                      </div>
                      <div className="flex justify-between">
                        <span style={{ color: 'var(--df-text-secondary)' }}>Pending QR orders</span>
                        <span className="font-semibold">{pendingOrders.length}</span>
                      </div>
                      <div className="flex justify-between border-t pt-1.5" style={{ borderColor: 'var(--df-border-subtle)' }}>
                        <span style={{ color: 'var(--df-text-secondary)' }}>Accepted total before cancellations</span>
                        <span className="font-bold" style={{ color: 'var(--df-brand-primary)' }}>
                          ₹{(Number(acceptedSubtotal) / 100).toFixed(2)}
                        </span>
                      </div>
                    </div>
                    {acceptedOrders.length > 0 && (
                      <div className="space-y-1.5 rounded-lg border p-3 text-xs" style={{ borderColor: 'var(--df-border-subtle)' }}>
                        <p className="font-bold uppercase tracking-wider" style={{ color: 'var(--df-text-secondary)' }}>
                          Accepted lines
                        </p>
                        {acceptedOrders.flatMap((o) =>
                          o.items.map((item) => {
                            const isQueuedCancellable =
                              canCancelQueued &&
                              item.kitchenTaskStatus === 'QUEUED' &&
                              !item.kitchenTaskServedAt &&
                              selectedTable.activeSession?.status === 'OPEN';
                            return (
                              <div key={item.id} className="space-y-1.5 border-t pt-1.5 first:border-t-0 first:pt-0" style={{ borderColor: 'var(--df-border-subtle)' }}>
                                <div className="flex items-center justify-between gap-2">
                                  <div className="min-w-0 flex-1">
                                    <p className={`font-medium ${item.kitchenTaskStatus === 'CANCELLED' ? 'line-through opacity-60' : ''}`}>
                                      {item.quantity} × {item.nameSnapshot}
                                    </p>
                                    <p style={{ color: 'var(--df-text-secondary)' }}>
                                      {o.displayNumber} · {item.kitchenTaskServedAt ? 'SERVED' : item.kitchenTaskStatus ?? '—'} · ₹
                                      {(Number(item.acceptedLineAmountMinor ?? '0') / 100).toFixed(2)}
                                    </p>
                                  </div>
                                  {isQueuedCancellable && (
                                    <Button
                                      type="button"
                                      variant="secondary"
                                      className="px-2.5 py-1 text-xs"
                                      disabled={pending.isPendingId(item.id)}
                                      onClick={() => {
                                        setCancelOrderItemId(item.id);
                                        setCancelItemReason('');
                                      }}
                                    >
                                      Cancel item
                                    </Button>
                                  )}
                                </div>
                                {cancelOrderItemId === item.id && (
                                  <div className="space-y-2 rounded-lg border p-2" style={{ borderColor: 'var(--df-border-control)' }}>
                                    <p className="font-medium">
                                      Cancels the complete accepted line ({item.quantity} × {item.nameSnapshot} · ₹
                                      {(Number(item.acceptedLineAmountMinor ?? '0') / 100).toFixed(2)}).
                                    </p>
                                    <input
                                      type="text"
                                      value={cancelItemReason}
                                      onChange={(e) => setCancelItemReason(e.target.value)}
                                      placeholder="Reason for queued cancellation"
                                      className="w-full rounded-md border bg-white px-2.5 py-1.5 text-xs"
                                      style={{ borderColor: 'var(--df-border-control)' }}
                                    />
                                    <div className="flex gap-2">
                                      <Button
                                        type="button"
                                        className="px-2.5 py-1 text-xs"
                                        disabled={pending.isPendingId(item.id) || cancelItemReason.trim().length < 2}
                                        onClick={() =>
                                          cancelItemMutation.mutate({
                                            orderItemId: item.id,
                                            reason: cancelItemReason.trim(),
                                            expectedVersion: item.kitchenTaskVersion ?? 1,
                                          })
                                        }
                                      >
                                        {pending.isPendingId(item.id) ? 'Cancelling...' : 'Confirm cancel line'}
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="secondary"
                                        className="px-2.5 py-1 text-xs"
                                        disabled={pending.isPendingId(item.id)}
                                        onClick={() => setCancelOrderItemId(null)}
                                      >
                                        Keep item
                                      </Button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          }),
                        )}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {onOpenPos && selectedTable.activeSession.status === 'OPEN' && (
                        <Button className="flex-1" onClick={() => onOpenPos(selectedTable.activeSession!.id)}>
                          New POS order
                        </Button>
                      )}
                      {onOpenOrders && pendingOrders.length > 0 && (
                        <Button variant="secondary" className="flex-1" onClick={onOpenOrders}>
                          Review pending ({pendingOrders.length})
                        </Button>
                      )}
                    </div>
                    <div className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--df-border-subtle)' }}>
                      <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--df-text-secondary)' }}>
                        Session closure & turnover
                      </p>
                      <label className="flex cursor-pointer items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={departureConfirmed}
                          onChange={(e) => setDepartureConfirmed(e.target.checked)}
                        />
                        <span>Confirm guests have departed the table</span>
                      </label>
                      {user?.permissions.includes('sessions:close_unpaid') && (
                        <label className="flex cursor-pointer items-center gap-2 text-xs">
                          <input
                            type="checkbox"
                            checked={unpaidExceptionMode}
                            onChange={(e) => setUnpaidExceptionMode(e.target.checked)}
                          />
                          <span>Close as UNPAID_EXCEPTION (manager/owner)</span>
                        </label>
                      )}
                      {unpaidExceptionMode && (
                        <input
                          type="text"
                          value={closureReason}
                          onChange={(e) => setClosureReason(e.target.value)}
                          placeholder="Required reason for unpaid departure"
                          className="w-full rounded-lg border bg-white px-3 py-1.5 text-xs"
                          style={{ borderColor: 'var(--df-border-control)' }}
                        />
                      )}
                      <Button
                        variant={unpaidExceptionMode ? 'primary' : 'secondary'}
                        className="w-full"
                        disabled={
                          closeSessionMutation.isPending ||
                          !departureConfirmed ||
                          (unpaidExceptionMode && closureReason.trim().length < 3)
                        }
                        onClick={() =>
                          closeSessionMutation.mutate({
                            sessionId: selectedTable.activeSession!.id,
                            expectedVersion: selectedTable.activeSession!.version,
                            ...(unpaidExceptionMode ? { outcome: 'UNPAID_EXCEPTION', reason: closureReason.trim() } : {}),
                          })
                        }
                      >
                        {closeSessionMutation.isPending
                          ? 'Closing session...'
                          : unpaidExceptionMode
                            ? 'Close as UNPAID_EXCEPTION'
                            : 'Close session & move to CLEANING'}
                      </Button>
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : selectedTable.active && selectedTable.operationalStatus === 'AVAILABLE' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (defaultWaiterId) {
                  openMutation.mutate({
                    tableId: selectedTable.id,
                    guestCount,
                    primaryWaiterId: defaultWaiterId,
                  });
                }
              }}
              className="mt-3 space-y-3"
            >
              <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                {selectedTable.areaName} · Capacity {selectedTable.capacity} seats
              </p>
              <div>
                <label className="block text-xs font-semibold" htmlFor="session-guest-count">
                  Number of guests
                </label>
                <input
                  id="session-guest-count"
                  type="number"
                  min={1}
                  max={selectedTable.capacity}
                  value={guestCount}
                  onChange={(e) => setGuestCount(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                  style={{ borderColor: 'var(--df-border-control)' }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold" htmlFor="session-primary-waiter">
                  Primary waiter
                </label>
                <select
                  id="session-primary-waiter"
                  value={defaultWaiterId}
                  onChange={(e) => setPrimaryWaiterId(e.target.value)}
                  className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                  style={{ borderColor: 'var(--df-border-control)' }}
                >
                  {floor.waiters.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <Button
                type="submit"
                disabled={openMutation.isPending || !defaultWaiterId || guestCount < 1 || guestCount > selectedTable.capacity}
                className="w-full"
              >
                {openMutation.isPending ? 'Activating...' : 'Activate table'}
              </Button>
              <StateBanner
                tone="info"
                message="Only staff opens a visit. Permanent QR scans do not create a session."
              />
            </form>
          ) : selectedTable.active && selectedTable.operationalStatus === 'CLEANING' ? (
            <div className="mt-3 space-y-3">
              <StateBanner
                tone="info"
                message={`Table ${selectedTable.tableNumber} is in CLEANING state and cannot seat a new party until marked clean.`}
              />
              <Button
                className="w-full"
                disabled={markCleanMutation.isPending}
                onClick={() =>
                  markCleanMutation.mutate({
                    tableId: selectedTable.id,
                    expectedVersion: selectedTable.version,
                  })
                }
              >
                {markCleanMutation.isPending ? 'Marking clean...' : 'Mark table clean (AVAILABLE)'}
              </Button>
            </div>
          ) : (
            <div className="mt-3">
              <StateBanner
                tone="warning"
                message={`Table ${selectedTable.tableNumber} is ${selectedTable.active ? selectedTable.operationalStatus : 'DISABLED'} and cannot be activated.`}
              />
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
