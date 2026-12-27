import type { QueryClient } from '@tanstack/react-query';
import { useGuestCartStore } from '../features/cart/cartStore.ts';
import { guestApi } from './api.ts';
import { refetchAfterChange } from './refetchAfterChange.ts';

let guestPrivacyEpoch = 0;

// The visit (cart scope, `qrId::sessionId`) this browser holds a guest credential for. Without it a
// "no credential" 401 cannot be told apart from a first visit: an expired cookie is simply not sent.
const CREDENTIAL_VISIT_KEY = 'dineflow-guest-credential-visit-v1';

export function noteGuestCredential(visitScope: string): void {
  window.localStorage.setItem(CREDENTIAL_VISIT_KEY, visitScope);
  useGuestCartStore.getState().markRecorded(visitScope);
}

function readCredentialVisit(): string | null {
  return window.localStorage.getItem(CREDENTIAL_VISIT_KEY);
}

function forgetCredentialVisit(): void {
  window.localStorage.removeItem(CREDENTIAL_VISIT_KEY);
}

// Promotion and recovery replace the credential the server accepts, so a 401 that overlaps one proves nothing.
let rotationsStarted = 0;
let rotationsInFlight = 0;

/** Replace the credential (promotion or recovery), then re-read with the new cookie. */
export async function rotateGuestCredential(
  qc: QueryClient,
  rotate: () => Promise<{ csrfToken?: string }>,
): Promise<void> {
  rotationsStarted += 1;
  rotationsInFlight += 1;
  const startEpoch = getGuestPrivacyEpoch();
  try {
    const res = await rotate();
    if (res.csrfToken && getGuestPrivacyEpoch() === startEpoch) guestApi.setCsrfToken(res.csrfToken);
  } finally {
    rotationsInFlight -= 1;
    // Also after a failure: a genuinely lost credential shows up on this read.
    void refetchAfterChange(qc, ['guest', 'session']);
    void refetchAfterChange(qc, ['guest', 'orders']);
  }
}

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
    forgetCredentialVisit();
  }
}

/** A table turnover ends this browser's earlier visits to that table, signed in or not. */
export function retireEarlierVisits(qrId: string, currentScope: string): void {
  const isEarlier = (scope: string) => scope.startsWith(`${qrId}::`) && scope !== currentScope;
  const { cartsByScope, clearScope } = useGuestCartStore.getState();
  Object.keys(cartsByScope).filter(isEarlier).forEach(clearScope);
  const held = readCredentialVisit();
  if (held && isEarlier(held)) forgetCredentialVisit();
}

function handleUnauthorized(qc: QueryClient, visitScope: string | undefined, heldAtStart: string | null): void {
  // Private reads only run for a signed-in guest, so their 401 is always a lost credential.
  if (visitScope === undefined || heldAtStart === visitScope) {
    clearPrivateGuestState(qc, { clearCart: true });
    queueMicrotask(() => removePrivateGuestQueries(qc));
    return;
  }
  // The session read also answers 401 before any sign-in. This visit's cart is the guest's own unsent
  // choice and stays. A credential held for another visit is gone, and that visit's data goes with it.
  // Carts from before visits were recorded may be a signed-in guest's, so they do not survive either.
  const { unrecordedScopes, clearScope } = useGuestCartStore.getState();
  unrecordedScopes.forEach(clearScope);
  if (heldAtStart === null) return;
  removePrivateGuestQueries(qc);
  clearScope(heldAtStart);
  if (readCredentialVisit() === heldAtStart) forgetCredentialVisit();
}

export async function runEpochGuardedGuestQuery<T>(
  qc: QueryClient,
  fn: () => Promise<T>,
  options: {
    /** Set only for the session read, which also runs before the guest has any credential. */
    visitScope?: string;
    onUnauthorized?: () => T;
    onStale: () => T;
  },
): Promise<T> {
  const startEpoch = getGuestPrivacyEpoch();
  // Judged as of the request: a 401 for a request sent before sign-in says nothing about a later credential.
  const heldAtStart = readCredentialVisit();
  const rotationsAtStart = rotationsStarted;
  const rotatingAtStart = rotationsInFlight > 0;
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
      // The old cookie's answer. Fail the read, keeping what it last returned.
      if (rotatingAtStart || rotationsStarted !== rotationsAtStart) throw err;
      // A stale epoch means private state was already cleared after this request was sent.
      if (getGuestPrivacyEpoch() === startEpoch) {
        handleUnauthorized(qc, options.visitScope, heldAtStart);
      }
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
