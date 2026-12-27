/**
 * What is known about a guest's last order submission, kept per table visit in its own storage key so
 * that a reload, a closed browser or another tab cannot lose it. No record means nothing is in doubt:
 * the last submission succeeded or was definitively rejected.
 */
import { useMemo, useSyncExternalStore } from 'react';
import type { OrderDecisionStatusDto } from '@dineflow/contracts';

export interface SentLine {
  lineKey: string;
  name: string;
  quantity: number;
}

export type Submission =
  /** PENDING: sent, no answer yet. UNKNOWN: the answer was lost; the order may or may not exist. */
  | {
      state: 'PENDING' | 'UNKNOWN';
      kind: 'INITIAL' | 'ADDITIONAL';
      sessionId: string;
      key: string;
      /** CSRF token of the bootstrap that scopes a first order's key; useless without its HttpOnly cookie. */
      bootstrapCsrf: string | null;
      /** The request's order lines exactly as sent. */
      payload: string;
      lines: SentLine[];
    }
  /** The order exists. Anything still in the cart needs the guest's say before it is sent. */
  | {
      state: 'CONFIRMED';
      orderNumber: string;
      decisionStatus: OrderDecisionStatusDto;
      lines: SentLine[];
      signInFailed: boolean;
    }
  | { state: 'NOT_RECEIVED' }
  /** The outcome can no longer be checked from this browser; staff have to be asked. */
  | { state: 'UNVERIFIABLE'; lines: SentLine[] };

export type Unsettled = Extract<Submission, { state: 'PENDING' | 'UNKNOWN' }>;

export const isUnsettled = (s: Submission | null): s is Unsettled =>
  s?.state === 'PENDING' || s?.state === 'UNKNOWN';

const PREFIX = 'dineflow-guest-submission-v1:';
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

const parse = (raw: string | null) => (raw ? (JSON.parse(raw) as Submission) : null);

export const readSubmission = (scopeKey: string) => parse(localStorage.getItem(PREFIX + scopeKey));

export function writeSubmission(scopeKey: string, submission: Submission | null): void {
  if (submission) localStorage.setItem(PREFIX + scopeKey, JSON.stringify(submission));
  else localStorage.removeItem(PREFIX + scopeKey);
  changed();
}

/** Drop a scope's private contents but remember that an outcome is still unknown. */
export function orphanSubmission(scopeKey: string): void {
  const current = readSubmission(scopeKey);
  if (!current) return;
  const inDoubt = isUnsettled(current) || current.state === 'UNVERIFIABLE';
  writeSubmission(scopeKey, inDoubt ? { state: 'UNVERIFIABLE', lines: [] } : null);
}

export function orphanAllSubmissions(): void {
  Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIX))
    .forEach((k) => orphanSubmission(k.slice(PREFIX.length)));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

export function useSubmission(scopeKey: string): Submission | null {
  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem(PREFIX + scopeKey));
  return useMemo(() => parse(raw), [raw]);
}
