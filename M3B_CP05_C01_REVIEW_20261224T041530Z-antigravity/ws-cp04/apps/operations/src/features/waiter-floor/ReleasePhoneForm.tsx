import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { DineFlowApiError } from '@dineflow/api-client';
import type { DiningSessionDetailDto, OrderDto } from '@dineflow/contracts';
import { Button, StateBanner } from '@dineflow/ui';
import { opsApi } from '../../lib/api.ts';

type Phone = DiningSessionDetailDto['guestCredentials'][number];

/** The phone the table belongs to: it was approved and staff have not released it. Expiry alone does not end that. */
const holderOf = (visit: DiningSessionDetailDto): Phone | null => {
  const held = visit.guestCredentials.filter((c) => c.approvedAt && !c.revokedAt && (c.status === 'APPROVED' || c.status === 'EXPIRED'));
  return held.find((c) => c.status === 'APPROVED') ?? held[0] ?? null;
};
const expired = (phone: Phone) => phone.status === 'EXPIRED' || new Date(phone.expiresAt).getTime() <= Date.now();

/**
 * Staff end the ordering phone's access to one visit. Only the phone shown here is ever released: if it changed in
 * the meantime nothing is sent on, and staff look again.
 */
export function ReleasePhoneForm({
  sessionId,
  tableNumber,
  checkout,
  pendingOrders,
  onOpenOrders,
  onClose,
  onDone,
}: {
  sessionId: string;
  tableNumber: string;
  /** The visit is in checkout, where no phone can sign in again. */
  checkout: boolean;
  pendingOrders: OrderDto[];
  onOpenOrders?: () => void;
  onClose: () => void;
  /** Nothing is left to do here; the message says why. */
  onDone: (tone: 'success' | 'danger', message: string) => void;
}) {
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const reasonRef = useRef<HTMLInputElement>(null);

  // Read once when the form opens and again only after a refusal, never by itself: what is shown is what is released.
  const visitQuery = useQuery({
    queryKey: ['release-phone', sessionId],
    queryFn: () => opsApi.getStaffSessionDetail(sessionId),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const phone = visitQuery.data ? holderOf(visitQuery.data) : null;

  // The button that opened this is gone: keep the keyboard here, first on the form, then on the reason.
  const phoneId = phone?.id;
  useEffect(() => (phoneId ? reasonRef.current : formRef.current)?.focus(), [phoneId]);

  const released = checkout
    ? `Phone released from Table ${tableNumber}. No phone can sign in again for this visit.`
    : `Phone released from Table ${tableNumber}. Another phone can now press Start Ordering.`;

  const releaseMutation = useMutation({
    mutationFn: (target: Phone) =>
      opsApi.revokeGuestCredential(sessionId, { credentialId: target.id, reason: reason.trim(), expectedVersion: target.version }),
    onMutate: () => setNotice(null),
    onSuccess: () => onDone('success', released),
    onError: async (err: Error, target) => {
      const answered = err instanceof DineFlowApiError && err.status < 500;
      // Refused, or the answer was lost: only the server knows what is true now.
      const { data, isError } = await visitQuery.refetch();
      if (isError || !data) {
        setNotice('We could not confirm whether the phone was released. Check the connection and try again.');
        return;
      }
      const same = data.guestCredentials.find((c) => c.id === target.id);
      if (same?.revokedAt) {
        onDone('success', `This phone no longer has access to Table ${tableNumber}.`);
      } else if (holderOf(data)?.id !== target.id) {
        onDone('danger', `The phone at Table ${tableNumber} has changed. Nothing was released. Open the form again to see it.`);
      } else if (answered) {
        setNotice(same!.version === target.version ? err.message : 'This phone has changed since you opened this. Check it and confirm again.');
      } else {
        setNotice('The phone was not released. Please try again.');
      }
    },
  });
  const busy = releaseMutation.isPending || visitQuery.isFetching;

  return (
    <form
      ref={formRef}
      tabIndex={-1}
      aria-labelledby="release-phone-title"
      className="space-y-2.5 rounded-lg border p-3 text-xs outline-none"
      style={{ borderColor: 'var(--df-border-control)' }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !releaseMutation.isPending) {
          e.stopPropagation();
          onClose();
        }
      }}
      onSubmit={(e) => {
        e.preventDefault();
        if (phone && !busy && reason.trim().length >= 2) releaseMutation.mutate(phone);
      }}
    >
      <p id="release-phone-title" className="text-sm font-bold">
        Release phone from Table {tableNumber}
      </p>
      {visitQuery.isPending ? (
        <StateBanner tone="info" message="Checking which phone is ordering..." />
      ) : visitQuery.isError && !visitQuery.data ? (
        <StateBanner tone="danger" message={visitQuery.error.message} />
      ) : !phone ? (
        <StateBanner tone="info" message="No phone is ordering for this table." />
      ) : (
        <>
          <p>
            {expired(phone) ? 'This phone’s access has expired, and it still blocks the table.' : 'This phone loses access at once.'} Orders,
            kitchen work, requests and the bill stay as they are.
          </p>
          {checkout && (
            <StateBanner tone="warning" message="This visit is in checkout. No phone can sign in again, so guests will need staff to see their bill." />
          )}
          {pendingOrders.length > 0 && (
            <div className="space-y-1.5">
              <p className="font-semibold">Still waiting for your decision:</p>
              <ul className="list-disc space-y-0.5 pl-4">
                {pendingOrders.map((o) => (
                  <li key={o.id} className="break-words">
                    {o.displayNumber} · {o.items.map((it) => `${it.quantity} × ${it.nameSnapshot}`).join(', ')}
                  </li>
                ))}
              </ul>
              <p>Releasing the phone does not accept or reject them. Decide each one in Orders.</p>
              {onOpenOrders && (
                <Button type="button" variant="secondary" className="w-full" onClick={onOpenOrders}>
                  Open Orders
                </Button>
              )}
            </div>
          )}
          <label className="block font-semibold" htmlFor="release-phone-reason">
            Reason (staff only)
          </label>
          <input
            ref={reasonRef}
            id="release-phone-reason"
            type="text"
            required
            minLength={2}
            maxLength={200}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g., Guest changed phone"
            className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
            style={{ borderColor: 'var(--df-border-control)' }}
          />
        </>
      )}
      {notice && <StateBanner tone="danger" message={notice} />}
      <div className="flex flex-wrap gap-2">
        {phone && (
          <Button type="submit" className="flex-1" disabled={busy || reason.trim().length < 2}>
            {releaseMutation.isPending ? 'Releasing...' : 'Confirm release'}
          </Button>
        )}
        <Button type="button" variant="secondary" className="flex-1" disabled={releaseMutation.isPending} onClick={onClose}>
          {phone ? 'Keep phone' : 'Close'}
        </Button>
      </div>
    </form>
  );
}
