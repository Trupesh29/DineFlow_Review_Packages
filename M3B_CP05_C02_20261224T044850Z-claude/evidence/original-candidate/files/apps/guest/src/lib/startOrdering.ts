/**
 * Start Ordering: the guest asks for this browser to become the visit's one ordering device. The server
 * decides; everything here only keeps one browser's tabs and lost answers from getting in its own way.
 */
import type { QueryClient } from '@tanstack/react-query';
import { DineFlowApiError } from '@dineflow/api-client';
import { checkEarlierOrder, type Visit } from '../features/cart/orderSubmission.ts';
import { isUnsettled, readSubmission } from '../features/cart/submission.ts';
import { guestApi } from './api.ts';
import { noteGuestCredential, rotateGuestCredential } from './guestPrivacy.ts';
import { refetchAfterChange } from './refetchAfterChange.ts';

/** How long one tab waits for another to finish before telling the guest to try again. */
const TAB_WAIT_MS = 15_000;

/**
 * A claim whose answer has not been seen. Repeating it under the same bootstrap returns the same
 * credential, so it must outlive a reload. The token is useless without that bootstrap's HttpOnly cookie.
 */
const PENDING_KEY = 'dineflow-guest-claim-v1';
interface PendingClaim {
  scopeKey: string;
  bootstrapCsrf: string;
}

function readPending(scopeKey: string): PendingClaim | null {
  const raw = localStorage.getItem(PENDING_KEY);
  const pending = raw ? (JSON.parse(raw) as PendingClaim) : null;
  return pending?.scopeKey === scopeKey ? pending : null;
}
export const hasPendingClaim = (scopeKey: string) => readPending(scopeKey) !== null;

const code = (err: unknown) => (err instanceof DineFlowApiError ? err.code : null);
/** The bootstrap was replaced (by another tab) or has run out; a new one may still work. */
const BOOTSTRAP_GONE = new Set<string | null>(['BOOTSTRAP_REQUIRED', 'BOOTSTRAP_EXPIRED', 'CSRF_INVALID']);
const busy = () => new Error('Ordering is already being started in another tab. Please wait a moment and try again.');

const starting = new Set<string>();

/** One claim per visit at a time, across tabs where the browser can coordinate them. The server does not rely on it. */
async function exclusively(scopeKey: string, work: () => Promise<void>): Promise<void> {
  if (starting.has(scopeKey)) throw busy();
  starting.add(scopeKey);
  try {
    if (!navigator.locks) return await work();
    const waiting = new AbortController();
    const timer = setTimeout(() => waiting.abort(), TAB_WAIT_MS);
    let entered = false;
    try {
      return await navigator.locks.request(`dineflow-claim:${scopeKey}`, { signal: waiting.signal }, () => {
        entered = true;
        clearTimeout(timer);
        return work();
      });
    } catch (err) {
      throw entered ? err : busy();
    } finally {
      clearTimeout(timer);
    }
  } finally {
    starting.delete(scopeKey);
  }
}

/** Another tab may have signed this browser in since the page last looked. An unverified credential from before is not access. */
async function alreadySignedIn(visit: Visit): Promise<boolean> {
  try {
    const session = await guestApi.getGuestSession();
    return session.status === 'APPROVED' && session.observedSessionId === visit.observedSessionId;
  } catch (err) {
    if (err instanceof DineFlowApiError && err.status === 401) return false;
    throw err;
  }
}

async function claim(qc: QueryClient, visit: Visit, bootstrapCsrf: string): Promise<void> {
  const { qrId, observedSessionId, scopeKey } = visit;
  // On record before it is sent: if the answer is lost, only this bootstrap can ask again.
  localStorage.setItem(PENDING_KEY, JSON.stringify({ scopeKey, bootstrapCsrf } satisfies PendingClaim));
  try {
    await rotateGuestCredential(qc, () => guestApi.claimGuest({ qrId, observedSessionId }, bootstrapCsrf));
  } catch (err) {
    // A refusal settles it; "too many requests" and a missing answer do not.
    if (err instanceof DineFlowApiError && err.status < 500 && err.status !== 408 && err.status !== 429) {
      localStorage.removeItem(PENDING_KEY);
    }
    throw err;
  }
  localStorage.removeItem(PENDING_KEY);
  noteGuestCredential(scopeKey);
}

export async function startOrdering(qc: QueryClient, visit: Visit): Promise<void> {
  const { qrId, observedSessionId, scopeKey } = visit;
  let done = false;
  try {
    await exclusively(scopeKey, async () => {
      // A new bootstrap would replace the one an unanswered first order has to be checked with.
      const earlier = readSubmission(scopeKey);
      if (isUnsettled(earlier) && earlier.kind === 'INITIAL') {
        await checkEarlierOrder(qc, visit, null);
        // It exists, and carries its own access: the guest reads about it before anything else happens.
        if (readSubmission(scopeKey)?.state === 'CONFIRMED') return;
      }
      if (await alreadySignedIn(visit)) {
        localStorage.removeItem(PENDING_KEY);
        noteGuestCredential(scopeKey);
        return;
      }
      const pending = readPending(scopeKey);
      if (pending) {
        try {
          return await claim(qc, visit, pending.bootstrapCsrf);
        } catch (err) {
          if (!BOOTSTRAP_GONE.has(code(err))) throw err;
        }
      }
      const fresh = async () => claim(qc, visit, (await guestApi.bootstrapGuest({ qrId, observedSessionId })).csrfToken);
      try {
        await fresh();
      } catch (err) {
        // Without tab coordination another tab may have replaced the bootstrap in between. Once more, then stop.
        if (!BOOTSTRAP_GONE.has(code(err))) throw err;
        await fresh();
      }
    });
    done = true;
  } finally {
    await Promise.all([refetchAfterChange(qc, ['guest', 'session']), refetchAfterChange(qc, ['guest', 'table', qrId])]);
    // Another tab may have renewed the access while it was being read. The cookie is right by now.
    if (done && !qc.getQueryData(['guest', 'session', observedSessionId])) await refetchAfterChange(qc, ['guest', 'session']);
  }
}
