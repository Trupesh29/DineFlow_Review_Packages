import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { DineFlowApiError } from '@dineflow/api-client';
import type {
  GuestSessionStatusDto,
  ServiceRequestDto,
  ServiceRequestTypeDto,
} from '@dineflow/contracts';
import { Button, Panel, StateBanner, StatusPill, type SemanticTone } from '@dineflow/ui';
import { guestApi } from '../../lib/api.ts';
import { getGuestPrivacyEpoch } from '../../lib/guestPrivacy.ts';
import { refetchAfterChange } from '../../lib/refetchAfterChange.ts';
import { showCreatedServiceRequest } from '../../lib/serviceRequestCache.ts';

function statusTone(status: ServiceRequestDto['status']): SemanticTone {
  if (status === 'OPEN') return 'warning';
  if (status === 'ACKNOWLEDGED') return 'info';
  if (status === 'COMPLETED') return 'success';
  return 'neutral';
}

function friendlyStatus(status: ServiceRequestDto['status']): string {
  if (status === 'OPEN') return 'Requested';
  if (status === 'ACKNOWLEDGED') return 'Acknowledged';
  if (status === 'COMPLETED') return 'Completed';
  return 'Dismissed';
}

function friendlyType(type: ServiceRequestTypeDto): string {
  if (type === 'WATER') return 'Water';
  if (type === 'NAPKINS') return 'Napkins';
  if (type === 'ASSISTANCE') return 'Waiter assistance';
  return 'Bill';
}

const REQUEST_OPTIONS: Array<{ type: ServiceRequestTypeDto; label: string; description: string }> = [
  { type: 'WATER', label: 'Request water', description: 'Fresh drinking water for your table' },
  { type: 'NAPKINS', label: 'Request napkins', description: 'Additional napkins and cutlery' },
  { type: 'ASSISTANCE', label: 'Call waiter', description: 'Ask a team member to visit your table' },
  { type: 'BILL', label: 'Request bill', description: 'Prepare your consolidated table bill' },
];

export function GuestServiceView({
  guestSession,
  observedSessionId,
  requests,
  sessionStatus,
  isLoading,
}: {
  guestSession: GuestSessionStatusDto | null;
  observedSessionId: string | null;
  requests: ServiceRequestDto[];
  sessionStatus: string;
  isLoading: boolean;
}) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const createMut = useMutation({
    mutationFn: (requestType: ServiceRequestTypeDto) =>
      guestApi.createGuestServiceRequest(
        { requestType },
        guestSession?.csrfToken ?? '',
        crypto.randomUUID(),
      ),
    onMutate: () => getGuestPrivacyEpoch(),
    onSuccess: (created, _requestType, sentAtEpoch) => {
      setError(null);
      void showCreatedServiceRequest(qc, created, sentAtEpoch);
      void refetchAfterChange(qc, ['guest', 'session']);
      void refetchAfterChange(qc, ['guest', 'table']);
    },
    onError: (err: Error) => {
      setError(err instanceof DineFlowApiError ? err.message : 'Unable to send request. Please try again.');
      void refetchAfterChange(qc, ['guest', 'service-requests', observedSessionId]);
    },
  });

  if (guestSession?.status !== 'APPROVED') {
    return (
      <Panel>
        <StateBanner
          tone="info"
          message="Table service requests (water, napkins, waiter assistance, and bill) become available once your table access is verified by a waiter."
        />
      </Panel>
    );
  }

  const isClosing = sessionStatus === 'CLOSING' || guestSession.sessionStatus === 'CLOSING';
  const activeTypes = new Set(
    requests.filter((r) => r.status === 'OPEN' || r.status === 'ACKNOWLEDGED').map((r) => r.requestType),
  );

  return (
    <div className="space-y-4">
      {isClosing && (
        <StateBanner
          tone="info"
          message="Your bill is being prepared. Additional food ordering is paused while our team prepares your bill."
        />
      )}

      {error && <StateBanner tone="danger" message={error} />}

      <Panel className="space-y-3">
        <div>
          <h2 className="text-base font-bold">Table assistance</h2>
          <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
            Send a direct request to your waiter.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {REQUEST_OPTIONS.map((opt) => {
            const alreadyActive = activeTypes.has(opt.type);
            const disabled = createMut.isPending || alreadyActive || isClosing;
            return (
              <div
                key={opt.type}
                className="flex items-center justify-between gap-3 rounded-xl border p-3"
                style={{ borderColor: 'var(--df-border-subtle)', backgroundColor: 'var(--df-surface-card)' }}
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold">{opt.label}</p>
                  <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                    {opt.description}
                  </p>
                </div>
                <Button
                  variant={opt.type === 'BILL' ? 'primary' : 'secondary'}
                  disabled={disabled}
                  onClick={() => createMut.mutate(opt.type)}
                >
                  {alreadyActive ? 'Active' : opt.type === 'BILL' ? 'Request bill' : 'Request'}
                </Button>
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel className="space-y-3">
        <h3 className="text-sm font-bold">Your requests</h3>
        {isLoading ? (
          <StateBanner tone="info" message="Loading requests..." />
        ) : requests.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--df-text-secondary)' }}>
            No service requests yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {requests.map((req) => (
              <div
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3"
                style={{ borderColor: 'var(--df-border-subtle)' }}
              >
                <div>
                  <p className="text-sm font-bold">{friendlyType(req.requestType)}</p>
                  <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                    {new Date(req.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    {req.dismissReason ? ` · ${req.dismissReason}` : ''}
                  </p>
                </div>
                <StatusPill tone={statusTone(req.status)} label={friendlyStatus(req.status)} />
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
