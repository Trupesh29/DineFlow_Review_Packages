import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReadyItemDto } from '@dineflow/contracts';
import { Button, Panel, StateBanner, StatusPill } from '@dineflow/ui';
import { opsApi } from '../../lib/api.ts';
import { usePendingIds } from '../../lib/usePendingIds.ts';

export function WaiterServingPanel() {
  const qc = useQueryClient();
  const pending = usePendingIds();
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null);

  const readyQuery = useQuery({
    queryKey: ['service', 'ready-items'],
    queryFn: () => opsApi.getReadyItems(),
  });

  const serveMut = useMutation({
    mutationFn: (item: ReadyItemDto) =>
      opsApi.serveReadyItem(item.id, { expectedVersion: item.version }),
    onMutate: (item) => {
      pending.start(item.id);
    },
    onSuccess: (_res, servedItem) => {
      setFeedback({ tone: 'success', message: 'Dish marked as served.' });
      qc.setQueryData<{ items: ReadyItemDto[] }>(['service', 'ready-items'], (prev) =>
        prev ? { items: prev.items.filter((i) => i.id !== servedItem.id) } : prev,
      );
      void qc.invalidateQueries({ queryKey: ['service', 'ready-items'] });
      void qc.invalidateQueries({ queryKey: ['staff', 'sessions'] });
      void qc.invalidateQueries({ queryKey: ['kitchen'] });
    },
    onError: (err: Error) => {
      setFeedback({ tone: 'danger', message: err.message });
      void qc.invalidateQueries({ queryKey: ['service', 'ready-items'] });
    },
    onSettled: (_data, _err, item) => {
      pending.stop(item.id);
    },
  });

  const items = readyQuery.data?.items ?? [];

  if (readyQuery.isLoading) {
    return (
      <Panel>
        <StateBanner tone="info" message="Loading ready dishes..." />
      </Panel>
    );
  }

  if (readyQuery.isError) {
    return (
      <Panel>
        <StateBanner tone="danger" message={readyQuery.error.message} />
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      {feedback && <StateBanner tone={feedback.tone} message={feedback.message} />}

      {items.length === 0 ? (
        <Panel>
          <StateBanner tone="info" message="No ready dishes awaiting serving right now." />
        </Panel>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Panel key={item.id} className="space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold">
                    Table {item.tableNumber} · {item.areaName}
                  </p>
                  <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                    {item.orderDisplayNumber} · {item.stationName}
                    {item.primaryWaiterName ? ` · Waiter: ${item.primaryWaiterName}` : ''}
                  </p>
                </div>
                <StatusPill tone="success" label="Ready to serve" />
              </div>

              <div>
                <p className="font-semibold">
                  {item.quantity} × {item.dishName}
                  {item.variantName ? ` (${item.variantName})` : ''}
                </p>
                {item.modifiers.length > 0 && (
                  <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                    {item.modifiers.join(', ')}
                  </p>
                )}
                {item.instructions && (
                  <p className="mt-1 text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                    Note: {item.instructions}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
                  Ready at {new Date(item.readyAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
                <Button
                  disabled={pending.isPendingId(item.id)}
                  onClick={() => serveMut.mutate(item)}
                >
                  {pending.isPendingId(item.id) ? 'Serving...' : 'Mark served'}
                </Button>
              </div>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
