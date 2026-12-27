import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { useAuth } from '../features/auth/context/AuthContext.tsx';
import { ProtectedRoute } from '../features/auth/guards/ProtectedRoute.tsx';
import { ForbiddenPage } from '../features/auth/pages/ForbiddenPage.tsx';
import { LoginPage } from '../features/auth/pages/LoginPage.tsx';
import { CashierWorkspace } from '../workspaces/cashier/CashierWorkspace.tsx';
import { KitchenWorkspace } from '../workspaces/kitchen/KitchenWorkspace.tsx';
import { OwnerWorkspace } from '../workspaces/owner/OwnerWorkspace.tsx';
import { WaiterWorkspace } from '../workspaces/waiter/WaiterWorkspace.tsx';
import { OperationsProviders } from './providers.tsx';

function RootRedirect() {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return (
      <main data-experience="operations" className="grid min-h-screen place-items-center p-6" style={{ backgroundColor: 'var(--df-canvas-workspace)' }}>
        <p className="text-sm" style={{ color: 'var(--df-text-secondary)' }}>Checking staff session...</p>
      </main>
    );
  }
  return <Navigate to={user ? user.homeRoute : '/login'} replace />;
}

export default function App() {
  return (
    <OperationsProviders>
      <BrowserRouter basename="/ops">
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forbidden" element={<ForbiddenPage />} />
          <Route
            path="/waiter"
            element={
              <ProtectedRoute allowedRoles={['WAITER', 'MANAGER', 'OWNER']}>
                <WaiterWorkspace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/kitchen"
            element={
              <ProtectedRoute allowedRoles={['KITCHEN', 'MANAGER', 'OWNER']}>
                <KitchenWorkspace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/cashier"
            element={
              <ProtectedRoute allowedRoles={['CASHIER', 'MANAGER', 'OWNER']}>
                <CashierWorkspace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/owner"
            element={
              <ProtectedRoute allowedRoles={['OWNER', 'MANAGER']}>
                <OwnerWorkspace />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </OperationsProviders>
  );
}
