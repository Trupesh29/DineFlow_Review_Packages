import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import type { RealtimeInvalidationEventDto } from '@dineflow/contracts';
import { clearPrivateGuestState } from './guestPrivacy.ts';
import { refetchAfterChange } from './refetchAfterChange.ts';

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
      void refetchAfterChange(qc, ['guest', 'session']);
      void refetchAfterChange(qc, ['guest', 'orders', observedSessionId]);
      void refetchAfterChange(qc, ['guest', 'service-requests', observedSessionId]);
      void refetchAfterChange(qc, ['guest', 'bill']);
      void refetchAfterChange(qc, ['guest', 'receipt']);
    };

    const onDisconnect = () => {
      setConnected(false);
    };

    const onInvalidation = (ev: RealtimeInvalidationEventDto) => {
      if (ev.type.startsWith('kitchen.task.') || ev.type.startsWith('order.')) {
        void refetchAfterChange(qc, ['guest', 'orders', observedSessionId]);
        void refetchAfterChange(qc, ['guest', 'session']);
        void refetchAfterChange(qc, ['guest', 'bill']);
      } else if (ev.type.startsWith('service.')) {
        void refetchAfterChange(qc, ['guest', 'service-requests', observedSessionId]);
        void refetchAfterChange(qc, ['guest', 'bill']);
      } else if (ev.type.startsWith('bill.')) {
        void refetchAfterChange(qc, ['guest', 'bill']);
        void refetchAfterChange(qc, ['guest', 'receipt']);
        void refetchAfterChange(qc, ['guest', 'session']);
      } else if (ev.type.startsWith('session.') || ev.type.startsWith('guest.')) {
        void refetchAfterChange(qc, ['guest', 'session']);
        void refetchAfterChange(qc, ['guest', 'table']);
        void refetchAfterChange(qc, ['guest', 'orders', observedSessionId]);
        void refetchAfterChange(qc, ['guest', 'service-requests', observedSessionId]);
        void refetchAfterChange(qc, ['guest', 'bill']);
        void refetchAfterChange(qc, ['guest', 'receipt']);
      }
    };

    const onRevoked = () => {
      setConnected(false);
      clearPrivateGuestState(qc, { clearCart: true });
      void refetchAfterChange(qc, ['guest', 'session']);
      void refetchAfterChange(qc, ['guest', 'table']);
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
