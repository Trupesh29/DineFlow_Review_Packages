import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import type { RealtimeInvalidationEventDto } from '@dineflow/contracts';

export function useOpsRealtime(enabled: boolean): { connected: boolean } {
  const qc = useQueryClient();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const socket = io('/', {
      path: '/socket.io',
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
    });

    const onConnect = () => {
      setConnected(true);
      // Authoritative REST resync on connect/reconnect
      void qc.invalidateQueries({ queryKey: ['kitchen'] });
      void qc.invalidateQueries({ queryKey: ['service'] });
      void qc.invalidateQueries({ queryKey: ['staff'] });
      void qc.invalidateQueries({ queryKey: ['billing'] });
    };

    const onDisconnect = () => {
      setConnected(false);
    };

    const onInvalidation = (ev: RealtimeInvalidationEventDto) => {
      if (ev.type.startsWith('kitchen.task.')) {
        void qc.invalidateQueries({ queryKey: ['kitchen'] });
        void qc.invalidateQueries({ queryKey: ['service', 'ready-items'] });
        void qc.invalidateQueries({ queryKey: ['staff', 'sessions'] });
        void qc.invalidateQueries({ queryKey: ['billing'] });
      } else if (ev.type.startsWith('order.')) {
        void qc.invalidateQueries({ queryKey: ['staff', 'orders'] });
        void qc.invalidateQueries({ queryKey: ['staff', 'floor'] });
        void qc.invalidateQueries({ queryKey: ['kitchen'] });
        void qc.invalidateQueries({ queryKey: ['billing'] });
      } else if (ev.type.startsWith('service.')) {
        void qc.invalidateQueries({ queryKey: ['service', 'requests'] });
        void qc.invalidateQueries({ queryKey: ['staff', 'floor'] });
        void qc.invalidateQueries({ queryKey: ['billing'] });
      } else if (ev.type.startsWith('bill.')) {
        void qc.invalidateQueries({ queryKey: ['billing'] });
        void qc.invalidateQueries({ queryKey: ['staff', 'floor'] });
      } else if (ev.type.startsWith('session.') || ev.type.startsWith('guest.')) {
        void qc.invalidateQueries({ queryKey: ['staff', 'floor'] });
        void qc.invalidateQueries({ queryKey: ['staff', 'orders'] });
        void qc.invalidateQueries({ queryKey: ['service'] });
        void qc.invalidateQueries({ queryKey: ['billing'] });
      } else if (ev.type.startsWith('table.')) {
        void qc.invalidateQueries({ queryKey: ['staff', 'floor'] });
      }
    };

    const onStationsUpdated = () => {
      void qc.invalidateQueries({ queryKey: ['auth', 'me'] });
      void qc.invalidateQueries({ queryKey: ['kitchen'] });
    };

    const onRevoked = () => {
      setConnected(false);
      void qc.invalidateQueries({ queryKey: ['auth', 'me'] });
      qc.removeQueries({ queryKey: ['kitchen'] });
      qc.removeQueries({ queryKey: ['service'] });
      qc.removeQueries({ queryKey: ['staff'] });
      qc.removeQueries({ queryKey: ['billing'] });
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('df:invalidation', onInvalidation);
    socket.on('staff.stations_updated', onStationsUpdated);
    socket.on('staff.revoked', onRevoked);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('df:invalidation', onInvalidation);
      socket.off('staff.stations_updated', onStationsUpdated);
      socket.off('staff.revoked', onRevoked);
      socket.disconnect();
      setConnected(false);
    };
  }, [enabled, qc]);

  return { connected: enabled && connected };
}
