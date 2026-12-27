import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Panel, StateBanner, StatusPill } from '@dineflow/ui';
import { guestApi } from '../lib/api.ts';

export function GuestShellLayout({ heading, routeNote }: { heading: string; routeNote: string }) {
  const readyQuery = useQuery({
    queryKey: ['health', 'ready'],
    queryFn: () => guestApi.getHealthReady(),
    retry: false,
  });

  return (
    <main
      data-experience="hospitality"
      className="min-h-screen p-6"
      style={{
        backgroundColor: 'var(--df-canvas-hospitality)',
        color: 'var(--df-text-primary)',
        fontFamily: 'var(--df-font-ui)',
      }}
    >
      <div className="mx-auto max-w-xl space-y-4">
        <Panel>
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--df-brand-primary)' }}>
              DineFlow · Guest Build (M1B Foundation)
            </p>
            <StatusPill
              tone={readyQuery.isSuccess ? 'success' : readyQuery.isError ? 'danger' : 'warning'}
              label={readyQuery.isSuccess ? 'API Ready' : readyQuery.isError ? 'API Unavailable' : 'Checking'}
            />
          </div>
          <h1 className="mt-2 text-2xl font-bold" style={{ fontFamily: 'var(--df-font-editorial)' }}>
            {heading}
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--df-text-secondary)' }}>
            {routeNote}
          </p>

          <div className="mt-4">
            {readyQuery.isLoading && <StateBanner tone="info" message="Verifying backend readiness..." />}
            {readyQuery.isError && <StateBanner tone="danger" message="Backend readiness check failed." />}
            {readyQuery.isSuccess && (
              <StateBanner tone="success" message={`Connected to API (DB: ${readyQuery.data.database})`} />
            )}
          </div>

          <nav aria-label="Foundation navigation" className="mt-4 flex flex-wrap gap-3 text-sm font-semibold">
            <Link to="/" style={{ color: 'var(--df-brand-primary)' }}>
              Public root (/)
            </Link>
            <Link to="/guest/table/demo-table-05" style={{ color: 'var(--df-brand-primary)' }}>
              Sample QR route (/guest/table/demo-table-05)
            </Link>
          </nav>
        </Panel>
      </div>
    </main>
  );
}
