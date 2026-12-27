import { useState } from 'react';
import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { create } from 'zustand';
import { createTestRecordSchema, type TestRecordDto } from '@dineflow/contracts-test';

const useDraftStore = create<{ draft: string; setDraft: (v: string) => void }>((set) => ({
  draft: 'DineFlow test',
  setDraft: (draft) => set({ draft }),
}));

export function GuestTestView() {
  const qc = useQueryClient();
  const { draft, setDraft } = useDraftStore();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recordsQuery = useQuery<TestRecordDto[]>({
    queryKey: ['test-records'],
    queryFn: async () => {
      const res = await fetch('/api/v1/test-records');
      if (!res.ok) throw new Error('Failed to load records');
      return res.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async (label: string) => {
      const res = await fetch('/api/v1/test-records', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ label }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error?.message ?? 'Create failed');
      }
      return res.json() as Promise<TestRecordDto>;
    },
    onSuccess: () => {
      setErrorMsg(null);
      qc.invalidateQueries({ queryKey: ['test-records'] });
    },
    onError: (err: Error) => {
      setErrorMsg(err.message);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createTestRecordSchema.safeParse({ label: draft });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? 'Invalid input');
      return;
    }
    createMutation.mutate(parsed.data.label);
  };

  return (
    <main
      data-experience="hospitality"
      className="min-h-screen p-6"
      style={{ backgroundColor: 'var(--df-canvas-hospitality)', color: 'var(--df-text-primary)', fontFamily: 'var(--df-font-ui)' }}
    >
      <div className="mx-auto max-w-lg rounded-xl border p-6" style={{ backgroundColor: 'var(--df-surface)', borderColor: 'var(--df-border-subtle)' }}>
        <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--df-brand-primary)' }}>M1A / Compatibility Demonstration</p>
        <h1 className="mt-1 text-2xl font-bold">Guest Test — Create a test record</h1>
        <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
          <input
            aria-label="Test record label"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="flex-1 rounded-lg border px-3 py-2 text-sm"
            style={{ borderColor: 'var(--df-border-control)' }}
          />
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="rounded-lg px-4 py-2 text-sm font-semibold text-white"
            style={{ backgroundColor: 'var(--df-brand-primary)' }}
          >
            {createMutation.isPending ? 'Saving...' : 'Create record'}
          </button>
        </form>
        {errorMsg && <p role="alert" className="mt-2 text-sm" style={{ color: 'var(--df-danger-text)' }}>{errorMsg}</p>}
        <ul className="mt-6 space-y-2" aria-label="Guest records list">
          {(recordsQuery.data ?? []).map((r) => (
            <li key={r.id} className="rounded-lg border px-3 py-2 text-sm" style={{ borderColor: 'var(--df-border-subtle)' }}>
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
      <GuestTestView />
    </QueryClientProvider>
  );
}
