import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ServiceRequestDto } from '@dineflow/contracts';
import { Button, Panel, StateBanner, StatusPill, type SemanticTone } from '@dineflow/ui';
import { opsApi } from '../../lib/api.ts';
import { usePendingIds } from '../../lib/usePendingIds.ts';

function requestTone(status: ServiceRequestDto['status']): SemanticTone {
  if (status === 'OPEN') return 'warning';
  if (status === 'ACKNOWLEDGED') return 'info';
  if (status === 'COMPLETED') return 'success';
  return 'neutral';
}

function requestLabel(type: ServiceRequestDto['requestType']): string {
  if (type === 'WATER') return 'Water';
  if (type === 'NAPKINS') return 'Napkins';
  if (type === 'ASSISTANCE') return 'Call Waiter';
  return 'Bill / Checkout';
}

export function WaiterRequestsPanel() {
  const qc = useQueryClient();
  const pending = usePendingIds();
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null);
  const [dismissTargetId, setDismissTargetId] = useState<string | null>(null);
  const [dismissReason, setDismissReason] = useState('');

  const reqQuery = useQuery({
    queryKey: ['service', 'requests'],
    queryFn: () => opsApi.getStaffServiceRequests(),
  });

  const ackMut = useMutation({
    mutationFn: (req: ServiceRequestDto) =>
      opsApi.acknowledgeServiceRequest(req.id, { expectedVersion: req.version }),
    onMutate: (req) => {
      pending.start(req.id);
    },
    onSuccess: () => {
      setFeedback({ tone: 'success', message: 'Service request acknowledged.' });
    },
    onError: (err: Error) => {
      setFeedback({ tone: 'danger', message: err.message });
    },
    onSettled: async (_d, _e, req) => {
      await qc.invalidateQueries({ queryKey: ['service', 'requests'] });
      pending.stop(req.id);
    },
  });

  const completeMut = useMutation({
    mutationFn: (req: ServiceRequestDto) =>
      opsApi.completeServiceRequest(req.id, { expectedVersion: req.version }),
    onMutate: (req) => {
      pending.start(req.id);
    },
    onSuccess: () => {
      setFeedback({ tone: 'success', message: 'Service request completed.' });
    },
    onError: (err: Error) => {
      setFeedback({ tone: 'danger', message: err.message });
    },
    onSettled: async (_d, _e, req) => {
      await qc.invalidateQueries({ queryKey: ['service', 'requests'] });
      pending.stop(req.id);
    },
  });

  const dismissMut = useMutation({
    mutationFn: ({ req, reason }: { req: ServiceRequestDto; reason: string }) =>
      opsApi.dismissServiceRequest(req.id, { expectedVersion: req.version, reason }),
    onMutate: ({ req }) => {
      pending.start(req.id);
    },
    onSuccess: () => {
      setDismissTargetId(null);
      setDismissReason('');
      setFeedback({ tone: 'success', message: 'Service request dismissed.' });
    },
    onError: (err: Error) => {
      setFeedback({ tone: 'danger', message: err.message });
    },
    onSettled: async (_d, _e, vars) => {
      await qc.invalidateQueries({ queryKey: ['service', 'requests'] });
      pending.stop(vars.req.id);
    },
  });

  if (reqQuery.isLoading) {
    return (
      <Panel>
        <StateBanner tone="info" message="Loading guest service requests..." />
      </Panel>
    );
  }

  if (reqQuery.isError) {
    return (
      <Panel>
        <StateBanner tone="danger" message={reqQuery.error.message} />
      </Panel>
    );
  }

  const requests = reqQuery.data?.requests ?? [];

  return (
    <div className="space-y-4">
      {feedback && <StateBanner tone={feedback.tone} message={feedback.message} />}

      {requests.length === 0 ? (
        <Panel>
          <StateBanner tone="info" message="No service requests for active tables." />
        </Panel>
      ) : (
        <div className="space-y-3">
          {requests.map((req) => {
            const isActive = req.status === 'OPEN' || req.status === 'ACKNOWLEDGED';
            const isBusy = pending.isPendingId(req.id);
            return (
              <Panel key={req.id} className="space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">
                      Table {req.tableNumber} · {requestLabel(req.requestType)}
                    </p>
                    <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                      {req.areaName}
                      {req.primaryWaiterName ? ` · Waiter: ${req.primaryWaiterName}` : ''}
                      {' · '}
                      {new Date(req.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  <StatusPill tone={requestTone(req.status)} label={req.status} />
                </div>

                {req.notes && (
                  <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                    Note: {req.notes}
                  </p>
                )}

                {req.dismissReason && (
                  <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                    Dismissed: {req.dismissReason}
                  </p>
                )}

                {isActive && req.requestType === 'BILL' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <p className="text-xs font-medium" style={{ color: 'var(--df-text-secondary)' }}>
                      Bill requested — awaiting cashier.
                    </p>
                    {req.status === 'OPEN' && (
                      <Button
                        variant="secondary"
                        disabled={isBusy}
                        onClick={() => ackMut.mutate(req)}
                      >
                        Acknowledge
                      </Button>
                    )}
                  </div>
                )}

                {isActive && req.requestType !== 'BILL' && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {req.status === 'OPEN' && (
                      <Button
                        variant="secondary"
                        disabled={isBusy}
                        onClick={() => ackMut.mutate(req)}
                      >
                        Acknowledge
                      </Button>
                    )}
                    <Button
                      disabled={isBusy}
                      onClick={() => completeMut.mutate(req)}
                    >
                      Complete
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={isBusy}
                      onClick={() => {
                        setDismissTargetId(req.id === dismissTargetId ? null : req.id);
                        setDismissReason('');
                      }}
                    >
                      Dismiss
                    </Button>
                  </div>
                )}

                {dismissTargetId === req.id && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={dismissReason}
                      onChange={(e) => setDismissReason(e.target.value)}
                      placeholder="Reason for dismissal..."
                      aria-label="Dismissal reason"
                      className="min-w-0 flex-1 rounded-lg border bg-white px-3 py-1.5 text-sm"
                      style={{ borderColor: 'var(--df-border-subtle)' }}
                    />
                    <Button
                      disabled={isBusy || dismissReason.trim().length === 0}
                      onClick={() => dismissMut.mutate({ req, reason: dismissReason.trim() })}
                    >
                      Confirm dismiss
                    </Button>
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
