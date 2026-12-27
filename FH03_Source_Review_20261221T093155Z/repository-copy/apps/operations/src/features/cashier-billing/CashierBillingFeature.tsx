import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, CreditCard, Receipt as ReceiptIcon, RefreshCw, ShieldAlert } from 'lucide-react';
import { DineFlowApiError } from '@dineflow/api-client';
import type {
  BillingBillDetailDto,
  BillingBillSummaryDto,
  BillingBillsResponseDto,
  PaymentMethodDto,
  SettleBillInput,
} from '@dineflow/contracts';
import { Button, Panel, StateBanner, StatusPill, type SemanticTone } from '@dineflow/ui';
import { useAuth } from '../auth/context/AuthContext.tsx';
import { opsApi } from '../../lib/api.ts';
import { ReceiptPrintableCard } from './ReceiptPrintableCard.tsx';
import { formatInrFromMinor, parseRupeesInputToMinor } from './currency.ts';

function billTone(status: BillingBillSummaryDto['status']): SemanticTone {
  if (status === 'SETTLED') return 'success';
  if (status === 'FINALIZED') return 'info';
  if (status === 'DRAFT') return 'warning';
  return 'danger';
}

function methodLabel(method: PaymentMethodDto): string {
  if (method === 'CASH') return 'Cash';
  if (method === 'UPI_EXTERNAL') return 'External UPI';
  return 'External Card';
}

export type CashierViewTab = 'queue' | 'transactions';

