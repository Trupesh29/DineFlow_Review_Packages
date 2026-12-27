/**
 * A staff order on its way to the server, kept per table visit until its outcome is known, so that changing table, leaving the panel,
 * reloading, closing the tab or signing out cannot lose it. It is written before the request leaves, by one tab only: the decision
 * "nothing is on its way for this visit, so this order is" is taken inside `exclusively`.
 *
 * IndexedDB decides. The copy in localStorage is what screens show, and what versions before M3E wrote and still understand.
 */
import { useMemo, useSyncExternalStore } from 'react';
import { assertOwner, changesDone, isSettled, markSettled, newId, POS_KEYS, readDraftNow, withoutSent, writeDraftNow, repairsDraft, type PosCartLine, type PosIdentity, type PosVisit } from './posCarts.ts';
import { exclusively, PosRefusal, subscribePosStorage, type PosState } from './posStorage.ts';

export interface PosSubmission {
  /** The server scopes the key to the staff member who sent it. */
  staffId: string;
  key: string;
  /** The request's order lines exactly as sent. */
  payload: string;
  lines: Array<{ lineId?: string; lineKey: string; name: string; quantity: number }>;
  /** For showing it after the visit has left the floor. Records from before M3E have none. */
  visit?: PosVisit;
}
/** Something is recorded, but not what. It may be in the kitchen, so it blocks until staff have looked. */
export const UNREADABLE = 'unreadable';

const PREFIX = 'dineflow-pos-submission-v1:';
const intentKey = (sessionId: string) => `intent:${sessionId}`;

function parse(raw: string | null): PosSubmission | typeof UNREADABLE | null {
  if (raw === null) return null;
  try {
    const s = JSON.parse(raw) as PosSubmission;
    const ok =
      typeof s === 'object' && s !== null && [s.staffId, s.key, s.payload].every((v) => typeof v === 'string' && v !== '') &&
      Array.isArray(JSON.parse(s.payload)) && Array.isArray(s.lines) &&
      s.lines.every((l) => typeof l?.lineKey === 'string' && typeof l.name === 'string' && Number.isInteger(l.quantity) && l.quantity > 0);
    return ok ? s : UNREADABLE;
  } catch {
    return UNREADABLE;
  }
}
const rawOf = (sessionId: string) => localStorage.getItem(PREFIX + sessionId);
const lookUp = (sessionId: string) => parse(rawOf(sessionId));
/** The readable record, for what is only shown or tested. `beginSubmission` decides. */
export function readPosSubmission(sessionId: string): PosSubmission | null {
  const found = lookUp(sessionId);
  return found === UNREADABLE ? null : found;
}

/** Inside `exclusively`: the record in force. One from before M3E, or from a tab still running it, is taken over as it is. */
function inForce(state: PosState, sessionId: string): PosSubmission | typeof UNREADABLE | null {
  const kept = state.get<PosSubmission>(intentKey(sessionId));
  if (kept) return kept;
  const copy = lookUp(sessionId);
  // A crash can bring back the copy of an order that is settled.
  return copy && copy !== UNREADABLE && isSettled(state, sessionId, copy.key) ? null : copy;
}

export const toItems = (lines: PosCartLine[]) =>
  lines.map((c) => ({
    menuItemId: c.menuItemId,
    variantId: c.variantId,
    modifierOptionIds: c.modifierOptionIds,
    quantity: c.quantity,
    expectedPricingVersion: c.pricingVersion,
  }));

/**
 * The one place where sending is decided. `seen` is what staff had on the screen when they pressed: this revision of the order, and
 * this unanswered order or none. If anything else is true by now, in this tab or another, nothing is sent.
 */
