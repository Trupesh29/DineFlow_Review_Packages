import { Link, Navigate } from 'react-router';
import { ShieldAlert } from 'lucide-react';
import { Button, Panel, StateBanner } from '@dineflow/ui';
import { useAuth } from '../context/AuthContext.tsx';

export function ForbiddenPage() {
  const { user, logout } = useAuth();
  if (!user) return <Navigate to="/login" replace />;

  return (
    <main data-experience="operations" className="grid min-h-screen place-items-center p-6" style={{ backgroundColor: 'var(--df-canvas-workspace)' }}>
      <Panel className="w-full max-w-md space-y-4">
        <div className="flex items-center gap-2" style={{ color: 'var(--df-danger-text)' }}>
          <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          <h1 className="text-lg font-bold">Access denied</h1>
        </div>
        <StateBanner tone="danger" message="This workspace is not available to your assigned role." />
        <div className="flex items-center gap-3">
          <Link
            to={user.homeRoute}
            className="inline-flex min-h-[40px] items-center rounded-lg px-4 py-2 text-sm font-semibold text-white"
            style={{ backgroundColor: 'var(--df-brand-primary)' }}
          >
            Return to my workspace
          </Link>
          <Button variant="secondary" onClick={() => void logout()}>
            Sign out
          </Button>
        </div>
      </Panel>
    </main>
  );
}
