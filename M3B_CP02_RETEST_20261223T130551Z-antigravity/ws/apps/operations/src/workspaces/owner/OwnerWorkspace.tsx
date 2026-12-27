import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DineFlowApiError } from '@dineflow/api-client';
import { Panel, StateBanner } from '@dineflow/ui';
import { useAuth } from '../../features/auth/context/AuthContext.tsx';
import {
  CashierBillingFeature,
  type CashierViewTab,
} from '../../features/cashier-billing/CashierBillingFeature.tsx';
import { MenuCatalogPanel } from '../../features/owner-config/MenuCatalogPanel.tsx';
import { SettingsAndAuditPanel } from '../../features/owner-config/SettingsAndAuditPanel.tsx';
import { StationsAndStaffPanel } from '../../features/owner-config/StationsAndStaffPanel.tsx';
import { TablesAndAreasPanel } from '../../features/owner-config/TablesAndAreasPanel.tsx';
import { WorkspaceShellFrame } from '../../layouts/WorkspaceShellFrame.tsx';
import { opsApi } from '../../lib/api.ts';
import { useOpsRealtime } from '../../lib/realtime.ts';

type OwnerTab = 'tables' | 'menu' | 'stations' | 'settings' | 'billing';

export function OwnerWorkspace() {
  const { user } = useAuth();
  const canAdminManage = user?.permissions.includes('admin:manage') ?? false;
  const canBillingRead = user?.permissions.includes('billing:read') ?? false;
  const [activeTab, setActiveTab] = useState<OwnerTab>(
    canAdminManage ? 'tables' : canBillingRead ? 'billing' : 'tables',
  );
  const [billingTab, setBillingTab] = useState<CashierViewTab>('queue');
  const { connected } = useOpsRealtime(Boolean(user) && activeTab === 'billing');

  const configQuery = useQuery({
    queryKey: ['admin', 'config'],
    queryFn: () => opsApi.getAdminConfig(),
    enabled: canAdminManage,
    retry: false,
  });

  const menuQuery = useQuery({
    queryKey: ['admin', 'menu'],
    queryFn: () => opsApi.getAdminMenuCatalog(),
    enabled: canAdminManage,
    retry: false,
  });

  return (
    <WorkspaceShellFrame
      // R04-H M01: copy follows the signed-in role's actual capabilities; permissions are unchanged.
      roleLabel={canAdminManage ? 'Owner & Manager workspace' : 'Manager workspace'}
      title="Restaurant overview"
      subtitle={
        canAdminManage
          ? `${user?.restaurantName ?? 'Restaurant'} configuration · Tables, menu catalog, kitchen stations, and billing settings.`
          : `${user?.restaurantName ?? 'Restaurant'} management · Billing oversight, checkout exceptions and settlement authority. Restaurant configuration requires the Owner role.`
      }
      workspaceLabel={canAdminManage ? 'owner' : 'manager'}
      navItems={[
        ...(canAdminManage
          ? [
              { label: 'Tables & QR', active: activeTab === 'tables', milestone: 'M2A', onSelect: () => setActiveTab('tables') },
              { label: 'Menu catalog', active: activeTab === 'menu', milestone: 'M2A', onSelect: () => setActiveTab('menu') },
              { label: 'Stations & Staff', active: activeTab === 'stations', milestone: 'M2A', onSelect: () => setActiveTab('stations') },
              { label: 'Settings & Audit', active: activeTab === 'settings', milestone: 'M2A', onSelect: () => setActiveTab('settings') },
            ]
          : []),
        ...(canBillingRead
          ? [{ label: 'Billing & Checkout', active: activeTab === 'billing', milestone: 'M2E', onSelect: () => setActiveTab('billing') }]
          : []),
        { label: 'Restaurant Pulse', milestone: 'M5' },
        { label: 'Analytics', milestone: 'M6' },
      ]}
      probeKey={['ops', 'workspace', 'owner']}
      probeFn={() => opsApi.getOwnerWorkspace()}
    >
      {activeTab === 'billing' && canBillingRead ? (
        <CashierBillingFeature
          activeTab={billingTab}
          onTabChange={setBillingTab}
          connected={connected}
        />
      ) : !canAdminManage ? (
        <Panel>
          <StateBanner
            tone="info"
            message="Restaurant configuration (M2A) requires the admin:manage permission (Owner role)."
          />
        </Panel>
      ) : configQuery.isLoading || menuQuery.isLoading ? (
        <Panel>
          <StateBanner tone="info" message={`Loading ${user?.restaurantName ?? 'restaurant'} configuration...`} />
        </Panel>
      ) : configQuery.isError || menuQuery.isError ? (
        <Panel>
          <StateBanner
            tone="danger"
            message={
              ((configQuery.error || menuQuery.error) as DineFlowApiError | null)?.message ??
              'Failed to load restaurant configuration.'
            }
          />
        </Panel>
      ) : configQuery.data && menuQuery.data ? (
        <>
          {activeTab === 'tables' && (
            <TablesAndAreasPanel
              areas={configQuery.data.areas}
              tables={configQuery.data.tables}
              guestAddress={configQuery.data.guestAddress}
            />
          )}
          {activeTab === 'menu' && (
            <MenuCatalogPanel
              categories={menuQuery.data.categories}
              items={menuQuery.data.items}
              stations={configQuery.data.stations}
            />
          )}
          {activeTab === 'stations' && (
            <StationsAndStaffPanel stations={configQuery.data.stations} staff={configQuery.data.staff} />
          )}
          {activeTab === 'settings' && (
            <SettingsAndAuditPanel
              restaurant={configQuery.data.restaurant}
              recentAudit={configQuery.data.recentAudit}
            />
          )}
        </>
      ) : null}
    </WorkspaceShellFrame>
  );
}
