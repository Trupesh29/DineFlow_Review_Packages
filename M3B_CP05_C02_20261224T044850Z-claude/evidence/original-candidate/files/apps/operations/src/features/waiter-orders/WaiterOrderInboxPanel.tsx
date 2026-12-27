import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DineFlowApiError } from '@dineflow/api-client';
import type { OrderDecisionStatusDto, OrderDto, StaffOrdersResponseDto } from '@dineflow/contracts';
import { Button, Panel, StateBanner, StatusPill, type SemanticTone } from '@dineflow/ui';
import { opsApi } from '../../lib/api.ts';
import { usePendingIds } from '../../lib/usePendingIds.ts';
import { UnverifiedOrderNotice } from './UnverifiedOrderNotice.tsx';

/** Refusals that mean the order's phone was never verified and no longer can be. */
const NEVER_VERIFIED = new Set(['APPROVED_CREDENTIAL_EXISTS', 'GUEST_CREDENTIAL_INVALID']);

function formatMoney(paiseStr: string): string {
  const p = Number(paiseStr);
  return `₹${(p / 100).toFixed(p % 100 === 0 ? 0 : 2)}`;
}

function orderTone(status: OrderDecisionStatusDto): SemanticTone {
  if (status === 'ACCEPTED') return 'success';
  if (status === 'PENDING') return 'warning';
  if (status === 'REJECTED') return 'danger';
  return 'neutral';
}

