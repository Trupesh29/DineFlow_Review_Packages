/**
 * A Staff POS order whose answer was not seen, kept per table visit so that changing table, leaving the
 * panel or reloading cannot lose it. No record means nothing is in doubt.
 */
import { useMemo, useSyncExternalStore } from 'react';

export interface PosSubmission {
  /** The server scopes the key to the staff member who sent it. */
  staffId: string;
  key: string;
  /** The request's order lines exactly as sent. */
  payload: string;
  lines: Array<{ lineKey: string; name: string; quantity: number }>;
}

const PREFIX = 'dineflow-pos-submission-v1:';
const listeners = new Set<() => void>();

export function readPosSubmission(sessionId: string): PosSubmission | null {
  const raw = localStorage.getItem(PREFIX + sessionId);
  return raw ? (JSON.parse(raw) as PosSubmission) : null;
}

export function writePosSubmission(sessionId: string, submission: PosSubmission | null): void {
  if (submission) localStorage.setItem(PREFIX + sessionId, JSON.stringify(submission));
  else localStorage.removeItem(PREFIX + sessionId);
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

export function usePosSubmission(sessionId: string): PosSubmission | null {
  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem(PREFIX + sessionId));
  return useMemo(() => (raw ? (JSON.parse(raw) as PosSubmission) : null), [raw]);
}
