import type { ReactNode } from 'react';
import { Navigate } from 'react-router';
import type { StaffRoleKey } from '@dineflow/contracts';
import { useAuth } from '../context/AuthContext.tsx';

export function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles?: StaffRoleKey[];
  children: ReactNode;
}) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <main data-experience="operations" className="grid min-h-screen place-items-center p-6" style={{ backgroundColor: 'var(--df-canvas-workspace)' }}>
        <p className="text-sm" style={{ color: 'var(--df-text-secondary)' }}>Verifying staff session...</p>
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.some((r) => user.roles.includes(r))) {
    return <Navigate to="/forbidden" replace />;
  }

  return <>{children}</>;
}
