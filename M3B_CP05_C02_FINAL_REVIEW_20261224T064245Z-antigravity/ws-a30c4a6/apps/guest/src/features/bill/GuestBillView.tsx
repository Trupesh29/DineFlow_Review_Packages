import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DineFlowApiError } from '@dineflow/api-client';
import type { GuestSessionStatusDto, PaymentMethodDto } from '@dineflow/contracts';
import { Button, Panel, StateBanner, StatusPill, type SemanticTone } from '@dineflow/ui';
import { guestApi } from '../../lib/api.ts';
import { getGuestPrivacyEpoch, runEpochGuardedGuestQuery } from '../../lib/guestPrivacy.ts';
import { refetchAfterChange } from '../../lib/refetchAfterChange.ts';
import { showCreatedServiceRequest } from '../../lib/serviceRequestCache.ts';

function formatInrFromMinor(minorStr: string): string {
  const minor = BigInt(minorStr || '0');
  const sign = minor < 0n ? '-' : '';
  const abs = minor < 0n ? -minor : minor;
  return `${sign}₹${(abs / 100n).toString()}.${(abs % 100n).toString().padStart(2, '0')}`;
}

function billStatusTone(status: string): SemanticTone {
  if (status === 'SETTLED') return 'success';
  if (status === 'FINALIZED') return 'info';
  if (status === 'DRAFT') return 'warning';
  return 'danger';
}

function paymentMethodLabel(method: PaymentMethodDto | null): string {
  if (method === 'CASH') return 'Paid by cash';
  if (method === 'UPI_EXTERNAL') return 'Paid by external UPI';
  if (method === 'CARD_EXTERNAL') return 'Paid by external card';
  return 'Payment recorded';
}

