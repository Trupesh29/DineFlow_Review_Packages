import type { QueryClient } from '@tanstack/react-query';
import { useGuestCartStore } from '../features/cart/cartStore.ts';
import { guestApi } from './api.ts';

let guestPrivacyEpoch = 0;

const PRIVATE_QUERY_KEYS = [
  ['guest', 'orders'],
  ['guest', 'service-requests'],
  ['guest', 'bill'],
  ['guest', 'receipt'],
] as const;

export function getGuestPrivacyEpoch(): number {
  return guestPrivacyEpoch;
}

export function bumpGuestPrivacyEpoch(): number {
  guestPrivacyEpoch += 1;
  return guestPrivacyEpoch;
}

export function removePrivateGuestQueries(qc: QueryClient): void {
  for (const queryKey of PRIVATE_QUERY_KEYS) {
    void qc.cancelQueries({ queryKey });
    qc.removeQueries({ queryKey });
  }
}

export function clearPrivateGuestState(
  qc: QueryClient,
  options: { clearCart?: boolean } = { clearCart: true },
): void {
  bumpGuestPrivacyEpoch();
  guestApi.setCsrfToken('');
  removePrivateGuestQueries(qc);
  qc.setQueriesData({ queryKey: ['guest', 'session'] }, null);

  if (options.clearCart !== false) {
    useGuestCartStore.getState().clearAll();
  }
}

export async function runEpochGuardedGuestQuery<T>(
  qc: QueryClient,
  fn: () => Promise<T>,
  options: {
    clearCartOnUnauthorized?: boolean;
    onUnauthorized?: () => T;
    onStale: () => T;
  },
): Promise<T> {
  const startEpoch = getGuestPrivacyEpoch();
  try {
    const result = await fn();
    if (getGuestPrivacyEpoch() !== startEpoch) {
      queueMicrotask(() => removePrivateGuestQueries(qc));
      return options.onStale();
    }
    return result;
  } catch (err) {
    const status =
      typeof err === 'object' && err !== null && 'status' in err
        ? (err as { status?: number }).status
        : undefined;
    if (status === 401) {
      clearPrivateGuestState(qc, { clearCart: options.clearCartOnUnauthorized !== false });
      queueMicrotask(() => removePrivateGuestQueries(qc));
      if (options.onUnauthorized) {
        return options.onUnauthorized();
      }
    }
    if (getGuestPrivacyEpoch() !== startEpoch) {
      queueMicrotask(() => removePrivateGuestQueries(qc));
    }
    throw err;
  }
}
