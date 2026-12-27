import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DineFlowApiError } from '@dineflow/api-client';
import type { GuestSessionStatusDto, MenuItemDto, OrderQuotationDto } from '@dineflow/contracts';
import { Button, Panel, StateBanner } from '@dineflow/ui';
import { guestApi } from '../../lib/api.ts';
import { refetchAfterChange } from '../../lib/refetchAfterChange.ts';
import { useModalDialog } from '../../lib/useModalDialog.ts';
import { useGuestCartStore, type CartLineItem } from './cartStore.ts';
import { EarlierOrderNotice } from './EarlierOrderNotice.tsx';
import { checkEarlierOrder, isSending, sendOrder, toOrderItems } from './orderSubmission.ts';
import { isUnsettled, useSubmission, writeSubmission } from './submission.ts';

const EMPTY_CART: CartLineItem[] = [];

function formatMoney(paiseStr: string): string {
  const p = Number(paiseStr);
  return `₹${(p / 100).toFixed(2)}`;
}

export function CartDrawer({
  qrId,
  observedSessionId,
  scopeKey,
  guestSession,
  menuItems,
  onClose,
  onEditLine,
  onSubmitted,
  start,
}: {
  qrId: string;
  observedSessionId: string;
  scopeKey: string;
  guestSession: GuestSessionStatusDto | null;
  menuItems: MenuItemDto[];
  onClose: () => void;
  onEditLine: (line: CartLineItem) => void;
  onSubmitted: () => void;
  /** Asking for this browser to become the table's ordering device. */
  start: { run: () => void; pending: boolean; error: string | null };
}) {
  const qc = useQueryClient();
  const dialogRef = useModalDialog(onClose);
  const lines = useGuestCartStore((s) => s.cartsByScope[scopeKey]) ?? EMPTY_CART;
  const updateQuantity = useGuestCartStore((s) => s.updateQuantity);
  const removeLine = useGuestCartStore((s) => s.removeLine);
  const syncItemPricingVersions = useGuestCartStore((s) => s.syncItemPricingVersions);
  const removeSent = useGuestCartStore((s) => s.removeSent);

  const [conflictMessage, setConflictMessage] = useState<string | null>(null);
  const [manualPriceReview, setManualPriceReview] = useState(false);

  const linePayloadKey = lines
    .map((l) => `${l.lineKey}:${l.quantity}:${l.pricingVersion}`)
    .join('|');

  const quoteQuery = useQuery<OrderQuotationDto, DineFlowApiError>({
    queryKey: ['guest', 'quote', scopeKey, linePayloadKey],
    enabled: lines.length > 0,
    retry: false,
    queryFn: () =>
      guestApi.quoteGuestOrder({
        qrId,
        observedSessionId,
        items: lines.map((l) => ({
          menuItemId: l.menuItemId,
          variantId: l.variantId,
          modifierOptionIds: l.modifierOptionIds,
          quantity: l.quantity,
          instructions: l.instructions,
          expectedPricingVersion: l.pricingVersion,
        })),
      }),
  });

  const hasQuoteMismatch = Boolean(
    quoteQuery.data?.items.some((qItem, idx) => {
      const cartLine = lines[idx];
      return (
        cartLine &&
        (qItem.pricingVersion !== cartLine.pricingVersion ||
          qItem.unitPriceMinor !== cartLine.unitPriceMinor)
      );
    }),
  );
  const priceReviewRequired = manualPriceReview || hasQuoteMismatch;
  const effectiveConflictMessage =
    conflictMessage ??
    (hasQuoteMismatch
      ? 'Menu pricing changed since you added items. Review the updated server quotation below before submitting.'
      : null);

  const submission = useSubmission(scopeKey);
  const sending = isSending(scopeKey);
  const cartChanged = isUnsettled(submission) && submission.payload !== JSON.stringify(toOrderItems(scopeKey));
  /** The earlier order has to be dealt with before this cart may be sent. */
  const blockedByEarlierOrder =
    cartChanged ||
    submission?.state === 'UNVERIFIABLE' ||
    (submission?.state === 'CONFIRMED' && lines.length > 0);
  /** Only an unanswered first order may still be repeated without access; anything new needs it. */
  const mustStart = !guestSession && !(isUnsettled(submission) && submission.kind === 'INITIAL');
  const visit = { qrId, observedSessionId, scopeKey };

  const refresh = () => {
    void refetchAfterChange(qc, ['guest', 'session']);
    void refetchAfterChange(qc, ['guest', 'orders']);
    void refetchAfterChange(qc, ['guest', 'table', qrId]);
  };

  const checkMutation = useMutation({
    mutationFn: () => checkEarlierOrder(qc, visit, guestSession ?? null),
    onSuccess: () => {
      setConflictMessage(null);
      refresh();
    },
    onError: (err: Error) => {
      setConflictMessage(err.message);
      // A refusal may mean the credential or visit is gone; let the session read find out.
      refresh();
    },
  });

  const submitMutation = useMutation({
    mutationFn: () => sendOrder(qc, visit, guestSession?.status === 'APPROVED' ? guestSession.csrfToken : null),
    onSuccess: (result) => {
      setConflictMessage(null);
      setManualPriceReview(false);
      refresh();
      if (result === 'SENT') onSubmitted();
    },
    onError: (err: Error) => {
      if (err instanceof DineFlowApiError) {
        if (err.code === 'PRICE_CHANGED' || err.code === 'MENU_ITEM_UNAVAILABLE' || err.code === 'PRICE_CONFIGURATION_REQUIRED') {
          setConflictMessage(err.message);
          if (err.code === 'PRICE_CHANGED') {
            setManualPriceReview(true);
          }
          void qc.invalidateQueries({ queryKey: ['guest', 'menu', qrId] });
          void quoteQuery.refetch();
          return;
        }
        setConflictMessage(err.message);
      } else {
        setConflictMessage(err.message);
      }
    },
  });

  const handleAcceptUpdatedPrices = () => {
    if (!quoteQuery.data) return;
    syncItemPricingVersions(
      scopeKey,
      quoteQuery.data.items.map((q) => ({
        menuItemId: q.menuItemId,
        pricingVersion: q.pricingVersion,
        unitPriceMinor: q.unitPriceMinor,
      })),
    );
    setManualPriceReview(false);
    setConflictMessage(null);
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 outline-none sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="max-h-[90vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:max-w-lg sm:rounded-2xl"
        style={{ color: 'var(--df-text-primary)', fontFamily: 'var(--df-font-ui)' }}
      >
        <div className="flex items-center justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--df-border-subtle)' }}>
          <div>
            <h2 id="cart-drawer-title" className="text-lg font-bold">
              Your order
            </h2>
            <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
              Prices and demonstration tax are calculated by the server.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="rounded-lg px-2.5 py-1 text-sm font-semibold"
            style={{ backgroundColor: 'var(--df-neutral-surface)' }}
          >
            ✕
          </button>
        </div>

        <EarlierOrderNotice
          submission={submission}
          sending={sending || submitMutation.isPending}
          cartChanged={cartChanged}
          hasCartItems={lines.length > 0}
          checking={checkMutation.isPending}
          canCheck={!isUnsettled(submission) || submission.kind === 'INITIAL' || Boolean(guestSession)}
          onCheck={() => checkMutation.mutate()}
          onAcknowledge={() => writeSubmission(scopeKey, null)}
          onRemoveRest={() => {
            removeSent(scopeKey, lines);
            writeSubmission(scopeKey, null);
          }}
        />

        {lines.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm" style={{ color: 'var(--df-text-secondary)' }}>
              Your cart is empty. Add dishes from the menu to begin.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {effectiveConflictMessage && (
              <div className="space-y-2">
                <StateBanner tone="warning" message={effectiveConflictMessage} />
                {priceReviewRequired && quoteQuery.data && (
                  <Button variant="secondary" onClick={handleAcceptUpdatedPrices}>
                    Review &amp; accept updated prices
                  </Button>
                )}
              </div>
            )}

            {quoteQuery.isError && (
              <StateBanner
                tone="danger"
                message={quoteQuery.error.message}
              />
            )}

            <div className="divide-y rounded-xl border px-3" style={{ borderColor: 'var(--df-border-subtle)' }}>
              {lines.map((line, idx) => {
                const quotedLine = quoteQuery.data?.items[idx];
                const menuItem = menuItems.find((m) => m.id === line.menuItemId);
                const unavailable = menuItem && (!menuItem.available || menuItem.pricingStatus === 'PRICE_REQUIRED');
                return (
                  <div key={line.lineKey} className="py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{line.menuItemName}</p>
                        {(line.variantName || line.modifierNames.length > 0) && (
                          <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                            {[line.variantName, ...line.modifierNames].filter(Boolean).join(' · ')}
                          </p>
                        )}
                        {line.instructions && (
                          <p className="text-xs italic" style={{ color: 'var(--df-text-secondary)' }}>
                            Note: {line.instructions}
                          </p>
                        )}
                        {unavailable && (
                          <p className="mt-1 text-xs font-semibold" style={{ color: 'var(--df-danger-text)' }}>
                            Currently unavailable — remove to continue
                          </p>
                        )}
                      </div>
                      <p className="shrink-0 font-bold" style={{ color: 'var(--df-brand-primary)' }}>
                        {quotedLine
                          ? formatMoney(quotedLine.lineAmountMinor)
                          : formatMoney(String(BigInt(line.unitPriceMinor) * BigInt(line.quantity)))}
                      </p>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-2 rounded-lg border px-1.5 py-0.5" style={{ borderColor: 'var(--df-border-subtle)' }}>
                        <button
                          type="button"
                          aria-label={`Decrease quantity of ${line.menuItemName}`}
                          onClick={() => updateQuantity(scopeKey, line.lineKey, -1)}
                          className="h-7 w-7 font-bold"
                        >
                          −
                        </button>
                        <span className="w-5 text-center text-xs font-bold">{line.quantity}</span>
                        <button
                          type="button"
                          aria-label={`Increase quantity of ${line.menuItemName}`}
                          onClick={() => updateQuantity(scopeKey, line.lineKey, 1)}
                          className="h-7 w-7 font-bold"
                        >
                          +
                        </button>
                      </div>

                      <div className="flex items-center gap-3 text-xs">
                        {menuItem && (
                          <button
                            type="button"
                            className="font-semibold underline"
                            style={{ color: 'var(--df-brand-primary)' }}
                            onClick={() => onEditLine(line)}
                          >
                            Edit
                          </button>
                        )}
                        <button
                          type="button"
                          className="font-semibold"
                          style={{ color: 'var(--df-danger-text)' }}
                          onClick={() => removeLine(scopeKey, line.lineKey)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {quoteQuery.data && (
              <Panel>
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between">
                    <span style={{ color: 'var(--df-text-secondary)' }}>Food subtotal</span>
                    <span>{formatMoney(quoteQuery.data.subtotalMinor)}</span>
                  </div>
                  <div className="flex justify-between text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                    <span>Demo CGST · {(quoteQuery.data.demoCgstBps / 100).toFixed(1)}%</span>
                    <span>{formatMoney(quoteQuery.data.cgstMinor)}</span>
                  </div>
                  <div className="flex justify-between text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                    <span>Demo SGST · {(quoteQuery.data.demoSgstBps / 100).toFixed(1)}%</span>
                    <span>{formatMoney(quoteQuery.data.sgstMinor)}</span>
                  </div>
                  <div
                    className="flex justify-between border-t pt-2 text-base font-bold"
                    style={{ borderColor: 'var(--df-border-subtle)' }}
                  >
                    <span>Estimated total</span>
                    <span style={{ color: 'var(--df-brand-primary)' }}>
                      {formatMoney(quoteQuery.data.estimatedTotalMinor)}
                    </span>
                  </div>
                </div>
              </Panel>
            )}

            {!blockedByEarlierOrder && mustStart && (
              <div className="space-y-2">
                {start.error && <StateBanner tone="danger" message={start.error} />}
                <Button className="w-full" disabled={start.pending} onClick={start.run}>
                  {start.pending ? 'Starting...' : 'Start Ordering'}
                </Button>
              </div>
            )}

            {!blockedByEarlierOrder && !mustStart && (
            <Button
              className="w-full"
              disabled={
                submitMutation.isPending ||
                sending ||
                quoteQuery.isLoading ||
                quoteQuery.isError ||
                priceReviewRequired ||
                !quoteQuery.data
              }
              onClick={() => submitMutation.mutate()}
            >
              {submitMutation.isPending
                ? 'Submitting order...'
                : quoteQuery.data
                  ? `Submit order · ${formatMoney(quoteQuery.data.estimatedTotalMinor)}`
                  : 'Submit order'}
            </Button>
            )}

            <p className="text-center text-xs" style={{ color: 'var(--df-text-secondary)' }}>
              Your order will be confirmed by our team before preparation begins.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