export function CashierBillingFeature({
  activeTab,
  onTabChange,
  connected,
}: {
  activeTab: CashierViewTab;
  onTabChange: (tab: CashierViewTab) => void;
  connected: boolean;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const canSettle = user?.permissions.includes('billing:settle') ?? false;
  const canSettleHistorical = user?.permissions.includes('billing:settle_historical') ?? false;
  const canAdjust = user?.permissions.includes('billing:adjust') ?? false;
  const canReopenCheckout = user?.permissions.includes('billing:reopen_checkout') ?? false;
  const canReopenFinalized = user?.permissions.includes('billing:reopen_finalized') ?? false;
  const canReverse = user?.permissions.includes('billing:reverse_settlement') ?? false;
  const canCorrectMethod = user?.permissions.includes('billing:reverse_settlement') ?? false;
  const canCancelQueued = user?.permissions.includes('orders:cancel_queued') ?? false;
  const canResolvePrep = user?.permissions.includes('exceptions:resolve_prep') ?? false;

  const [selectedBillId, setSelectedBillId] = useState<string | null>(null);
  const [mobileShowDetail, setMobileShowDetail] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger' | 'info'; message: string } | null>(null);

  // Settlement form state — isolated per selectedBillId
  const [method, setMethod] = useState<PaymentMethodDto>('CASH');
  const [externalOutcome, setExternalOutcome] = useState<'CONFIRMED' | 'UNCERTAIN' | 'FAILED'>('CONFIRMED');
  const [cashTenderInput, setCashTenderInput] = useState('');
  const [externalRef, setExternalRef] = useState('');
  const [externalVerified, setExternalVerified] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingIdemKey, setPendingIdemKey] = useState<string | null>(null);
  const [waiveItemId, setWaiveItemId] = useState<string | null>(null);
  const [waiveReason, setWaiveReason] = useState('');
  const [cancelOrderItemId, setCancelOrderItemId] = useState<string | null>(null);
  const [cancelItemReason, setCancelItemReason] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reverseReason, setReverseReason] = useState('');
  const [reverseOpen, setReverseOpen] = useState(false);
  const [correctMethodTarget, setCorrectMethodTarget] = useState<PaymentMethodDto>('UPI_EXTERNAL');
  const [correctReason, setCorrectReason] = useState('');
  const [correctOpen, setCorrectOpen] = useState(false);

  const billsQuery = useQuery({
    queryKey: ['billing', 'bills'],
    queryFn: () => opsApi.getBillingBills(),
    refetchInterval: connected ? false : 15_000,
  });

  const allBills = billsQuery.data?.bills ?? [];
  const queueBills = allBills.filter((b) => b.status !== 'SETTLED');
  const settledBills = allBills.filter((b) => b.status === 'SETTLED');
  const visibleList = activeTab === 'queue' ? queueBills : settledBills;

  const effectiveSelectedId =
    selectedBillId && visibleList.some((b) => b.id === selectedBillId)
      ? selectedBillId
      : (visibleList[0]?.id ?? null);

  const resetSettlementForm = () => {
    setMethod('CASH');
    setExternalOutcome('CONFIRMED');
    setCashTenderInput('');
    setExternalRef('');
    setExternalVerified(false);
    setConfirmOpen(false);
    setPendingIdemKey(null);
    setWaiveItemId(null);
    setWaiveReason('');
    setReopenOpen(false);
    setReopenReason('');
    setReverseOpen(false);
    setReverseReason('');
    setCorrectOpen(false);
    setCorrectReason('');
  };

  const detailQuery = useQuery({
    queryKey: ['billing', 'bill', effectiveSelectedId ?? 'none'],
    enabled: Boolean(effectiveSelectedId),
    queryFn: async () => {
      const incoming = await opsApi.getBillingBillDetail(effectiveSelectedId!);
      const cached = qc.getQueryData<BillingBillDetailDto>(['billing', 'bill', effectiveSelectedId!]);
      if (cached && incoming.version < cached.version) {
        return cached;
      }
      return incoming;
    },
    refetchInterval: connected ? false : 15_000,
  });

  const detail = detailQuery.data ?? null;

  const reconcileBillingCache = (updated: BillingBillDetailDto) => {
    qc.setQueryData(['billing', 'bill', updated.id], updated);
    qc.setQueriesData<BillingBillsResponseDto>({ queryKey: ['billing', 'bills'] }, (prev) => {
      if (!prev) return prev;
      const nextBills = prev.bills.map((b) =>
        b.id === updated.id
          ? {
              ...b,
              sessionStatus: updated.sessionStatus,
              sessionVersion: updated.sessionVersion,
              status: updated.status,
              currentRevisionId: updated.currentRevisionId,
              subtotalMinor: updated.subtotalMinor,
              adjustmentMinor: updated.adjustmentMinor,
              cgstMinor: updated.cgstMinor,
              sgstMinor: updated.sgstMinor,
              totalMinor: updated.totalMinor,
              version: updated.version,
              acceptedOrderCount: updated.acceptedOrderCount,
              acceptedItemCount: updated.acceptedItemCount,
              billRequestId: updated.billRequestId,
              billRequestStatus: updated.billRequestStatus,
              billRequestVersion: updated.billRequestVersion,
              checkoutStartedAt: updated.checkoutStartedAt,
              blockerCount: updated.blockerCount,
              blockers: updated.blockers,
              receiptId: updated.receiptId,
              receiptNumber: updated.receiptNumber,
              settledAt: updated.settledAt,
              paymentMethod: updated.paymentMethod,
              updatedAt: updated.updatedAt,
            }
          : b,
      );
      let outstandingCount = 0;
      let outstandingMinor = 0n;
      let collectedMinor = 0n;
      let settledCount = 0;
      for (const b of nextBills) {
        if (b.status !== 'SETTLED') {
          outstandingCount += 1;
          outstandingMinor += BigInt(b.totalMinor);
        } else {
          settledCount += 1;
          collectedMinor += BigInt(b.totalMinor);
        }
      }
      return {
        bills: nextBills,
        summary: {
          outstandingCount,
          outstandingAmountMinor: outstandingMinor.toString(),
          collectedAmountMinor: collectedMinor.toString(),
          settledCount,
        },
      };
    });
  };

  const beginMut = useMutation({
    mutationFn: () =>
      opsApi.beginCheckout(
        detail!.sessionId,
        { expectedVersion: detail!.sessionVersion },
        crypto.randomUUID(),
      ),
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: ['billing'] });
    },
    onSuccess: async (updated) => {
      reconcileBillingCache(updated);
      setFeedback({ tone: 'success', message: 'Checkout started. Review fulfillment readiness below.' });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['billing'] }),
        qc.invalidateQueries({ queryKey: ['service'] }),
      ]);
    },
    onError: (err: Error) => {
      setFeedback({ tone: 'danger', message: err instanceof DineFlowApiError ? err.message : err.message });
      void qc.invalidateQueries({ queryKey: ['billing'] });
    },
  });

  const finalizeMut = useMutation({
    mutationFn: () =>
      opsApi.finalizeBill(
        detail!.id,
        { expectedVersion: detail!.version },
        crypto.randomUUID(),
      ),
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: ['billing'] });
    },
    onSuccess: async (updated) => {
      reconcileBillingCache(updated);
      setFeedback({ tone: 'success', message: 'Bill finalized. Immutable payable revision locked.' });
      await qc.invalidateQueries({ queryKey: ['billing'] });
    },
    onError: (err: Error) => {
      setFeedback({ tone: 'danger', message: err instanceof DineFlowApiError ? err.message : err.message });
      void qc.invalidateQueries({ queryKey: ['billing'] });
    },
  });

  const settleMut = useMutation({
    mutationFn: ({ billId, input, idemKey }: { billId: string; input: SettleBillInput; idemKey: string }) =>
      opsApi.settleBill(billId, input, idemKey),
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: ['billing'] });
    },
    onSuccess: async (res) => {
      setConfirmOpen(false);
      setPendingIdemKey(null);
      reconcileBillingCache(res.bill);
      if (res.receipt) {
        setFeedback({
          tone: 'success',
          message: `Payment recorded (${methodLabel(res.payment.method)} · ${formatInrFromMinor(res.payment.amountMinor)}). Receipt ${res.receipt.receiptNumber} issued.`,
        });
      } else if (res.payment.status === 'UNCERTAIN') {
        setFeedback({
          tone: 'info',
          message: `External payment marked UNCERTAIN (${methodLabel(res.payment.method)}). Resolve once terminal confirms or fails.`,
        });
      } else {
        setFeedback({
          tone: 'danger',
          message: `Payment recorded as FAILED (${methodLabel(res.payment.method)}). No receipt issued.`,
        });
      }
      await qc.invalidateQueries({ queryKey: ['billing'] });
    },
    onError: (err: Error) => {
      setFeedback({
        tone: 'danger',
        message:
          err instanceof DineFlowApiError
            ? err.message
            : 'Network interruption while recording settlement. Refresh status or retry safely with the preserved idempotency key.',
      });
      void qc.invalidateQueries({ queryKey: ['billing'] });
    },
  });

  const cancelItemMut = useMutation({
    mutationFn: ({ orderItemId, reason, expectedVersion }: { orderItemId: string; reason: string; expectedVersion: number }) =>
      opsApi.cancelOrderItem(orderItemId, { reason, expectedVersion }, crypto.randomUUID()),
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: ['billing'] });
    },
    onSuccess: async (res) => {
      setCancelOrderItemId(null);
      setCancelItemReason('');
      qc.setQueryData<BillingBillDetailDto>(['billing', 'bill', res.billId], (prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          totalMinor: res.billTotalMinor,
          version: Math.max(prev.version, res.billVersion),
          items: prev.items.map((it) =>
            it.orderItemId === res.orderItemId
              ? {
                  ...it,
                  kitchenTaskStatus: 'CANCELLED',
                  kitchenTaskVersion: Math.max(it.kitchenTaskVersion ?? 0, res.kitchenTaskVersion),
                  voidedAt: it.voidedAt ?? new Date().toISOString(),
                }
              : it,
          ),
        };
      });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['billing'] }),
        qc.invalidateQueries({ queryKey: ['kitchen'] }),
        qc.invalidateQueries({ queryKey: ['staff', 'orders'] }),
      ]);
      setFeedback({
        tone: 'success',
        message: `Order line cancelled (${res.adjustmentType} · -${formatInrFromMinor(res.adjustmentAmountMinor)}).`,
      });
    },
    onError: (err: Error) => {
      setFeedback({ tone: 'danger', message: err.message });
      void qc.invalidateQueries({ queryKey: ['billing'] });
    },
  });

  const adjustMut = useMutation({
    mutationFn: ({ billItemId, reason }: { billItemId: string; reason: string }) =>
      opsApi.createBillAdjustment(
        detail!.id,
        { billItemId, adjustmentType: 'SERVED_WAIVER', reason, expectedVersion: detail!.version },
        crypto.randomUUID(),
      ),
    onSuccess: async (updated) => {
      reconcileBillingCache(updated);
      setWaiveItemId(null);
      setWaiveReason('');
      await qc.invalidateQueries({ queryKey: ['billing'] });
      setFeedback({ tone: 'success', message: 'Served item waiver applied and bill totals recalculated.' });
    },
    onError: (err: Error) => {
      setFeedback({ tone: 'danger', message: err.message });
      void qc.invalidateQueries({ queryKey: ['billing'] });
    },
  });

  const reopenMut = useMutation({
    mutationFn: ({ reason }: { reason: string }) =>
      opsApi.reopenBill(detail!.id, { reason, expectedVersion: detail!.version }, crypto.randomUUID()),
    onSuccess: async (updated) => {
      reconcileBillingCache(updated);
      setReopenOpen(false);
      setReopenReason('');
      await Promise.all([qc.invalidateQueries({ queryKey: ['billing'] }), qc.invalidateQueries({ queryKey: ['sessions'] })]);
      setFeedback({ tone: 'success', message: 'Checkout reopened. Guest ordering and bill edits are active again.' });
    },
    onError: (err: Error) => {
      setFeedback({ tone: 'danger', message: err.message });
      void qc.invalidateQueries({ queryKey: ['billing'] });
    },
  });

  const resolveUncertainMut = useMutation({
    mutationFn: ({ paymentId, resolution, externalReference }: { paymentId: string; resolution: 'CONFIRMED' | 'FAILED'; externalReference?: string }) =>
      opsApi.resolvePaymentUncertainty(
        detail!.id,
        { paymentId, resolution, ...(externalReference ? { externalReference } : {}), expectedVersion: detail!.version },
        crypto.randomUUID(),
      ),
    onSuccess: async (res) => {
      reconcileBillingCache(res.bill);
      setFeedback({
        tone: res.bill.status === 'SETTLED' ? 'success' : 'info',
        message: res.bill.status === 'SETTLED' ? 'Uncertain payment confirmed and receipt issued.' : 'Uncertain payment marked failed; bill returned to payable state.',
      });
      await qc.invalidateQueries({ queryKey: ['billing'] });
    },
    onError: (err: Error) => {
      setFeedback({ tone: 'danger', message: err.message });
      void qc.invalidateQueries({ queryKey: ['billing'] });
    },
  });

  const reverseMut = useMutation({
    mutationFn: ({ paymentId, reason }: { paymentId: string; reason: string }) =>
      opsApi.reverseSettlement(
        detail!.id,
        { paymentId, reason, expectedVersion: detail!.version },
        crypto.randomUUID(),
      ),
    onSuccess: async (updated) => {
      reconcileBillingCache(updated);
      setReverseOpen(false);
      setReverseReason('');
      await qc.invalidateQueries({ queryKey: ['billing'] });
      setFeedback({ tone: 'info', message: 'Settlement reversed and receipt voided. Reopen bill to adjust or re-settle.' });
    },
    onError: (err: Error) => {
      setFeedback({ tone: 'danger', message: err.message });
      void qc.invalidateQueries({ queryKey: ['billing'] });
    },
  });

  const correctMethodMut = useMutation({
    mutationFn: ({ paymentId, correctedMethod, reason }: { paymentId: string; correctedMethod: PaymentMethodDto; reason: string }) =>
      opsApi.correctPaymentMethod(
        detail!.id,
        { paymentId, correctedMethod, reason, expectedVersion: detail!.version },
        crypto.randomUUID(),
      ),
    onSuccess: async (updated) => {
      reconcileBillingCache(updated);
      setCorrectOpen(false);
      setCorrectReason('');
      await qc.invalidateQueries({ queryKey: ['billing'] });
      setFeedback({ tone: 'success', message: 'Payment method corrected and audit record saved.' });
    },
    onError: (err: Error) => {
      setFeedback({ tone: 'danger', message: err.message });
      void qc.invalidateQueries({ queryKey: ['billing'] });
    },
  });

  const summary = billsQuery.data?.summary ?? {
    outstandingCount: 0,
    outstandingAmountMinor: '0',
    collectedAmountMinor: '0',
    settledCount: 0,
  };
  const billRequestsCount = queueBills.filter(
    (b) => b.billRequestStatus === 'OPEN' || b.billRequestStatus === 'ACKNOWLEDGED',
  ).length;

  const payableMinor = detail ? BigInt(detail.totalMinor) : 0n;
  const parsedCashTenderMinor = method === 'CASH' ? parseRupeesInputToMinor(cashTenderInput) : null;
  const cashTenderBig = parsedCashTenderMinor ? BigInt(parsedCashTenderMinor) : null;
  const cashValid = method === 'CASH' && cashTenderBig !== null && cashTenderBig >= payableMinor && payableMinor > 0n;
  const changeMinor = cashValid && cashTenderBig !== null ? cashTenderBig - payableMinor : null;

  const externalValid =
    (method === 'UPI_EXTERNAL' || method === 'CARD_EXTERNAL') &&
    payableMinor > 0n &&
    (externalOutcome !== 'CONFIRMED' || externalVerified);
  const isClosedVisit = detail?.sessionStatus === 'CLOSED';
  const canSettleCurrentBill = Boolean(
    detail &&
      (isClosedVisit
        ? canSettleHistorical && (detail.canSettleHistorical || detail.canSettle)
        : canSettle && detail.canSettle),
  );
  const canOpenConfirm = Boolean(canSettleCurrentBill && (method === 'CASH' ? cashValid : externalValid));

  const buildSettleInput = (): SettleBillInput | null => {
    if (!detail?.currentRevisionId) return null;
    if (method === 'CASH') {
      if (!parsedCashTenderMinor || !cashValid) return null;
      return {
        billRevisionId: detail.currentRevisionId,
        method: 'CASH',
        amountMinor: detail.totalMinor,
        cashTenderMinor: parsedCashTenderMinor,
        outcome: 'CONFIRMED',
      };
    }
    if (externalOutcome === 'CONFIRMED' && !externalVerified) return null;
    return {
      billRevisionId: detail.currentRevisionId,
      method,
      amountMinor: detail.totalMinor,
      ...(externalRef.trim() ? { externalReference: externalRef.trim() } : {}),
      outcome: externalOutcome,
    };
  };

  const handleConfirmSettlement = () => {
    if (!detail) return;
    const input = buildSettleInput();
    if (!input) return;
    const key = pendingIdemKey ?? crypto.randomUUID();
    setPendingIdemKey(key);
    settleMut.mutate({ billId: detail.id, input, idemKey: key });
  };

  return (
    <div className="space-y-4">
      {/* KPI summary cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 print:hidden">
        <Panel>
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--df-text-secondary)' }}>
            Bill requests
          </p>
          <p className="mt-1 text-2xl font-bold" style={{ color: 'var(--df-brand-primary)' }}>
            {billRequestsCount}
          </p>
        </Panel>
        <Panel>
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--df-text-secondary)' }}>
            Outstanding ({summary.outstandingCount})
          </p>
          <p className="mt-1 text-2xl font-bold" style={{ color: 'var(--df-brand-primary)' }}>
            {formatInrFromMinor(summary.outstandingAmountMinor)}
          </p>
        </Panel>
        <Panel>
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--df-text-secondary)' }}>
            Collected ({summary.settledCount})
          </p>
          <p className="mt-1 text-2xl font-bold" style={{ color: 'var(--df-sage)' }}>
            {formatInrFromMinor(summary.collectedAmountMinor)}
          </p>
        </Panel>
      </div>

      {/* View tabs & refresh */}
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex gap-2" role="tablist" aria-label="Cashier views">
          <Button
            role="tab"
            aria-selected={activeTab === 'queue'}
            variant={activeTab === 'queue' ? 'primary' : 'secondary'}
            className="min-h-11"
            onClick={() => {
              onTabChange('queue');
              setMobileShowDetail(false);
            }}
          >
            Checkout queue ({queueBills.length})
          </Button>
          <Button
            role="tab"
            aria-selected={activeTab === 'transactions'}
            variant={activeTab === 'transactions' ? 'primary' : 'secondary'}
            className="min-h-11"
            onClick={() => {
              onTabChange('transactions');
              setMobileShowDetail(false);
            }}
          >
            Transactions ({settledBills.length})
          </Button>
        </div>
        <Button
          variant="secondary"
          className="min-h-11"
          onClick={() => void qc.invalidateQueries({ queryKey: ['billing'] })}
          aria-label="Refresh billing data"
        >
          <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {feedback && (
        <div className="print:hidden">
          <StateBanner tone={feedback.tone} message={feedback.message} />
        </div>
      )}

      {billsQuery.isLoading ? (
        <Panel>
          <StateBanner tone="info" message="Loading checkout queue..." />
        </Panel>
      ) : billsQuery.isError ? (
        <Panel>
          <StateBanner tone="danger" message={billsQuery.error.message} />
        </Panel>
      ) : visibleList.length === 0 ? (
        <Panel>
          <StateBanner
            tone="info"
            message={
              activeTab === 'queue'
                ? 'No active or pending checkout bills right now.'
                : 'No settled transactions recorded yet.'
            }
          />
        </Panel>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[340px_1fr] lg:items-start">
          {/* Queue / Transactions list */}
          <div className={`${mobileShowDetail ? 'hidden lg:block' : 'block'} space-y-2.5 print:hidden`}>
            {visibleList.map((b) => {
              const isSelected = b.id === effectiveSelectedId;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setSelectedBillId(b.id);
                    // Selecting the current bill is an explicit review action too: refresh its
                    // authoritative blockers if a realtime invalidation was missed.
                    void qc.invalidateQueries({ queryKey: ['billing', 'bill', b.id] });
                    setMobileShowDetail(true);
                    setFeedback(null);
                    resetSettlementForm();
                  }}
                  aria-label={`Select Table ${b.tableNumber} bill`}
                  className="w-full rounded-xl border p-3.5 text-left transition-colors"
                  style={{
                    backgroundColor: isSelected ? 'var(--df-surface-card)' : '#FFFFFF',
                    borderColor: isSelected ? 'var(--df-brand-primary)' : 'var(--df-border-subtle)',
                    boxShadow: isSelected ? '0 0 0 1px var(--df-brand-primary)' : undefined,
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold">Table {b.tableNumber}</p>
                      <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                        {b.areaName} · {b.acceptedOrderCount} order{b.acceptedOrderCount === 1 ? '' : 's'}
                      </p>
                    </div>
                    <StatusPill tone={billTone(b.status)} label={b.status} />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-base font-bold" style={{ color: 'var(--df-brand-primary)' }}>
                      {formatInrFromMinor(b.totalMinor)}
                    </span>
                    <span className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                      {b.status === 'SETTLED' && b.receiptNumber
                        ? b.receiptNumber
                        : b.sessionStatus === 'CLOSED'
                          ? `Closed · ${b.closureOutcome ?? 'Historical'}`
                          : b.billRequestStatus === 'OPEN' || b.billRequestStatus === 'ACKNOWLEDGED'
                            ? 'Bill requested'
                            : b.blockerCount > 0
                              ? `${b.blockerCount} blocker${b.blockerCount === 1 ? '' : 's'}`
                              : 'Ready'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Bill inspector & contextual actions */}
          <div className={`${mobileShowDetail ? 'block' : 'hidden lg:block'} space-y-4`}>
            <div className="lg:hidden print:hidden">
              <Button
                variant="secondary"
                className="min-h-11"
                onClick={() => setMobileShowDetail(false)}
              >
                <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Back to queue
              </Button>
            </div>

            {detailQuery.isLoading ? (
              <Panel>
                <StateBanner tone="info" message="Loading bill details..." />
              </Panel>
            ) : detailQuery.isError ? (
              <Panel>
                <StateBanner tone="danger" message={detailQuery.error.message} />
              </Panel>
            ) : detail ? (
              <>
                <Panel className="space-y-4 print:hidden">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--df-border-subtle)' }}>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--df-brand-primary)' }}>
                        Table {detail.tableNumber} · {detail.areaName}
                      </p>
                      <h2 className="text-lg font-bold">
                        Table {detail.tableNumber} — Bill review
                      </h2>
                      <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                        {detail.acceptedOrderCount} accepted order{detail.acceptedOrderCount === 1 ? '' : 's'} · Visit {detail.sessionStatus}
                        {detail.currentRevisionId && detail.revisions[0]
                          ? ` · Revision #${detail.revisions[0].revisionNumber}`
                          : ''}
                      </p>
                    </div>
                    <StatusPill tone={billTone(detail.status)} label={detail.status} />
                  </div>

                  {detail.sessionStatus === 'CLOSED' && (
                    <StateBanner
                      tone={detail.status === 'SETTLED' ? 'success' : 'info'}
                      message={`Historical closed visit · Outcome: ${detail.closureOutcome ?? 'RECORDED'} · Guest credentials remain revoked and table occupancy is independent.`}
                    />
                  )}

                  {/* Line items */}
                  {detail.items.length === 0 ? (
                    <StateBanner
                      tone="info"
                      message="Empty bill — at least one accepted dish is required before checkout or finalization."
                    />
                  ) : (
                    <div className="space-y-2 text-sm">
                      {detail.items.map((item) => (
                        <div key={item.id} className="space-y-1">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <p className={`font-medium break-words ${item.voidedAt ? 'line-through opacity-60' : ''}`}>
                                {item.quantity} × {item.descriptionSnapshot}
                              </p>
                              <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                                {item.orderDisplayNumber} · {item.stationName} ·{' '}
                                {item.voidedAt ? `Adjusted (${item.voidReason ?? 'Waived'})` : item.kitchenTaskServedAt ? 'Served' : item.kitchenTaskStatus ?? '—'}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <span className={`font-semibold ${item.voidedAt ? 'line-through opacity-60' : ''}`}>
                                {formatInrFromMinor(item.lineAmountMinor)}
                              </span>
                              {canAdjust && detail.status === 'DRAFT' && !item.voidedAt && Boolean(item.kitchenTaskServedAt) && (
                                <Button
                                  type="button"
                                  className="px-2.5 py-1 text-xs"
                                  variant="secondary"
                                  onClick={() => {
                                    setWaiveItemId(item.id);
                                    setWaiveReason('');
                                    setCancelOrderItemId(null);
                                  }}
                                >
                                  Waive
                                </Button>
                              )}
                              {detail.status === 'DRAFT' &&
                                !item.voidedAt &&
                                !item.kitchenTaskServedAt &&
                                item.kitchenTaskStatus !== 'CANCELLED' &&
                                ((item.kitchenTaskStatus === 'QUEUED' && canCancelQueued) ||
                                  ((item.kitchenTaskStatus === 'PREPARING' || item.kitchenTaskStatus === 'READY') && canResolvePrep)) && (
                                  <Button
                                    type="button"
                                    className="px-2.5 py-1 text-xs"
                                    variant="secondary"
                                    disabled={cancelItemMut.isPending}
                                    onClick={() => {
                                      setCancelOrderItemId(item.orderItemId);
                                      setCancelItemReason('');
                                      setWaiveItemId(null);
                                    }}
                                  >
                                    Cancel item
                                  </Button>
                                )}
                            </div>
                          </div>
                          {cancelOrderItemId === item.orderItemId && (
                            <div className="space-y-2 rounded-lg border p-2 text-xs" style={{ borderColor: 'var(--df-border-subtle)' }}>
                              <p className="font-medium">
                                Cancel complete line ({item.quantity} × {item.descriptionSnapshot} · state:{' '}
                                {item.kitchenTaskStatus ?? '—'} · financial adjustment: -{formatInrFromMinor(item.lineAmountMinor)})
                              </p>
                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  type="text"
                                  value={cancelItemReason}
                                  onChange={(e) => setCancelItemReason(e.target.value)}
                                  placeholder="Reason for post-start or queued cancellation"
                                  className="min-w-44 flex-1 rounded-md border bg-white px-2.5 py-1.5 text-xs"
                                  style={{ borderColor: 'var(--df-border-subtle)' }}
                                />
                                <Button
                                  type="button"
                                  className="px-2.5 py-1 text-xs"
                                  disabled={cancelItemMut.isPending || cancelItemReason.trim().length < 2}
                                  onClick={() =>
                                    cancelItemMut.mutate({
                                      orderItemId: item.orderItemId,
                                      reason: cancelItemReason.trim(),
                                      expectedVersion: item.kitchenTaskVersion ?? 1,
                                    })
                                  }
                                >
                                  {cancelItemMut.isPending ? 'Cancelling...' : 'Confirm cancel line'}
                                </Button>
                                <Button
                                  type="button"
                                  className="px-2.5 py-1 text-xs"
                                  variant="secondary"
                                  disabled={cancelItemMut.isPending}
                                  onClick={() => setCancelOrderItemId(null)}
                                >
                                  Keep item
                                </Button>
                              </div>
                            </div>
                          )}
                          {waiveItemId === item.id && (
                            <div className="flex flex-wrap items-center gap-2 rounded-lg border p-2" style={{ borderColor: 'var(--df-border-subtle)' }}>
                              <input
                                type="text"
                                value={waiveReason}
                                onChange={(e) => setWaiveReason(e.target.value)}
                                placeholder="Reason for served item waiver"
                                className="min-w-44 flex-1 rounded-md border bg-white px-2.5 py-1.5 text-xs"
                                style={{ borderColor: 'var(--df-border-subtle)' }}
                              />
                              <Button
                                type="button"
                                className="px-2.5 py-1 text-xs"
                                disabled={adjustMut.isPending || waiveReason.trim().length < 3}
                                onClick={() => adjustMut.mutate({ billItemId: item.id, reason: waiveReason.trim() })}
                              >
                                Confirm waiver
                              </Button>
                              <Button
                                type="button"
                                className="px-2.5 py-1 text-xs"
                                variant="secondary"
                                onClick={() => setWaiveItemId(null)}
                              >
                                Cancel
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Totals */}
                  <div className="space-y-1.5 border-t pt-3 text-sm" style={{ borderColor: 'var(--df-border-subtle)' }}>
                    <div className="flex justify-between">
                      <span style={{ color: 'var(--df-text-secondary)' }}>Food subtotal</span>
                      <span>{formatInrFromMinor(detail.subtotalMinor)}</span>
                    </div>
                    {detail.adjustmentMinor !== '0' && (
                      <div className="flex justify-between" style={{ color: 'var(--df-brand-primary)' }}>
                        <span>Adjustments / waivers</span>
                        <span>-{formatInrFromMinor(detail.adjustmentMinor)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span style={{ color: 'var(--df-text-secondary)' }}>
                        Demo CGST ({(detail.cgstBps / 100).toFixed(1)}%)
                      </span>
                      <span>{formatInrFromMinor(detail.cgstMinor)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span style={{ color: 'var(--df-text-secondary)' }}>
                        Demo SGST ({(detail.sgstBps / 100).toFixed(1)}%)
                      </span>
                      <span>{formatInrFromMinor(detail.sgstMinor)}</span>
                    </div>
                    <div className="flex justify-between border-t pt-2 text-base font-bold" style={{ borderColor: 'var(--df-border-subtle)' }}>
                      <span>Total payable</span>
                      <span style={{ color: 'var(--df-brand-primary)' }}>{formatInrFromMinor(detail.totalMinor)}</span>
                    </div>
                    <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                      Demonstration tax ({detail.taxPolicyLabel}) — not a statutory tax invoice.
                    </p>
                  </div>

                  {/* Contextual Actions */}
                  {!canSettle && detail.status !== 'SETTLED' && (
                    <StateBanner tone="info" message="Read-only billing view. Settlement actions require billing:settle permission." />
                  )}

                  {canSettle && detail.canBeginCheckout && (
                    <div className="pt-1">
                      <Button
                        className="min-h-12 w-full"
                        disabled={beginMut.isPending || finalizeMut.isPending || settleMut.isPending}
                        onClick={() => beginMut.mutate()}
                      >
                        {beginMut.isPending ? 'Starting checkout...' : 'Begin checkout'}
                      </Button>
                    </div>
                  )}

                  {detail.status === 'DRAFT' && (detail.sessionStatus === 'CLOSING' || detail.items.length === 0) && detail.blockers.length > 0 && (
                    <div
                      className="space-y-2 rounded-xl border p-3"
                      style={{ borderColor: 'var(--df-warning-border)', backgroundColor: 'var(--df-warning-surface)' }}
                    >
                      <div className="flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--df-warning-text)' }}>
                        <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Cannot finalize yet</span>
                      </div>
                      <ul className="list-disc space-y-1 pl-5 text-xs" style={{ color: 'var(--df-warning-text)' }}>
                        {detail.blockers.map((b) => (
                          <li key={b.code}>{b.message}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {canSettle && detail.canFinalize && (
                    <div className="pt-1">
                      <Button
                        className="min-h-12 w-full"
                        disabled={finalizeMut.isPending || beginMut.isPending || settleMut.isPending}
                        onClick={() => finalizeMut.mutate()}
                      >
                        {finalizeMut.isPending ? 'Finalizing bill...' : 'Finalize bill'}
                      </Button>
                    </div>
                  )}

                  {/* Settlement panel when FINALIZED / PAYMENT_REVERSED / historical UNPAID_EXCEPTION */}
                  {detail.sessionStatus === 'CLOSED' && (detail.canSettleHistorical || detail.canSettle) && !canSettleHistorical && (
                    <div className="border-t pt-3" style={{ borderColor: 'var(--df-border-subtle)' }}>
                      <StateBanner
                        tone="info"
                        message="Historical settlement on closed visits requires Manager or Owner authorization (billing:settle_historical)."
                      />
                    </div>
                  )}
                  {canSettleCurrentBill && (
                    <div className="space-y-3 border-t pt-3" style={{ borderColor: 'var(--df-border-subtle)' }}>
                      <div className="flex items-center gap-2">
                        <CreditCard className="h-4 w-4" style={{ color: 'var(--df-brand-primary)' }} aria-hidden="true" />
                        <h3 className="text-sm font-bold">
                          {detail.sessionStatus === 'CLOSED'
                            ? 'Record historical full settlement'
                            : 'Record verified full settlement'}
                        </h3>
                      </div>

                      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Payment method">
                        {(['CASH', 'UPI_EXTERNAL', 'CARD_EXTERNAL'] as const).map((m) => (
                          <Button
                            key={m}
                            type="button"
                            variant={method === m ? 'primary' : 'secondary'}
                            className="min-h-11 text-xs sm:text-sm"
                            onClick={() => {
                              setMethod(m);
                              setConfirmOpen(false);
                              setPendingIdemKey(null);
                            }}
                          >
                            {methodLabel(m)}
                          </Button>
                        ))}
                      </div>

                      {method === 'CASH' ? (
                        <div className="space-y-2.5">
                          <label className="block text-xs font-semibold">
                            Cash tendered (₹)
                            <input
                              type="text"
                              inputMode="decimal"
                              value={cashTenderInput}
                              onChange={(e) => {
                                setCashTenderInput(e.target.value);
                                setConfirmOpen(false);
                                setPendingIdemKey(null);
                              }}
                              placeholder={(Number(payableMinor) / 100).toFixed(2)}
                              className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                              style={{ borderColor: 'var(--df-border-subtle)' }}
                            />
                          </label>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              variant="secondary"
                              className="min-h-11 text-xs"
                              onClick={() => setCashTenderInput((Number(payableMinor) / 100).toFixed(2))}
                            >
                              Exact ({formatInrFromMinor(detail.totalMinor)})
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              className="min-h-11 text-xs"
                              onClick={() => setCashTenderInput('800')}
                            >
                              ₹800
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              className="min-h-11 text-xs"
                              onClick={() => setCashTenderInput('1000')}
                            >
                              ₹1000
                            </Button>
                          </div>
                          {cashTenderInput.trim().length > 0 && !cashValid && (
                            <StateBanner
                              tone="danger"
                              message="Enter a valid rupee amount (up to 2 decimals) greater than or equal to total payable."
                            />
                          )}
                          {changeMinor !== null && (
                            <div
                              className="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-semibold"
                              style={{ backgroundColor: 'var(--df-surface-muted)' }}
                            >
                              <span>Change to return</span>
                              <span>{formatInrFromMinor(changeMinor)}</span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          <StateBanner
                            tone="info"
                            message="Verify the full payment on the restaurant's external terminal/app before recording. Do not rely on a guest screenshot alone."
                          />
                          <label className="block text-xs font-semibold">
                            External reference (optional)
                            <input
                              type="text"
                              value={externalRef}
                              onChange={(e) => {
                                setExternalRef(e.target.value);
                                setConfirmOpen(false);
                                setPendingIdemKey(null);
                              }}
                              placeholder={method === 'UPI_EXTERNAL' ? 'UPI transaction reference' : 'Card terminal batch / RRN'}
                              className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                              style={{ borderColor: 'var(--df-border-subtle)' }}
                            />
                          </label>
                          <div className="flex flex-wrap gap-2">
                            {(['CONFIRMED', 'UNCERTAIN', 'FAILED'] as const).map((out) => (
                              <Button
                                key={out}
                                type="button"
                                className="px-2.5 py-1 text-xs"
                                variant={externalOutcome === out ? 'primary' : 'secondary'}
                                onClick={() => {
                                  setExternalOutcome(out);
                                  setConfirmOpen(false);
                                  setPendingIdemKey(null);
                                }}
                              >
                                {out === 'CONFIRMED' ? 'Verified' : out === 'UNCERTAIN' ? 'Uncertain' : 'Failed'}
                              </Button>
                            ))}
                          </div>
                          {externalOutcome === 'CONFIRMED' && (
                            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-xs font-medium">
                              <input
                                type="checkbox"
                                checked={externalVerified}
                                onChange={(e) => {
                                  setExternalVerified(e.target.checked);
                                  setConfirmOpen(false);
                                  setPendingIdemKey(null);
                                }}
                              />
                              <span>I have verified full payment receipt on the external terminal/app.</span>
                            </label>
                          )}
                        </div>
                      )}

                      {!confirmOpen ? (
                        <Button
                          className="min-h-12 w-full"
                          disabled={!canOpenConfirm || settleMut.isPending}
                          onClick={() => setConfirmOpen(true)}
                        >
                          {method === 'CASH' ? 'Review cash settlement' : 'Record verified external payment'}
                        </Button>
                      ) : (
                        <div
                          className="space-y-2.5 rounded-xl border p-3"
                          style={{ borderColor: 'var(--df-brand-primary)', backgroundColor: 'var(--df-surface-muted)' }}
                        >
                          <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--df-brand-primary)' }}>
                            Confirm settlement — Table {detail.tableNumber}
                          </p>
                          <p className="text-xs">
                            Method: <strong>{methodLabel(method)}</strong> · Payable:{' '}
                            <strong>{formatInrFromMinor(detail.totalMinor)}</strong>
                            {method === 'CASH' && changeMinor !== null
                              ? ` · Tender: ${formatInrFromMinor(parsedCashTenderMinor!)} · Change: ${formatInrFromMinor(changeMinor)}`
                              : ''}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              variant="secondary"
                              className="min-h-11 flex-1"
                              disabled={settleMut.isPending}
                              onClick={() => setConfirmOpen(false)}
                            >
                              Cancel
                            </Button>
                            <Button
                              className="min-h-11 flex-1"
                              disabled={settleMut.isPending}
                              onClick={handleConfirmSettlement}
                            >
                              <CheckCircle2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                              {settleMut.isPending ? 'Recording...' : 'Confirm & issue receipt'}
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  {/* Reopen Checkout / Finalized */}
                  {((detail.status === 'DRAFT' && detail.sessionStatus === 'CLOSING' && canReopenCheckout) ||
                    (detail.status === 'FINALIZED' && detail.sessionStatus !== 'CLOSED' && canReopenFinalized)) && (
                    <div className="border-t pt-3" style={{ borderColor: 'var(--df-border-subtle)' }}>
                      {!reopenOpen ? (
                        <Button
                          type="button"
                          variant="secondary"
                          className="px-3 py-1.5 text-xs"
                          onClick={() => setReopenOpen(true)}
                        >
                          {detail.status === 'DRAFT' ? 'Reopen dining session' : 'Reopen finalized bill'}
                        </Button>
                      ) : (
                        <div className="space-y-2 rounded-xl border p-3" style={{ borderColor: 'var(--df-border-subtle)' }}>
                          <p className="text-xs font-semibold">Reason to reopen</p>
                          <input
                            type="text"
                            value={reopenReason}
                            onChange={(e) => setReopenReason(e.target.value)}
                            placeholder="e.g. Guest requested additional dishes or line adjustment"
                            className="w-full rounded-lg border bg-white px-3 py-1.5 text-xs"
                            style={{ borderColor: 'var(--df-border-subtle)' }}
                          />
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              className="px-3 py-1.5 text-xs"
                              disabled={reopenMut.isPending || reopenReason.trim().length < 3}
                              onClick={() => reopenMut.mutate({ reason: reopenReason.trim() })}
                            >
                              Confirm reopen
                            </Button>
                            <Button
                              type="button"
                              className="px-3 py-1.5 text-xs"
                              variant="secondary"
                              onClick={() => setReopenOpen(false)}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Uncertain Payment Resolution */}
                  {detail.status === 'PAYMENT_UNCERTAIN' && canSettle && (() => {
                    const uncertainPayment = detail.payments.find((p) => p.status === 'UNCERTAIN');
                    if (!uncertainPayment) return null;
                    return (
                      <div
                        className="space-y-2 rounded-xl border p-3"
                        style={{ borderColor: 'var(--df-warning-border)', backgroundColor: 'var(--df-warning-surface)' }}
                      >
                        <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--df-warning-text)' }}>
                          Payment outcome uncertain — {methodLabel(uncertainPayment.method)}
                        </p>
                        <p className="text-xs" style={{ color: 'var(--df-warning-text)' }}>
                          Verify on the external terminal whether {formatInrFromMinor(uncertainPayment.amountMinor)} succeeded or failed.
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            className="px-3 py-1.5 text-xs"
                            disabled={resolveUncertainMut.isPending}
                            onClick={() =>
                              resolveUncertainMut.mutate({
                                paymentId: uncertainPayment.id,
                                resolution: 'CONFIRMED',
                              })
                            }
                          >
                            Confirm payment succeeded
                          </Button>
                          <Button
                            type="button"
                            className="px-3 py-1.5 text-xs"
                            variant="secondary"
                            disabled={resolveUncertainMut.isPending}
                            onClick={() =>
                              resolveUncertainMut.mutate({
                                paymentId: uncertainPayment.id,
                                resolution: 'FAILED',
                              })
                            }
                          >
                            Mark payment failed
                          </Button>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Post-Settlement Recovery (Reverse / Correct Method) */}
                  {detail.status === 'SETTLED' && (() => {
                    const effPayment = detail.payments.find((p) => p.status === 'EFFECTIVE');
                    if (!effPayment) return null;
                    return (
                      <div className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--df-border-subtle)' }}>
                        <div className="flex flex-wrap gap-2">
                          {canCorrectMethod && (
                            <Button
                              type="button"
                              className="px-3 py-1.5 text-xs"
                              variant="secondary"
                              onClick={() => {
                                setCorrectOpen((v) => !v);
                                setReverseOpen(false);
                              }}
                            >
                              Correct payment method
                            </Button>
                          )}
                          {canReverse && (
                            <Button
                              type="button"
                              className="px-3 py-1.5 text-xs"
                              variant="secondary"
                              onClick={() => {
                                setReverseOpen((v) => !v);
                                setCorrectOpen(false);
                              }}
                            >
                              Reverse settlement
                            </Button>
                          )}
                        </div>
                        {correctOpen && (
                          <div className="space-y-2 rounded-xl border p-3" style={{ borderColor: 'var(--df-border-subtle)' }}>
                            <p className="text-xs font-semibold">Correct recorded method ({methodLabel(effPayment.method)})</p>
                            <div className="flex flex-wrap gap-2">
                              {(['CASH', 'UPI_EXTERNAL', 'CARD_EXTERNAL'] as const)
                                .filter((m) => m !== effPayment.method)
                                .map((m) => (
                                  <Button
                                    key={m}
                                    type="button"
                                    className="px-2.5 py-1 text-xs"
                                    variant={correctMethodTarget === m ? 'primary' : 'secondary'}
                                    onClick={() => setCorrectMethodTarget(m)}
                                  >
                                    {methodLabel(m)}
                                  </Button>
                                ))}
                            </div>
                            <input
                              type="text"
                              value={correctReason}
                              onChange={(e) => setCorrectReason(e.target.value)}
                              placeholder="Reason for payment method correction"
                              className="w-full rounded-lg border bg-white px-3 py-1.5 text-xs"
                              style={{ borderColor: 'var(--df-border-subtle)' }}
                            />
                            <Button
                              type="button"
                              className="px-3 py-1.5 text-xs"
                              disabled={correctMethodMut.isPending || correctReason.trim().length < 3 || correctMethodTarget === effPayment.method}
                              onClick={() =>
                                correctMethodMut.mutate({
                                  paymentId: effPayment.id,
                                  correctedMethod: correctMethodTarget,
                                  reason: correctReason.trim(),
                                })
                              }
                            >
                              Save method correction
                            </Button>
                          </div>
                        )}
                        {reverseOpen && (
                          <div className="space-y-2 rounded-xl border p-3" style={{ borderColor: 'var(--df-danger-border, #FCA5A5)' }}>
                            <p className="text-xs font-semibold">Reverse settlement & void receipt</p>
                            <input
                              type="text"
                              value={reverseReason}
                              onChange={(e) => setReverseReason(e.target.value)}
                              placeholder="Reason for reversing settlement"
                              className="w-full rounded-lg border bg-white px-3 py-1.5 text-xs"
                              style={{ borderColor: 'var(--df-border-subtle)' }}
                            />
                            <Button
                              type="button"
                              className="px-3 py-1.5 text-xs"
                              disabled={reverseMut.isPending || reverseReason.trim().length < 3}
                              onClick={() =>
                                reverseMut.mutate({
                                  paymentId: effPayment.id,
                                  reason: reverseReason.trim(),
                                })
                              }
                            >
                              Confirm settlement reversal
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </Panel>

                {/* Printable Receipt when SETTLED */}
                {detail.receipt && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 print:hidden">
                      <ReceiptIcon className="h-4 w-4" style={{ color: 'var(--df-sage)' }} aria-hidden="true" />
                      <h3 className="text-sm font-bold">Immutable digital receipt</h3>
                    </div>
                    <ReceiptPrintableCard receipt={detail.receipt} />
                  </div>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
