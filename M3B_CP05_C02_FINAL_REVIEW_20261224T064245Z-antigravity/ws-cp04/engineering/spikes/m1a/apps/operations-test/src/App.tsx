import { useEffect, useRef, useState } from 'react';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import type { TestRecordCreatedEvent, TestRecordDto } from '@dineflow/contracts-test';

export function OperationsTestView() {
  const qc = useQueryClient();
  const [socketState, setSocketState] = useState<'connected' | 'disconnected'>('disconnected');
  const [lastEvent, setLastEvent] = useState<string>('Waiting for live event');
  const socketRef = useRef<Socket | null>(null);

  const recordsQuery = useQuery<TestRecordDto[]>({
    queryKey: ['test-records'],
    queryFn: async () => {
      const res = await fetch('/api/v1/test-records');
      if (!res.ok) throw new Error('Failed to load records');
      return res.json();
    },
  });

  useEffect(() => {
    const socket = io('/', { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      setSocketState('connected');
      qc.invalidateQueries({ queryKey: ['test-records'] });
    });
    socket.on('disconnect', () => {
      setSocketState('disconnected');
    });
    socket.on('test_record.created', (evt: TestRecordCreatedEvent) => {
      setLastEvent(`Live update received (${evt.recordId})`);
      qc.invalidateQueries({ queryKey: ['test-records'] });
    });

    return () => {
      socket.disconnect();
    };
  }, [qc]);

  return (
    <main
      data-experience="operations"
      className="min-h-screen p-6"
      style={{ backgroundColor: 'var(--df-canvas-workspace)', color: 'var(--df-text-primary)', fontFamily: 'var(--df-font-ui)' }}
    >
      <div className="mx-auto max-w-2xl rounded-xl border p-6" style={{ backgroundColor: 'var(--df-surface)', borderColor: 'var(--df-border-subtle)' }}>
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--df-brand-primary)' }}>M1A / Operations Test</p>
            <h1 className="mt-1 text-2xl font-bold">Database-backed records</h1>
          </div>
          <div className="flex items-center gap-2">
            <span
              data-testid="socket-status"
              className="rounded-full px-3 py-1 text-xs font-semibold"
              style={{
                backgroundColor: socketState === 'connected' ? 'var(--df-success-surface)' : 'var(--df-warning-surface)',
                color: socketState === 'connected' ? 'var(--df-success-text)' : 'var(--df-warning-text)',
              }}
            >
              {socketState}
            </span>
            <button
              type="button"
              onClick={() => socketRef.current?.disconnect()}
              className="rounded-lg border px-2 py-1 text-xs"
              style={{ borderColor: 'var(--df-border-control)' }}
            >
              Simulate disconnect
            </button>
            <button
              type="button"
              onClick={() => socketRef.current?.connect()}
              className="rounded-lg border px-2 py-1 text-xs"
              style={{ borderColor: 'var(--df-border-control)' }}
            >
              Reconnect
            </button>
          </div>
        </div>
        <p data-testid="live-event" className="mt-2 text-sm" style={{ color: 'var(--df-text-secondary)' }}>{lastEvent}</p>
        <ul className="mt-4 space-y-2" aria-label="Operations records list">
          {(recordsQuery.data ?? []).map((r) => (
            <li key={r.id} className="rounded-lg border px-3 py-2 text-sm font-medium" style={{ borderColor: 'var(--df-border-subtle)' }}>
              {r.label}
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

const queryClient = new QueryClient();

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <OperationsTestView />
    </QueryClientProvider>
  );
}
