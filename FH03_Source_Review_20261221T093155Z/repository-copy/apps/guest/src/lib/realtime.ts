import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import type { RealtimeInvalidationEventDto } from '@dineflow/contracts';
import { clearPrivateGuestState } from './guestPrivacy.ts';

export function useGuestRealtime({
  enabled,
  reconnectKey,
  observedSessionId,
}: {
  enabled: boolean;
  reconnectKey: string;
  observedSessionId: string | null;
}): { connected: boolean } {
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
      void qc.invalidateQueries({ queryKey: ['guest', 'session'] });
      void qc.invalidateQueries({ queryKey: ['guest', 'orders', observedSessionId] });
      void qc.invalidateQueries({ queryKey: ['guest', 'service-requests', observedSessionId] });
      void qc.invalidateQueries({ queryKey: ['guest', 'bill'] });
      void qc.invalidateQueries({ queryKey: ['guest', 'receipt'] });
    };

    const onDisconnect = () => {
      setConnected(false);
    };

    const onInvalidation = (ev: RealtimeInvalidationEventDto) => {
      if (ev.type.startsWith('kitchen.task.') || ev.type.startsWith('order.')) {
        void qc.invalidateQueries({ queryKey: ['guest', 'orders', observedSessionId] });
        void qc.invalidateQueries({ queryKey: ['guest', 'session'] });
        void qc.invalidateQueries({ queryKey: ['guest', 'bill'] });
      } else if (ev.type.startsWith('service.')) {
        void qc.invalidateQueries({ queryKey: ['guest', 'service-requests', observedSessionId] });
        void qc.invalidateQueries({ queryKey: ['guest', 'bill'] });
      } else if (ev.type.startsWith('bill.')) {
        void qc.invalidateQueries({ queryKey: ['guest', 'bill'] });
        void qc.invalidateQueries({ queryKey: ['guest', 'receipt'] });
        void qc.invalidateQueries({ queryKey: ['guest', 'session'] });
      } else if (ev.type.startsWith('session.') || ev.type.startsWith('guest.')) {
        void qc.invalidateQueries({ queryKey: ['guest', 'session'] });
        void qc.invalidateQueries({ queryKey: ['guest', 'table'] });
        void qc.invalidateQueries({ queryKey: ['guest', 'orders', observedSessionId] });
        void qc.invalidateQueries({ queryKey: ['guest', 'service-requests', observedSessionId] });
        void qc.invalidateQueries({ queryKey: ['guest', 'bill'] });
        void qc.invalidateQueries({ queryKey: ['guest', 'receipt'] });
      }
    };

    const onRevoked = () => {
      setConnected(false);
      clearPrivateGuestState(qc, { clearCart: true });
      void qc.invalidateQueries({ queryKey: ['guest', 'session'] });
      void qc.invalidateQueries({ queryKey: ['guest', 'table'] });
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('df:invalidation', onInvalidation);
    socket.on('guest.revoked', onRevoked);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('df:invalidation', onInvalidation);
      socket.off('guest.revoked', onRevoked);
      socket.disconnect();
      setConnected(false);
    };
  }, [enabled, reconnectKey, observedSessionId, qc]);

  return { connected: enabled && connected };
}
