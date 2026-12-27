import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { DineFlowApiError } from '@dineflow/api-client';
import type { GuestSessionStatusDto, OrderDto } from '@dineflow/contracts';
import { Button, Panel, StateBanner, StatusPill, type SemanticTone } from '@dineflow/ui';
import { guestApi } from '../../lib/api.ts';

function formatMoney(paiseStr: string): string {
  const p = Number(paiseStr);
  return `₹${(p / 100).toFixed(p % 100 === 0 ? 0 : 2)}`;
}

function decisionTone(status: OrderDto['decisionStatus']): SemanticTone {
  if (status === 'ACCEPTED') return 'success';
  if (status === 'PENDING') return 'warning';
  if (status === 'REJECTED') return 'danger';
  return 'neutral';
}

export function GuestOrdersView({
  guestSession,
  orders,
  isLoading,
  onRecoverSession,
}: {
  guestSession: GuestSessionStatusDto | null;
  orders: OrderDto[];
  isLoading: boolean;
  onRecoverSession: () => void;
}) {
  const qc = useQueryClient();
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  const promoteMut = useMutation({
    mutationFn: () => guestApi.promoteGuest(guestSession?.csrfToken ?? ''),
    onSuccess: (res) => {
      if (res.csrfToken) guestApi.setCsrfToken(res.csrfToken);
      void qc.invalidateQueries({ queryKey: ['guest', 'session'] });
      void qc.invalidateQueries({ queryKey: ['guest', 'orders'] });
    },
  });

  const withdrawMut = useMutation({
    mutationFn: (order: OrderDto) =>
      guestApi.withdrawGuestOrder(
        order.id,
        { expectedVersion: order.version },
        guestSession?.csrfToken ?? '',
        crypto.randomUUID(),
      ),
    onSuccess: () => {
      setWithdrawError(null);
      void qc.invalidateQueries({ queryKey: ['guest', 'orders'] });
    },
    onError: (err: Error) => {
      setWithdrawError(err.message);
      void qc.invalidateQueries({ queryKey: ['guest', 'orders'] });
    },
  });

  return (
    <div className="space-y-4">
      {guestSession?.status === 'PROVISIONAL' && (
        <Panel>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--df-warning-text)' }}>
                Awaiting waiter verification
              </p>
              <StatusPill tone="warning" label="Provisional" />
            </div>
            <div
              className="rounded-xl p-4 text-center"
              style={{ backgroundColor: 'var(--df-warning-surface)', color: 'var(--df-warning-text)' }}
            >
              <p className="text-xs font-medium">Show this reference to your waiter at the table</p>
              <p className="mt-1 text-2xl font-extrabold tracking-widest">{guestSession.correlationRef}</p>
            </div>
            {guestSession.promotionReady && (
              <div className="space-y-2 pt-1">
                <StateBanner tone="success" message="Your browser was verified by staff. Activate full table access now." />
                <Button disabled={promoteMut.isPending} onClick={() => promoteMut.mutate()}>
                  {promoteMut.isPending ? 'Activating...' : 'Complete verification'}
                </Button>
                {promoteMut.isError && (
                  <StateBanner
                    tone="danger"
                    message={
                      promoteMut.error instanceof DineFlowApiError
                        ? promoteMut.error.message
                        : 'Unable to complete verification.'
                    }
                  />
                )}
              </div>
            )}
          </div>
        </Panel>
      )}

      {guestSession?.status === 'APPROVED' && (
        <StateBanner
          tone="success"
          message="Verified table access active. You can track orders and submit additional orders anytime."
        />
      )}

      {!guestSession && (
        <Panel>
          <div className="space-y-2">
            <StateBanner
              tone="info"
              message="No active order verification on this browser yet. Add dishes to your cart and submit your order to begin."
            />
            <Button variant="secondary" onClick={onRecoverSession}>
              Check for existing browser session
            </Button>
          </div>
        </Panel>
      )}

      {withdrawError && <StateBanner tone="danger" message={withdrawError} />}

      {isLoading ? (
        <StateBanner tone="info" message="Loading orders..." />
      ) : orders.length === 0 ? (
        <Panel>
          <p className="text-sm" style={{ color: 'var(--df-text-secondary)' }}>
            No orders submitted yet.
          </p>
        </Panel>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <Panel key={order.id}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5" style={{ borderColor: 'var(--df-border-subtle)' }}>
                <div>
                  <p className="font-bold">
                    {order.displayNumber} · {order.source === 'POS' ? 'Staff POS' : 'QR Order'}
                  </p>
                  <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                    {new Date(order.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
                <StatusPill tone={decisionTone(order.decisionStatus)} label={order.decisionStatus} />
              </div>

              <div className="mt-2.5 space-y-2">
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
                      {order.decisionStatus === 'PENDING' && (
                        <p className="text-xs font-medium" style={{ color: 'var(--df-warning-text)' }}>
                          Waiting for confirmation
                        </p>
                      )}
                      {order.decisionStatus === 'ACCEPTED' && item.kitchenTaskStatus && (
                        <p className="text-xs font-medium" style={{ color: 'var(--df-sage)' }}>
                          {item.kitchenTaskStatus === 'QUEUED'
                            ? `Order confirmed · ${item.stationName}`
                            : item.kitchenTaskStatus === 'PREPARING'
                              ? `Being prepared · ${item.stationName}`
                              : item.kitchenTaskStatus === 'READY' && item.kitchenTaskServedAt
                                ? `Served · ${item.stationName}`
                                : item.kitchenTaskStatus === 'READY'
                                  ? `Ready for serving · ${item.stationName}`
                                  : `${item.kitchenTaskStatus} · ${item.stationName}`}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 font-semibold">
                      {item.acceptedLineAmountMinor
                        ? formatMoney(item.acceptedLineAmountMinor)
                        : formatMoney(String(BigInt(item.quotedUnitPriceMinor) * BigInt(item.quantity)))}
                    </span>
                  </div>
                ))}
              </div>

              {order.decisionReason && (
                <div className="mt-2.5">
                  <StateBanner
                    tone={order.decisionStatus === 'REJECTED' ? 'danger' : 'info'}
                    message={`Note: ${order.decisionReason}`}
                  />
                </div>
              )}

              <div className="mt-3 flex items-center justify-between border-t pt-2.5 text-sm font-bold" style={{ borderColor: 'var(--df-border-subtle)' }}>
                <span>{order.decisionStatus === 'ACCEPTED' ? 'Accepted food subtotal' : 'Quoted subtotal'}</span>
                <span style={{ color: 'var(--df-brand-primary)' }}>
                  {formatMoney(order.acceptedSubtotalMinor ?? order.quotedSubtotalMinor)}
                </span>
              </div>

              {order.decisionStatus === 'PENDING' && (
                <div className="mt-3 flex justify-end">
                  <Button
                    variant="secondary"
                    disabled={withdrawMut.isPending}
                    onClick={() => withdrawMut.mutate(order)}
                  >
                    {withdrawMut.isPending ? 'Withdrawing...' : 'Withdraw order'}
                  </Button>
                </div>
              )}
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