export async function beginSubmission(
  who: PosIdentity,
  sessionId: string,
  seen: { revision: number; key: string | null },
): Promise<{ attempt: PosSubmission; repeated: boolean }> {
  await changesDone();
  return exclusively([...POS_KEYS, intentKey(sessionId)], (state) => {
    assertOwner(state, who);
    const draft = readDraftNow(state, who, sessionId);
    const previous = inForce(state, sessionId);
    if (previous === UNREADABLE) throw new PosRefusal('An earlier order for this table cannot be read. Check the order list first.');
    if (previous && previous.key !== seen.key) {
      throw new PosRefusal('This order is already on its way, or another one is not confirmed yet. Nothing was sent again.');
    }
    if (!draft || draft === UNREADABLE || draft.lines.length === 0 || draft.revision !== seen.revision) {
      throw new PosRefusal('The table or its dishes changed first, so nothing was sent. Check the order and confirm again.');
    }
    const payload = JSON.stringify(toItems(draft.lines));
    const lines = draft.lines.map((l) => ({ lineId: l.lineId, lineKey: l.lineKey, name: l.menuItemName, quantity: l.quantity }));
    if (previous) {
      if (previous.staffId !== who.staffId || previous.payload !== payload || draft.review) throw new PosRefusal('Please deal with the earlier order first.');
      // Same key, same content. The dishes on screen are what it now stands for, also when they were entered again: once it is
      // placed they must leave the order, or they could be sent a second time.
      const attempt = { ...previous, lines, visit: draft.visit };
      keep(state, sessionId, attempt);
      return { attempt, repeated: true };
    }
    if (seen.key !== null || draft.review) throw new PosRefusal('The earlier order was settled meanwhile. Check the order and confirm again.');
    const attempt: PosSubmission = {
      staffId: who.staffId,
      key: newId(),
      payload,
      lines,
      visit: draft.visit,
    };
    keep(state, sessionId, attempt);
    return { attempt, repeated: false };
  });
}
function keep(state: PosState, sessionId: string, attempt: PosSubmission) {
  // The copy first: if the browser ends in between, a copy too many blocks and is checked; a copy too few could be sent twice.
  localStorage.setItem(PREFIX + sessionId, JSON.stringify(attempt));
  state.set(intentKey(sessionId), attempt);
}

/**
 * Ends one order, and only that one: an answer that arrives after another order has begun changes nothing. With `placed` its dishes
 * leave the order they came from, in the same step. A sign-out in between removed that order; it is not brought back.
 */
export function endSubmission(who: PosIdentity, sessionId: string, key: string, placed: boolean, askAboutRest = false): Promise<boolean> {
  return exclusively([...POS_KEYS, intentKey(sessionId)], (state) => {
    const attempt = inForce(state, sessionId);
    if (!attempt || attempt === UNREADABLE || attempt.key !== key) return false;
    if (placed) {
      const draft = readDraftNow(state, who, sessionId);
      markSettled(state, sessionId, key, attempt.lines);
      if (draft && draft !== UNREADABLE) {
        const rest = withoutSent(draft, key, attempt.lines);
        writeDraftNow(who, { ...rest, review: rest.lines.length > 0 && (askAboutRest || draft.review) });
      }
    }
    localStorage.removeItem(PREFIX + sessionId);
    state.remove(intentKey(sessionId));
    return true;
  });
}
/** Staff have looked at the order list themselves: for a record of somebody else, or one that cannot be read. */
export function acknowledgeSubmission(sessionId: string, seen: PosSubmission | typeof UNREADABLE): Promise<void> {
  return exclusively([...POS_KEYS, intentKey(sessionId)], (state) => {
    const now = inForce(state, sessionId);
    const same = now === UNREADABLE ? seen === UNREADABLE : now !== null && seen !== UNREADABLE && now.key === seen.key;
    if (!same) throw new PosRefusal('The earlier order changed meanwhile. Look again.');
    localStorage.removeItem(PREFIX + sessionId);
    state.remove(intentKey(sessionId));
  });
}
/** Brings what is shown for a visit in line with what is known, after a crash or after somebody cleared a part of the storage. */
export function repairVisit(who: PosIdentity, sessionId: string): Promise<void> {
  return exclusively([...POS_KEYS, intentKey(sessionId)], (state) => {
    assertOwner(state, who);
    const known = inForce(state, sessionId);
    if (known === null) localStorage.removeItem(PREFIX + sessionId);
    else if (known !== UNREADABLE) keep(state, sessionId, known);
    const draft = readDraftNow(state, who, sessionId);
    if (draft && draft !== UNREADABLE && repairsDraft(who, sessionId, draft)) writeDraftNow(who, draft);
  });
}

export function usePosSubmission(sessionId: string): PosSubmission | typeof UNREADABLE | null {
  const raw = useSyncExternalStore(subscribePosStorage, () => {
    try {
      return rawOf(sessionId);
    } catch {
      return null;
    }
  });
  return useMemo(() => parse(raw), [raw]);
}

/** Orders of this person whose outcome is unknown, for every visit, also those that have left the floor. */
export function useOwnSubmissions(staffId: string): Map<string, PosSubmission> {
  const snapshot = useSyncExternalStore(subscribePosStorage, () => {
    try {
      return JSON.stringify(Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).sort().map((k) => [k.slice(PREFIX.length), localStorage.getItem(k)]));
    } catch {
      return '[]';
    }
  });
  return useMemo(
    () =>
      new Map(
        (JSON.parse(snapshot) as Array<[string, string | null]>).flatMap(([sessionId, raw]) => {
          const found = parse(raw);
          return found && found !== UNREADABLE && found.staffId === staffId ? [[sessionId, found] as const] : [];
        }),
      ),
    [snapshot, staffId],
  );
}
