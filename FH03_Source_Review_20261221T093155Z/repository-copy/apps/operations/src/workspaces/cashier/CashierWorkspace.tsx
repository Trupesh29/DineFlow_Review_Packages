import { useState } from 'react';
import { useAuth } from '../../features/auth/context/AuthContext.tsx';
import {
  CashierBillingFeature,
  type CashierViewTab,
} from '../../features/cashier-billing/CashierBillingFeature.tsx';
import { WorkspaceShellFrame } from '../../layouts/WorkspaceShellFrame.tsx';
import { opsApi } from '../../lib/api.ts';
import { useOpsRealtime } from '../../lib/realtime.ts';

export function CashierWorkspace() {
  const { user } = useAuth();
  const { connected } = useOpsRealtime(Boolean(user));
  const [activeTab, setActiveTab] = useState<CashierViewTab>('queue');

  return (
    <WorkspaceShellFrame
      roleLabel="Cashier workspace"
      title="Checkout command center"
      subtitle="Review visits, finalize bills, and record verified payments."
      navItems={[
        {
          label: 'Checkout queue',
          active: activeTab === 'queue',
          milestone: 'M2E',
          onSelect: () => setActiveTab('queue'),
        },
        {
          label: 'Transactions',
          active: activeTab === 'transactions',
          milestone: 'M2E',
          onSelect: () => setActiveTab('transactions'),
        },
      ]}
      probeKey={['ops', 'workspace', 'cashier']}
      probeFn={() => opsApi.getCashierWorkspace()}
      hideSidebar
    >
      <CashierBillingFeature
        activeTab={activeTab}
        onTabChange={setActiveTab}
        connected={connected}
      />
    </WorkspaceShellFrame>
  );
}