export function WaiterOrderInboxPanel() {
  const qc = useQueryClient();
  const pending = usePendingIds();
  const [filter, setFilter] = useState<'PENDING' | 'ALL'>('PENDING');
  const [rejectingOrderId, setRejectingOrderId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger' | 'warning'; message: string } | null>(null);

  /** Orders that turned out to be unacceptable, until staff have read what became of them. */
  const [unverified, setUnverified] = useState<OrderDto[]>([]);
  /** True when the refusal is explained by the notice above the list instead of by the server's own words. */
  const explained = (err: Error, order: OrderDto) => {
    if (!(err instanceof DineFlowApiError) || !NEVER_VERIFIED.has(err.code)) return false;
    setUnverified((prev) => (prev.some((o) => o.id === order.id) ? prev : [...prev, order]));
    setFeedback(null);
    return true;
  };

  const ordersQuery = useQuery({
    queryKey: ['staff', 'orders', filter],
    queryFn: () => opsApi.getStaffOrders(filter === 'PENDING' ? { status: 'PENDING' } : undefined),
    retry: false,
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void qc.invalidateQueries({ queryKey: ['staff', 'orders'] });
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [qc]);

  const acceptMutation = useMutation({
    mutationFn: async (order: OrderDto) => {
      const needsVerify =
        order.source === 'QR' &&
        order.submittedByGuestId &&
        order.guestCredentialStatus === 'PROVISIONAL';
      return opsApi.acceptStaffOrder(
        order.id,
        {
          expectedVersion: order.version,
          ...(needsVerify && order.submittedByGuestId
            ? {
                verifyGuestCredentialId: order.submittedByGuestId,
                correlationRef: order.correlationRef ?? undefined,
              }
            : {}),
        },
        crypto.randomUUID(),
      );
    },
    onMutate: async (order) => {
      pending.start(order.id);
      await qc.cancelQueries({ queryKey: ['staff', 'orders'] });
    },
    onSuccess: (accepted) => {
      for (const [key] of qc.getQueriesData<StaffOrdersResponseDto>({ queryKey: ['staff', 'orders'] })) {
        qc.setQueryData<StaffOrdersResponseDto>(key, (prev) => {
          if (!prev) return prev;
          const wasPending = prev.orders.some((order) => order.id === accepted.id && order.decisionStatus === 'PENDING');
          if (!wasPending) return prev;
          return {
            ...prev,
            pendingCount: Math.max(0, prev.pendingCount - 1),
            orders: key[2] === 'PENDING'
              ? prev.orders.filter((order) => order.id !== accepted.id)
              : prev.orders.map((order) => (order.id === accepted.id ? accepted : order)),
          };
        });
      }
      setFeedback({
        tone: 'success',
        message: `Order ${accepted.displayNumber} for Table ${accepted.tableNumber} accepted and queued for kitchen.`,
      });
      void qc.invalidateQueries({ queryKey: ['staff', 'orders'] });
      void qc.invalidateQueries({ queryKey: ['staff', 'floor'] });
    },
    onError: (err: Error, order) => {
      if (!explained(err, order)) {
        setFeedback({
          tone: err instanceof DineFlowApiError && err.status === 409 ? 'warning' : 'danger',
          message: err.message,
        });
      }
      void qc.invalidateQueries({ queryKey: ['staff', 'orders'] });
    },
    onSettled: (_d, _e, order) => {
      pending.stop(order.id);
    },
  });

  const verifyBrowserOnlyMutation = useMutation({
    mutationFn: async (order: OrderDto) => {
      if (!order.submittedByGuestId || !order.correlationRef) {
        throw new Error('No provisional guest credential on this order.');
      }
      const detail = await opsApi.getStaffSessionDetail(order.sessionId);
      const cred = detail.guestCredentials.find((c) => c.id === order.submittedByGuestId);
      if (!cred) throw new Error('Guest credential not found.');
      const payload = {
        credentialId: cred.id,
        correlationRef: cred.correlationRef,
        expectedVersion: cred.version,
      };
      // Use actual credential version? Let's call approve or replace via session detail
      if (cred.isReplacement) {
        return opsApi.replaceGuestCredential(order.sessionId, payload, crypto.randomUUID());
      }
      return opsApi.approveGuestCredential(order.sessionId, payload, crypto.randomUUID());
    },
    onMutate: (order) => {
      pending.start(order.id);
    },
    onSuccess: () => {
      setFeedback({
        tone: 'success',
        message: 'Guest browser verification authorized independently. Order remains pending.',
      });
      void qc.invalidateQueries({ queryKey: ['staff', 'orders'] });
      void qc.invalidateQueries({ queryKey: ['staff', 'floor'] });
    },
    onError: (err: Error, order) => {
      if (!explained(err, order)) setFeedback({ tone: 'danger', message: err.message });
    },
    onSettled: (_d, _e, order) => {
      pending.stop(order.id);
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ order, reason }: { order: OrderDto; reason: string }) =>
      opsApi.rejectStaffOrder(
        order.id,
        { expectedVersion: order.version, reason },
        crypto.randomUUID(),
      ),
    onMutate: ({ order }) => {
      pending.start(order.id);
    },
    onSuccess: (rejected) => {
      setRejectingOrderId(null);
      setRejectReason('');
      setFeedback({
        tone: 'success',
        message: `Order ${rejected.displayNumber} rejected (zero kitchen tasks or bill charges created).`,
      });
      void qc.invalidateQueries({ queryKey: ['staff', 'orders'] });
    },
    onError: (err: Error) => {
      setFeedback({ tone: 'danger', message: err.message });
      void qc.invalidateQueries({ queryKey: ['staff', 'orders'] });
    },
    onSettled: (_d, _e, vars) => {
      pending.stop(vars.order.id);
    },
  });

  const orders = ordersQuery.data?.orders ?? [];
  const pendingCount = ordersQuery.data?.pendingCount ?? 0;

  return (
    <div className="space-y-4">
      {feedback && <StateBanner tone={feedback.tone} message={feedback.message} />}
      {unverified.map((order) => (
        <UnverifiedOrderNotice
          key={order.id}
          order={order}
          onDone={() => setUnverified((prev) => prev.filter((o) => o.id !== order.id))}
        />
      ))}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <Button
            variant={filter === 'PENDING' ? 'primary' : 'secondary'}
            onClick={() => setFilter('PENDING')}
          >
            Pending ({pendingCount})
          </Button>
          <Button
            variant={filter === 'ALL' ? 'primary' : 'secondary'}
            onClick={() => setFilter('ALL')}
          >
            All orders
          </Button>
        </div>
        <Button variant="secondary" onClick={() => void qc.invalidateQueries({ queryKey: ['staff', 'orders'] })}>
          Refresh
        </Button>
      </div>

      {ordersQuery.isLoading ? (
        <Panel>
          <StateBanner tone="info" message="Loading order inbox..." />
        </Panel>
      ) : ordersQuery.isError ? (
        <Panel>
          <StateBanner tone="danger" message={ordersQuery.error.message} />
        </Panel>
      ) : orders.length === 0 ? (
        <Panel>
          <StateBanner
            tone="info"
            message={filter === 'PENDING' ? 'No pending QR orders awaiting confirmation.' : 'No orders recorded yet.'}
          />
        </Panel>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const isProvisionalPending =
              order.decisionStatus === 'PENDING' &&
              order.source === 'QR' &&
              order.guestCredentialStatus === 'PROVISIONAL' &&
              order.correlationRef;
            const isRejecting = rejectingOrderId === order.id;
            const isOrderBusy = pending.isPendingId(order.id);

            return (
              <Panel key={order.id}>
                <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--df-border-subtle)' }}>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold">Table {order.tableNumber}</h3>
                      <StatusPill tone={orderTone(order.decisionStatus)} label={order.decisionStatus} />
                    </div>
                    <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                      {order.areaName} · {order.source === 'POS' ? 'Staff POS' : 'QR order'} · {order.displayNumber}
                      {order.submittedByName ? ` · ${order.submittedByName}` : ''}
                    </p>
                  </div>
                  <span className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                    {new Date(order.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>

                {isProvisionalPending && (
                  <div
                    className="mt-3 rounded-xl p-3 text-center"
                    style={{ backgroundColor: 'var(--df-warning-surface)', color: 'var(--df-warning-text)' }}
                  >
                    <p className="text-xs font-medium">Match the reference on the guest&apos;s phone</p>
                    <p className="mt-0.5 text-xl font-extrabold tracking-widest">{order.correlationRef}</p>
                  </div>
                )}

                <div className="mt-3 space-y-2">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex items-start justify-between gap-2 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">
                          {item.quantity} × {item.nameSnapshot}
                          {item.variantNameSnapshot ? ` (${item.variantNameSnapshot})` : ''}
                        </p>
                        {item.modifiers.length > 0 && (
                          <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                            {item.modifiers.map((m) => m.nameSnapshot).join(', ')}
                          </p>
                        )}
                        {item.instructions && (
                          <p className="text-xs italic" style={{ color: 'var(--df-text-secondary)' }}>
                            Note: {item.instructions}
                          </p>
                        )}
                        <p className="text-[11px]" style={{ color: 'var(--df-text-secondary)' }}>
                          Station: {item.stationName}
                        </p>
                      </div>
                      <span className="shrink-0 font-semibold">
                        {item.acceptedLineAmountMinor
                          ? formatMoney(item.acceptedLineAmountMinor)
                          : formatMoney(String(BigInt(item.quotedUnitPriceMinor) * BigInt(item.quantity)))}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex items-center justify-between border-t pt-2.5 text-sm font-bold" style={{ borderColor: 'var(--df-border-subtle)' }}>
                  <span>Food subtotal</span>
                  <span style={{ color: 'var(--df-brand-primary)' }}>
                    {formatMoney(order.acceptedSubtotalMinor ?? order.quotedSubtotalMinor)}
                  </span>
                </div>

                {order.decisionReason && (
                  <div className="mt-2">
                    <StateBanner
                      tone={order.decisionStatus === 'REJECTED' ? 'danger' : 'info'}
                      message={`Reason: ${order.decisionReason}`}
                    />
                  </div>
                )}

                {order.decisionStatus === 'PENDING' && (
                  <div className="mt-3 space-y-2.5">
                    {isRejecting ? (
                      <div className="space-y-2 rounded-xl border p-3" style={{ borderColor: 'var(--df-border-subtle)' }}>
                        <label className="block text-xs font-semibold">
                          Rejection reason
                          <input
                            type="text"
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            placeholder="e.g., Dish sold out or price changed"
                            className="mt-1 w-full rounded-lg border px-2.5 py-2 text-sm"
                            style={{ borderColor: 'var(--df-border-subtle)' }}
                          />
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="primary"
                            disabled={isOrderBusy || rejectReason.trim().length < 2}
                            onClick={() => rejectMutation.mutate({ order, reason: rejectReason.trim() })}
                          >
                            {isOrderBusy ? 'Rejecting...' : 'Confirm reject'}
                          </Button>
                          <Button
                            variant="secondary"
                            onClick={() => {
                              setRejectingOrderId(null);
                              setRejectReason('');
                            }}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="secondary"
                          className="flex-1"
                          onClick={() => {
                            setRejectingOrderId(order.id);
                            setRejectReason('');
                          }}
                        >
                          Reject order
                        </Button>
                        <Button
                          className="flex-1"
                          disabled={isOrderBusy}
                          onClick={() => acceptMutation.mutate(order)}
                        >
                          {isOrderBusy
                            ? 'Confirming...'
                            : isProvisionalPending
                              ? 'Verify & accept'
                              : 'Accept order'}
                        </Button>
                      </div>
                    )}

                    {isProvisionalPending && !isRejecting && (
                      <div className="text-center">
                        <button
                          type="button"
                          className="text-xs font-semibold underline"
                          style={{ color: 'var(--df-text-secondary)' }}
                          disabled={isOrderBusy}
                          onClick={() => verifyBrowserOnlyMutation.mutate(order)}
                        >
                          Verify browser separately
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
}
