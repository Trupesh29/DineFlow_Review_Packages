import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@dineflow/ui';
import { WaiterFloorPanel } from '../../features/waiter-floor/WaiterFloorPanel.tsx';
import { WaiterOrderInboxPanel } from '../../features/waiter-orders/WaiterOrderInboxPanel.tsx';
import { WaiterPosPanel } from '../../features/waiter-pos/WaiterPosPanel.tsx';
import { WaiterRequestsPanel } from '../../features/waiter-requests/WaiterRequestsPanel.tsx';
import { WaiterServingPanel } from '../../features/waiter-serving/WaiterServingPanel.tsx';
import { WorkspaceShellFrame } from '../../layouts/WorkspaceShellFrame.tsx';
import { opsApi } from '../../lib/api.ts';
import { useOpsRealtime } from '../../lib/realtime.ts';

type WaiterTab = 'FLOOR' | 'ORDERS' | 'POS' | 'SERVING' | 'REQUESTS';

export function WaiterWorkspace() {
  const [tab, setTab] = useState<WaiterTab>('FLOOR');
  const [posSessionId, setPosSessionId] = useState<string | null>(null);
  const { connected } = useOpsRealtime(true);

  const pendingQuery = useQuery({
    queryKey: ['staff', 'orders', 'PENDING'],
    queryFn: () => opsApi.getStaffOrders({ status: 'PENDING' }),
    refetchInterval: connected ? false : 15_000,
    retry: false,
  });
  const readyQuery = useQuery({
    queryKey: ['service', 'ready-items'],
    queryFn: () => opsApi.getReadyItems(),
    refetchInterval: connected ? false : 15_000,
    retry: false,
  });
  const reqQuery = useQuery({
    queryKey: ['service', 'requests'],
    queryFn: () => opsApi.getStaffServiceRequests(),
    refetchInterval: connected ? false : 15_000,
    retry: false,
  });

  const pendingCount = pendingQuery.data?.pendingCount ?? 0;
  const readyCount = readyQuery.data?.items.length ?? 0;
  const openReqCount = (reqQuery.data?.requests ?? []).filter(
    (r) => r.status === 'OPEN' || r.status === 'ACKNOWLEDGED',
  ).length;

  return (
    <WorkspaceShellFrame
      roleLabel="Waiter workspace"
      title={
        tab === 'FLOOR'
          ? 'Service workspace'
          : tab === 'ORDERS'
            ? 'Order inbox'
            : tab === 'POS'
              ? 'Staff POS'
              : tab === 'SERVING'
                ? 'Ready to serve'
                : 'Service requests'
      }
      subtitle={
        tab === 'FLOOR'
          ? 'Live restaurant floor and dining-session activation.'
          : tab === 'ORDERS'
            ? 'Verify guest correlation references and confirm or reject incoming QR orders.'
            : tab === 'POS'
              ? 'Direct table-locked order entry using authoritative restaurant pricing.'
              : tab === 'SERVING'
                ? 'Collect ready dishes from kitchen stations and confirm table delivery.'
                : 'Acknowledge, complete, or dismiss guest assistance and bill requests.'
      }
      navItems={[
        { label: 'Live floor', active: tab === 'FLOOR', milestone: 'M2B', onSelect: () => setTab('FLOOR') },
        {
          label: pendingCount > 0 ? `Orders (${pendingCount})` : 'Orders',
          active: tab === 'ORDERS',
          milestone: 'M2C',
          onSelect: () => setTab('ORDERS'),
        },
        { label: 'POS', active: tab === 'POS', milestone: 'M2C', onSelect: () => setTab('POS') },
        {
          label: readyCount > 0 ? `Serving (${readyCount})` : 'Serving',
          active: tab === 'SERVING',
          milestone: 'M2D',
          onSelect: () => setTab('SERVING'),
        },
        {
          label: openReqCount > 0 ? `Requests (${openReqCount})` : 'Requests',
          active: tab === 'REQUESTS',
          milestone: 'M2D',
          onSelect: () => setTab('REQUESTS'),
        },
      ]}
      probeKey={['ops', 'workspace', 'waiter']}
      probeFn={() => opsApi.getWaiterWorkspace()}
    >
      {/* Mobile tab bar (< md) */}
      <div className="mb-4 flex flex-wrap gap-1.5 md:hidden" role="navigation" aria-label="Waiter workspace sections">
        <Button
          variant={tab === 'FLOOR' ? 'primary' : 'secondary'}
          className="flex-1"
          onClick={() => setTab('FLOOR')}
        >
          Floor
        </Button>
        <Button
          variant={tab === 'ORDERS' ? 'primary' : 'secondary'}
          className="flex-1"
          onClick={() => setTab('ORDERS')}
        >
          Orders{pendingCount > 0 ? ` (${pendingCount})` : ''}
        </Button>
        <Button
          variant={tab === 'POS' ? 'primary' : 'secondary'}
          className="flex-1"
          onClick={() => setTab('POS')}
        >
          POS
        </Button>
        <Button
          variant={tab === 'SERVING' ? 'primary' : 'secondary'}
          className="flex-1"
          onClick={() => setTab('SERVING')}
        >
          Serving{readyCount > 0 ? ` (${readyCount})` : ''}
        </Button>
        <Button
          variant={tab === 'REQUESTS' ? 'primary' : 'secondary'}
          className="flex-1"
          onClick={() => setTab('REQUESTS')}
        >
          Requests{openReqCount > 0 ? ` (${openReqCount})` : ''}
        </Button>
      </div>

      {tab === 'FLOOR' && (
        <WaiterFloorPanel
          onOpenPos={(sessionId) => {
            setPosSessionId(sessionId);
            setTab('POS');
          }}
          onOpenOrders={() => setTab('ORDERS')}
        />
      )}
      {tab === 'ORDERS' && <WaiterOrderInboxPanel />}
      {tab === 'POS' && <WaiterPosPanel key={posSessionId ?? 'default'} initialSessionId={posSessionId} />}
      {tab === 'SERVING' && <WaiterServingPanel />}
      {tab === 'REQUESTS' && <WaiterRequestsPanel />}
    </WorkspaceShellFrame>
  );
}
