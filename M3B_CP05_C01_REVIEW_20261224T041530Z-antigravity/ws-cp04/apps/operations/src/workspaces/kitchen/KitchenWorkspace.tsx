import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChefHat, Clock } from 'lucide-react';
import { DineFlowApiError } from '@dineflow/api-client';
import type { KitchenTaskDto } from '@dineflow/contracts';
import { Button, Panel, StateBanner, StatusPill } from '@dineflow/ui';
import { useAuth } from '../../features/auth/context/AuthContext.tsx';
import { WorkspaceShellFrame, type WorkspaceProbeIdleState } from '../../layouts/WorkspaceShellFrame.tsx';
import { opsApi } from '../../lib/api.ts';
import { useOpsRealtime } from '../../lib/realtime.ts';
import { usePendingIds } from '../../lib/usePendingIds.ts';

function formatElapsed(iso: string | null, nowMs: number): string {
  if (!iso) return '0m';
  const sec = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000));
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  return `${min}m`;
}

export function KitchenWorkspace() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const pending = usePendingIds();
  const { connected } = useOpsRealtime(Boolean(user));
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [blockingTaskId, setBlockingTaskId] = useState<string | null>(null);
  const [blockReason, setBlockReason] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);

  const stationsQuery = useQuery({
    queryKey: ['kitchen', 'stations'],
    queryFn: () => opsApi.getKitchenStations(),
    refetchInterval: connected ? false : 15_000,
  });

  const stations = stationsQuery.data?.stations ?? [];
  const activeStation =
    stations.find((s) => s.id === selectedStationId) ?? stations[0] ?? null;

  // R04-H K01: the station probe runs only once a valid assigned station exists. Loading, an empty
  // assignment, a genuine 401/403 denial and other errors are distinct states, never a false "Denied".
  const stationsError = stationsQuery.error instanceof DineFlowApiError ? stationsQuery.error : null;
  const stationIdleState: WorkspaceProbeIdleState | undefined = activeStation
    ? undefined
    : stationsQuery.isPending
      ? { pillTone: 'warning', pillLabel: 'Verifying', bannerTone: 'info', message: 'Loading your assigned kitchen stations...' }
      : stationsQuery.isError
        ? stationsError && (stationsError.status === 401 || stationsError.status === 403)
          ? { pillTone: 'danger', pillLabel: 'Denied', bannerTone: 'danger', message: stationsError.message }
          : {
              pillTone: 'danger',
              pillLabel: 'Error',
              bannerTone: 'danger',
              message: `Could not load kitchen stations: ${stationsQuery.error?.message ?? 'unknown error'}`,
            }
        : {
            pillTone: 'neutral',
            pillLabel: 'No station',
            bannerTone: 'warning',
            message: 'No active kitchen station is assigned to your account. Ask a manager to assign a station.',
          };

  const tasksQuery = useQuery({
    queryKey: ['kitchen', 'tasks', activeStation?.id ?? 'none'],
    enabled: Boolean(activeStation?.id),
    queryFn: () => opsApi.getKitchenStationTasks(activeStation!.id),
    refetchInterval: connected ? false : 15_000,
  });

  const startMut = useMutation({
    mutationFn: (task: KitchenTaskDto) =>
      opsApi.startKitchenTask(task.id, { expectedVersion: task.version }),
    onMutate: (task) => {
      pending.start(task.id);
    },
    onSuccess: () => {
      setActionError(null);
    },
    onError: (err: Error) => {
      setActionError(err.message);
    },
    onSettled: async (_d, _e, task) => {
      await qc.invalidateQueries({ queryKey: ['kitchen'] });
      pending.stop(task.id);
    },
  });

  const readyMut = useMutation({
    mutationFn: (task: KitchenTaskDto) =>
      opsApi.markKitchenTaskReady(task.id, { expectedVersion: task.version }),
    onMutate: (task) => {
      pending.start(task.id);
    },
    onSuccess: () => {
      setActionError(null);
    },
    onError: (err: Error) => {
      setActionError(err.message);
    },
    onSettled: async (_d, _e, task) => {
      await qc.invalidateQueries({ queryKey: ['kitchen'] });
      pending.stop(task.id);
    },
  });

  const blockMut = useMutation({
    mutationFn: ({ task, reason }: { task: KitchenTaskDto; reason: string }) =>
      opsApi.blockKitchenTask(task.id, { reason, expectedVersion: task.version }),
    onMutate: ({ task }) => {
      pending.start(task.id);
    },
    onSuccess: () => {
      setActionError(null);
      setBlockingTaskId(null);
      setBlockReason('');
    },
    onError: (err: Error) => {
      setActionError(err.message);
    },
    onSettled: async (_d, _e, vars) => {
      await qc.invalidateQueries({ queryKey: ['kitchen'] });
      pending.stop(vars.task.id);
    },
  });

  const unblockMut = useMutation({
    mutationFn: (task: KitchenTaskDto) =>
      opsApi.unblockKitchenTask(task.id, { expectedVersion: task.version }),
    onMutate: (task) => {
      pending.start(task.id);
    },
    onSuccess: () => {
      setActionError(null);
    },
    onError: (err: Error) => {
      setActionError(err.message);
    },
    onSettled: async (_d, _e, task) => {
      await qc.invalidateQueries({ queryKey: ['kitchen'] });
      pending.stop(task.id);
    },
  });

  if (stationsQuery.isSuccess && stations.length === 0) {
    return (
      <main
        data-experience="operations"
        className="grid min-h-screen place-items-center p-6"
        style={{ backgroundColor: 'var(--df-canvas-workspace)' }}
      >
        <Panel className="max-w-md space-y-3">
          <div className="flex items-center gap-2">
            <ChefHat className="h-5 w-5" aria-hidden="true" />
            <h1 className="text-lg font-bold">Kitchen station workspace</h1>
          </div>
          <StateBanner tone="warning" message="No active kitchen station is assigned to your account." />
        </Panel>
      </main>
    );
  }

  const tasks = tasksQuery.data?.tasks ?? [];
  const queued = tasks.filter((t) => t.status === 'QUEUED');
  const preparing = tasks.filter((t) => t.status === 'PREPARING');
  const ready = tasks.filter((t) => t.status === 'READY');

  const renderTicket = (task: KitchenTaskDto) => {
    const isBusy = pending.isPendingId(task.id);
    const elapsedIso = task.status === 'QUEUED' ? task.queuedAt : task.status === 'PREPARING' ? task.startedAt : task.readyAt;
    return (
      <Panel key={task.id} className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--df-brand-primary)' }}>
              Table {task.tableNumber} · {task.areaName}
            </p>
            <p className="text-xs" style={{ color: 'var(--df-text-secondary)' }}>
              {task.orderDisplayNumber}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: 'var(--df-text-secondary)' }}>
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {formatElapsed(elapsedIso, nowMs)}
            </span>
            <StatusPill
              tone={task.isBlocked ? 'danger' : task.status === 'READY' ? 'success' : task.status === 'PREPARING' ? 'warning' : 'neutral'}
              label={task.isBlocked ? `${task.status} · BLOCKED` : task.status}
            />
          </div>
        </div>

        <div>
          <p className="text-base font-bold">
            {task.quantity} × {task.dishName}
            {task.variantName ? ` (${task.variantName})` : ''}
          </p>
          {task.modifiers.length > 0 && (
            <p className="mt-0.5 text-xs font-medium" style={{ color: 'var(--df-brand-secondary)' }}>
              {task.modifiers.join(', ')}
            </p>
          )}
          {task.instructions && (
            <p
              className="mt-1.5 rounded-lg px-2.5 py-1.5 text-xs"
              style={{ backgroundColor: 'var(--df-warning-surface)', color: 'var(--df-warning-text)' }}
            >
              Note: {task.instructions}
            </p>
          )}
          {task.isBlocked && (
            <p
              className="mt-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium"
              style={{ backgroundColor: 'var(--df-danger-surface, #FEE2E2)', color: 'var(--df-danger-text, #991B1B)' }}
            >
              Blocked: Preparation issue reported
            </p>
          )}
        </div>

        {task.status === 'QUEUED' && (
          <Button
            className="min-h-12 w-full"
            style={{ minHeight: 'var(--df-control-kitchen)' }}
            disabled={isBusy || task.isBlocked}
            aria-disabled={isBusy || task.isBlocked}
            onClick={() => startMut.mutate(task)}
          >
            Start preparing
          </Button>
        )}
        {task.status === 'PREPARING' && (
          <Button
            className="min-h-12 w-full"
            style={{ minHeight: 'var(--df-control-kitchen)' }}
            disabled={isBusy || task.isBlocked}
            aria-disabled={isBusy || task.isBlocked}
            onClick={() => readyMut.mutate(task)}
          >
            Mark ready
          </Button>
        )}
        {(task.status === 'QUEUED' || task.status === 'PREPARING') && !task.isBlocked && (
          blockingTaskId === task.id ? (
            <div className="space-y-2 rounded-lg border p-2.5" style={{ borderColor: 'var(--df-border-subtle)' }}>
              <input
                type="text"
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                placeholder="Reason (e.g. Ingredient out of stock)"
                className="w-full rounded-md border px-2.5 py-1.5 text-xs"
                style={{ borderColor: 'var(--df-border-default)', backgroundColor: 'var(--df-surface-primary)' }}
              />
              <div className="flex gap-2">
                <Button
                  className="px-3 py-1.5 text-xs"
                  disabled={isBusy || blockReason.trim().length < 2}
                  onClick={() => blockMut.mutate({ task, reason: blockReason.trim() })}
                >
                  Confirm block
                </Button>
                <Button
                  className="px-3 py-1.5 text-xs"
                  variant="secondary"
                  disabled={isBusy}
                  onClick={() => {
                    setBlockingTaskId(null);
                    setBlockReason('');
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <Button
              variant="secondary"
              className="w-full px-3 py-1.5 text-xs"
              disabled={isBusy}
              onClick={() => {
                setBlockingTaskId(task.id);
                setBlockReason('');
              }}
            >
              Report issue
            </Button>
          )
        )}
        {task.isBlocked && (
          <Button
            variant="secondary"
            className="w-full px-3 py-1.5 text-xs"
            disabled={isBusy}
            onClick={() => unblockMut.mutate(task)}
          >
            Unblock task
          </Button>
        )}
      </Panel>
    );
  };

  return (
    <WorkspaceShellFrame
      roleLabel="Kitchen display"
      title={activeStation ? `${activeStation.name} station` : 'Kitchen display'}
      subtitle="Station-scoped ticket queue for active preparation."
      navItems={stations.map((s) => ({
        label: s.name,
        active: s.id === activeStation?.id,
        milestone: `${s.queuedCount + s.preparingCount}`,
        onSelect: () => {
          setSelectedStationId(s.id);
          setActionError(null);
        },
      }))}
      probeKey={['ops', 'workspace', 'kitchen', activeStation?.id ?? 'none']}
      probeFn={() =>
        activeStation
          ? opsApi.getKitchenStationWorkspace(activeStation.id)
          : Promise.reject(new Error('No kitchen station selected'))
      }
      probeEnabled={Boolean(activeStation)}
      probeIdleState={stationIdleState}
      hideSidebar
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Kitchen stations">
            {stations.map((s) => (
              <Button
                key={s.id}
                role="tab"
                aria-selected={s.id === activeStation?.id}
                variant={s.id === activeStation?.id ? 'primary' : 'secondary'}
                className="min-h-12"
                style={{ minHeight: 'var(--df-control-kitchen)' }}
                onClick={() => {
                  setSelectedStationId(s.id);
                  setActionError(null);
                }}
              >
                {s.name} ({s.queuedCount + s.preparingCount})
              </Button>
            ))}
          </div>
          <StatusPill
            tone={connected ? 'success' : 'warning'}
            label={connected ? 'Live connected' : 'Sync fallback'}
          />
        </div>

        {actionError && <StateBanner tone="danger" message={actionError} />}

        {!activeStation ? null : tasksQuery.isLoading ? (
          <StateBanner tone="info" message="Loading station tickets..." />
        ) : tasksQuery.isError ? (
          <StateBanner tone="danger" message={tasksQuery.error.message} />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <section className="space-y-3" aria-label="Queued tickets">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--df-text-secondary)' }}>
                  Queued ({queued.length})
                </h2>
              </div>
              {queued.length === 0 ? (
                <Panel>
                  <p className="text-sm" style={{ color: 'var(--df-text-secondary)' }}>
                    No queued tickets.
                  </p>
                </Panel>
              ) : (
                queued.map(renderTicket)
              )}
            </section>

            <section className="space-y-3" aria-label="Preparing tickets">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--df-text-secondary)' }}>
                  Preparing ({preparing.length})
                </h2>
              </div>
              {preparing.length === 0 ? (
                <Panel>
                  <p className="text-sm" style={{ color: 'var(--df-text-secondary)' }}>
                    Nothing currently preparing.
                  </p>
                </Panel>
              ) : (
                preparing.map(renderTicket)
              )}
            </section>

            <section className="space-y-3" aria-label="Ready for pickup tickets">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--df-text-secondary)' }}>
                  Ready for pickup ({ready.length})
                </h2>
              </div>
              {ready.length === 0 ? (
                <Panel>
                  <p className="text-sm" style={{ color: 'var(--df-text-secondary)' }}>
                    No unserved ready dishes.
                  </p>
                </Panel>
              ) : (
                ready.map(renderTicket)
              )}
            </section>
          </div>
        )}
      </div>
    </WorkspaceShellFrame>
  );
}