export function GuestBillView({
  guestSession,
  observedSessionId,
}: {
  guestSession: GuestSessionStatusDto | null;
  observedSessionId: string | null;
}) {
  const qc = useQueryClient();
  const [reqError, setReqError] = useState<string | null>(null);
  const isApproved = guestSession?.status === 'APPROVED';

  const billQuery = useQuery({
    queryKey: ['guest', 'bill', observedSessionId],
    enabled: isApproved,
    retry: false,
    queryFn: () =>
      runEpochGuardedGuestQuery(qc, () => guestApi.getGuestBill(), {
        onStale: () => {
          throw new DineFlowApiError(401, 'SESSION_EXPIRED', 'Guest credential revoked during request.');
        },
      }),
  });

  const bill = billQuery.data ?? null;

  const receiptQuery = useQuery({
    queryKey: ['guest', 'receipt', observedSessionId],
    enabled: isApproved && Boolean(bill?.receiptAvailable),
    retry: false,
    queryFn: () =>
      runEpochGuardedGuestQuery(qc, () => guestApi.getGuestReceipt(), {
        onStale: () => {
          throw new DineFlowApiError(401, 'SESSION_EXPIRED', 'Guest credential revoked during request.');
        },
      }),
  });

  const requestBillMut = useMutation({
    mutationFn: () =>
      guestApi.createGuestServiceRequest(
        { requestType: 'BILL' },
        guestSession?.csrfToken ?? '',
        crypto.randomUUID(),
      ),
    onMutate: () => getGuestPrivacyEpoch(),
    onSuccess: (created, _variables, sentAtEpoch) => {
      setReqError(null);
      void refetchAfterChange(qc, ['guest', 'bill']);
      void refetchAfterChange(qc, ['guest', 'session']);
      void refetchAfterChange(qc, ['guest', 'table']);
      void showCreatedServiceRequest(qc, created, sentAtEpoch);
    },
    onError: (err: Error) => {
      setReqError(err instanceof DineFlowApiError ? err.message : 'Unable to request bill right now.');
    },
  });

  if (!isApproved) {
    return (
      <Panel>
        <StateBanner
          tone="info"
          message="Your consolidated table bill and receipt become available once your table access is verified by a waiter."
        />
      </Panel>
    );
  }

  if (billQuery.isLoading) {
    return (
      <Panel>
        <StateBanner tone="info" message="Loading your table bill..." />
      </Panel>
    );
  }

  if (billQuery.isError || !bill) {
    return (
      <Panel>
        <StateBanner tone="danger" message={billQuery.error?.message ?? 'Unable to load table bill.'} />
      </Panel>
    );
  }

  const receipt = receiptQuery.data?.receipt ?? null;

  return (
    <div className="space-y-4">
      {reqError && (
        <div className="print:hidden">
          <StateBanner tone="danger" message={reqError} />
        </div>
      )}

      {bill.status === 'SETTLED' && receipt ? (
        <Panel className="space-y-4 print:border-0 print:shadow-none">
          <div className="flex flex-col items-center text-center">
            <div
              className="flex h-11 w-11 items-center justify-center rounded-full print:hidden"
              style={{ backgroundColor: 'var(--df-success-surface)', color: 'var(--df-sage)' }}
            >
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <p className="mt-2 text-sm font-bold" style={{ color: 'var(--df-sage)' }}>
              Payment recorded
            </p>
            <p className="mt-1 text-3xl font-bold">{formatInrFromMinor(receipt.snapshot.totalPaidMinor)}</p>
            <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
              {paymentMethodLabel(receipt.snapshot.paymentMethod)}
            </p>
          </div>

          <div
            className="space-y-2 rounded-xl border p-3.5 text-sm"
            style={{ borderColor: 'var(--df-border-subtle)', backgroundColor: '#FFFFFF' }}
          >
            <div className="text-center border-b pb-2" style={{ borderColor: 'var(--df-border-subtle)' }}>
              <p className="font-bold">{receipt.snapshot.restaurantName}</p>
              <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                Table {receipt.snapshot.tableNumber} · Receipt {receipt.receiptNumber}
              </p>
            </div>

            <div className="space-y-1">
              {receipt.snapshot.items.map((item) => (
                <div key={item.billItemId} className="flex items-start justify-between gap-2 text-xs">
                  <span className="min-w-0 flex-1 break-words">
                    {item.quantity} × {item.descriptionSnapshot}
                  </span>
                  <span className="shrink-0 font-medium">{formatInrFromMinor(item.lineAmountMinor)}</span>
                </div>
              ))}
            </div>

            <div className="space-y-1 border-t pt-2 text-xs" style={{ borderColor: 'var(--df-border-subtle)' }}>
              <div className="flex justify-between">
                <span style={{ color: 'var(--df-text-secondary)' }}>Food subtotal</span>
                <span>{formatInrFromMinor(receipt.snapshot.subtotalMinor)}</span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: 'var(--df-text-secondary)' }}>
                  Demo tax ({((receipt.snapshot.cgstBps + receipt.snapshot.sgstBps) / 100).toFixed(1)}%)
                </span>
                <span>
                  {formatInrFromMinor(
                    (BigInt(receipt.snapshot.cgstMinor) + BigInt(receipt.snapshot.sgstMinor)).toString(),
                  )}
                </span>
              </div>
              <div className="flex justify-between font-bold">
                <span>Paid</span>
                <span>{formatInrFromMinor(receipt.snapshot.totalPaidMinor)}</span>
              </div>
              {receipt.snapshot.cashTenderMinor && (
                <>
                  <div className="flex justify-between" style={{ color: 'var(--df-text-secondary)' }}>
                    <span>Cash tender</span>
                    <span>{formatInrFromMinor(receipt.snapshot.cashTenderMinor)}</span>
                  </div>
                  <div className="flex justify-between" style={{ color: 'var(--df-text-secondary)' }}>
                    <span>Change</span>
                    <span>{formatInrFromMinor(receipt.snapshot.changeMinor ?? '0')}</span>
                  </div>
                </>
              )}
            </div>

            <div className="pt-2 text-center print:hidden">
              <Button variant="secondary" className="min-h-11 w-full" onClick={() => window.print()}>
                Print / save receipt
              </Button>
            </div>
          </div>

          <p className="text-center text-xs" style={{ color: 'var(--df-text-secondary)' }}>
            {receipt.snapshot.nonFiscalNotice}
          </p>
        </Panel>
      ) : (
        <Panel className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--df-border-subtle)' }}>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold">Your bill</h2>
              </div>
              <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                Table {bill.tableNumber} · {bill.areaName}
                {bill.revisionNumber ? ` · Revision #${bill.revisionNumber}` : ''}
              </p>
            </div>
            <StatusPill tone={billStatusTone(bill.status)} label={bill.status} />
          </div>

          {bill.items.length === 0 ? (
            <StateBanner tone="info" message="No accepted items on your bill yet. Pending orders appear after waiter confirmation." />
          ) : (
            <div className="space-y-2 text-sm">
              {bill.items.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className={`font-medium break-words ${item.voidedAt ? 'line-through opacity-60' : ''}`}>
                      {item.descriptionSnapshot} × {item.quantity}
                    </p>
                    {item.voidedAt && (
                      <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                        Adjusted ({item.voidReason ?? 'Waived'})
                      </p>
                    )}
                  </div>
                  <span className={`shrink-0 font-semibold ${item.voidedAt ? 'line-through opacity-60' : ''}`}>
                    {formatInrFromMinor(item.lineAmountMinor)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1 border-t pt-3 text-sm" style={{ borderColor: 'var(--df-border-subtle)' }}>
            <div className="flex justify-between">
              <span style={{ color: 'var(--df-text-secondary)' }}>Subtotal</span>
              <span>{formatInrFromMinor(bill.subtotalMinor)}</span>
            </div>
            {bill.adjustmentMinor !== '0' && (
              <div className="flex justify-between" style={{ color: 'var(--df-brand-primary)' }}>
                <span>Adjustments / waivers</span>
                <span>-{formatInrFromMinor(bill.adjustmentMinor)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span style={{ color: 'var(--df-text-secondary)' }}>
                CGST ({(bill.cgstBps / 100).toFixed(1)}%)
              </span>
              <span>{formatInrFromMinor(bill.cgstMinor)}</span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: 'var(--df-text-secondary)' }}>
                SGST ({(bill.sgstBps / 100).toFixed(1)}%)
              </span>
              <span>{formatInrFromMinor(bill.sgstMinor)}</span>
            </div>
            <div className="flex justify-between border-t pt-2 text-lg font-bold" style={{ borderColor: 'var(--df-border-subtle)' }}>
              <span>{bill.status === 'FINALIZED' ? 'Total payable' : 'Estimated total'}</span>
              <span style={{ color: 'var(--df-brand-primary)' }}>{formatInrFromMinor(bill.totalMinor)}</span>
            </div>
          </div>

          {bill.status === 'PAYMENT_UNCERTAIN' ? (
            <StateBanner
              tone="warning"
              message="Your external payment is being verified by our cashier. Please wait for confirmation."
            />
          ) : bill.status === 'PAYMENT_REVERSED' ? (
            <StateBanner
              tone="warning"
              message="The previous payment record was reversed. Our team will assist you with updated billing."
            />
          ) : bill.status === 'FINALIZED' ? (
            <StateBanner
              tone="info"
              message="Bill finalized. Our team will assist with payment at your table or counter."
            />
          ) : bill.sessionStatus === 'CLOSING' ? (
            <StateBanner
              tone="info"
              message="Bill preparation is underway. Existing dishes continue serving while our team reviews your bill."
            />
          ) : (
            <Button
              className="min-h-12 w-full"
              disabled={requestBillMut.isPending}
              onClick={() => requestBillMut.mutate()}
            >
              {requestBillMut.isPending ? 'Requesting bill...' : 'Request bill'}
            </Button>
          )}

          <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
            {bill.nonFiscalNotice}
          </p>
        </Panel>
      )}
    </div>
  );
}
