/**
 * Unsent staff orders: one for each staff member and table visit, never for a table number, because the same table gets a new visit
 * with every party. Kept until sent, discarded or signed out; shared by the tabs of this browser. No guest data and no credentials.
 */
import { useMemo, useSyncExternalStore } from 'react';
import { exclusively, PosRefusal, subscribePosStorage, type PosState } from './posStorage.ts';

export interface PosIdentity {
  restaurantId: string;
  staffId: string;
}
export interface PosVisit {
  sessionId: string;
  tableNumber: string;
  areaName: string;
}
export interface PosCartLine {
  /** This entry in this order. The same dish added after the order was sent is another entry. */
  lineId: string;
  /** What makes two entries the same dish. */
  lineKey: string;
  menuItemId: string;
  menuItemName: string;
  variantId: string | null;
  variantName: string | null;
  modifierOptionIds: string[];
  modifierNames: string[];
  quantity: number;
  unitPriceMinor: string;
  pricingVersion: number;
}
export interface PosDraft {
  visit: PosVisit;
  lines: PosCartLine[];
  /** Grows with every change: a confirmation counts only for the order it was given for. */
  revision: number;
  /** An earlier order turned out to exist while these dishes, which it did not include, remain. Staff decide first. */
  review: boolean;
  /** Keys of sent orders already taken out of this one, so that none is taken out twice. */
  settled: string[];
}
export type SentLine = { lineId?: string; quantity: number };

export const MAX_QUANTITY = 20;

/** 128 random bits. `crypto.randomUUID` does not exist on plain HTTP. */
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
const PREFIX = 'dineflow-pos-cart-v1:';
const OWNER = 'owner';
const SETTLED = 'settled';
type Owner = PosIdentity & { epoch: string };
type Settled = { sessionId: string; key: string; lines: SentLine[] };

const prefixOf = (who: PosIdentity) => `${PREFIX}${who.restaurantId}:${who.staffId}:`;
const storageKey = (who: PosIdentity, sessionId: string) => prefixOf(who) + sessionId;
const keysWith = (prefix: string) => Object.keys(localStorage).filter((k) => k.startsWith(prefix));

const text = (v: unknown): v is string => typeof v === 'string';
const textOrNull = (v: unknown) => v === null || text(v);
const texts = (v: unknown) => Array.isArray(v) && v.every(text);
const count = (v: unknown, max = Number.MAX_SAFE_INTEGER) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= max;
function isLine(v: unknown): v is PosCartLine {
  const l = v as PosCartLine;
  return (
    typeof v === 'object' && v !== null && text(l.lineId) && text(l.lineKey) && text(l.menuItemId) && text(l.menuItemName) &&
    textOrNull(l.variantId) && textOrNull(l.variantName) && texts(l.modifierOptionIds) && texts(l.modifierNames) &&
    count(l.quantity, MAX_QUANTITY) && text(l.unitPriceMinor) && /^\d+$/.test(l.unitPriceMinor) && count(l.pricingVersion)
  );
}
/** `null` when there is none, 'unreadable' when there is something that is not an order. */
export function parseDraft(raw: string | null, sessionId: string): PosDraft | 'unreadable' | null {
  if (raw === null) return null;
  try {
    const d = JSON.parse(raw) as PosDraft;
    const ok =
      typeof d === 'object' && d !== null && d.visit?.sessionId === sessionId && text(d.visit.tableNumber) && text(d.visit.areaName) &&
      Array.isArray(d.lines) && d.lines.every(isLine) && new Set(d.lines.map((l) => l.lineId)).size === d.lines.length &&
      Number.isInteger(d.revision) && typeof d.review === 'boolean' && texts(d.settled);
    return ok ? d : 'unreadable';
  } catch {
    return 'unreadable';
  }
}

/** The sign-in this tab works for. A sign-out anywhere ends it, and nothing begun before can be written afterwards. */
let current: Owner | null = null;

let last: Promise<unknown> = Promise.resolve();
/** Steps of this tab happen in the order they were asked for. */
function inTurn<T>(step: () => Promise<T>): Promise<T> {
  const run = last.then(step);
  last = run.catch(() => {});
  return run;
}
/** Everything asked for so far in this tab is done. */
export const changesDone = () => last;

/** Call it whenever a staff member is known. Orders of anybody else are removed from this browser. */
export function claimPosCarts(who: PosIdentity): Promise<void> {
  return inTurn(() => claim(who));
}
async function claim(who: PosIdentity): Promise<void> {
  current = await exclusively([OWNER], (state) => {
    const owner = state.get<Owner>(OWNER);
    if (owner?.staffId === who.staffId && owner.restaurantId === who.restaurantId) return owner;
    // After a sign-out nothing should be left; after a crash something may have come back.
    keysWith(PREFIX).forEach((key) => localStorage.removeItem(key));
    const next = { ...who, epoch: newId() };
    state.set(OWNER, next);
    return next;
  });
}
/** Explicit sign-out: this browser keeps no unsent order. Sent orders without an answer are kept elsewhere and stay. */
export async function releasePosCarts(): Promise<void> {
  current = null;
  const clear = () => keysWith(PREFIX).forEach((key) => localStorage.removeItem(key));
  try {
    await exclusively([OWNER], (state) => {
      clear();
      state.remove(OWNER);
    });
  } catch {
    clear(); // Without the storage nothing could have been sent either.
  }
}

/** The keys every step on an order needs. */
export const POS_KEYS = [OWNER, SETTLED];
/** Inside `exclusively`: refuses when this tab's sign-in is no longer the one in force. */
export function assertOwner(state: { get: <T>(key: string) => T | undefined }, who: PosIdentity): void {
  const owner = state.get<Owner>(OWNER);
  if (!current || !owner || owner.epoch !== current.epoch || owner.staffId !== who.staffId || owner.restaurantId !== who.restaurantId) {
    throw new PosRefusal('You were signed out here, or somebody else signed in. Nothing was changed or sent. Reload the page.');
  }
}
/** Inside `exclusively`: the order without anything that is known to have been sent, whatever a crash brought back. */
export function readDraftNow(state: PosState, who: PosIdentity, sessionId: string): PosDraft | 'unreadable' | null {
  const draft = parseDraft(localStorage.getItem(storageKey(who, sessionId)), sessionId);
  if (!draft || draft === 'unreadable') return draft;
  return settledOf(state, sessionId).reduce((d, s) => withoutSent(d, s.key, s.lines), draft);
}
const settledOf = (state: PosState, sessionId: string) => (state.get<Settled[]>(SETTLED) ?? []).filter((s) => s.sessionId === sessionId);
export const isSettled = (state: PosState, sessionId: string, key: string) => settledOf(state, sessionId).some((s) => s.key === key);
/** Inside `exclusively`: these entries were sent under this key. The last 200 orders of this browser are enough to repair a crash. */
export function markSettled(state: PosState, sessionId: string, key: string, lines: SentLine[]): void {
  state.set(SETTLED, [...(state.get<Settled[]>(SETTLED) ?? []), { sessionId, key, lines }].slice(-200));
}
/** Whether the stored order differs from what it should be. */
export function repairsDraft(who: PosIdentity, sessionId: string, should: PosDraft): boolean {
  const stored = parseDraft(localStorage.getItem(storageKey(who, sessionId)), sessionId);
  return stored !== null && stored !== 'unreadable' && stored.settled.length !== should.settled.length;
}
/** Inside `exclusively`. */
export function writeDraftNow(who: PosIdentity, draft: PosDraft): void {
  localStorage.setItem(storageKey(who, draft.visit.sessionId), JSON.stringify({ ...draft, revision: draft.revision + 1 }));
}

/** Changes one order. */
export function changeDraft(who: PosIdentity, visit: PosVisit, change: (draft: PosDraft) => Partial<PosDraft> | null): Promise<void> {
  return inTurn(() =>
    exclusively(POS_KEYS, (state) => {
      assertOwner(state, who);
      const stored = readDraftNow(state, who, visit.sessionId);
      if (stored === 'unreadable') throw new PosRefusal('The saved order for this table cannot be read. Discard it first.');
      const draft = stored ?? { visit, lines: [], revision: 0, review: false, settled: [] };
      const next = change(draft);
      if (next) writeDraftNow(who, { ...draft, ...next });
    }),
  );
}
/** Also the way out when the saved order cannot be read. */
export function discardDraft(who: PosIdentity, visit: PosVisit): Promise<void> {
  return inTurn(() =>
    exclusively(POS_KEYS, (state) => {
      assertOwner(state, who);
      const stored = readDraftNow(state, who, visit.sessionId);
      if (stored === 'unreadable') localStorage.removeItem(storageKey(who, visit.sessionId));
      else if (stored) writeDraftNow(who, { ...stored, lines: [], review: false });
    }),
  );
}

/**
 * Takes out exactly what a sent order held, entry by entry. A dish added since is another entry, or a larger quantity of the same one,
 * and stays. An entry that was discarded meanwhile is not looked for elsewhere.
 */
export function withoutSent(draft: PosDraft, key: string, sent: SentLine[]): PosDraft {
  if (draft.settled.includes(key)) return draft;
  // A record from before M3E names no entries. Unless it was repeated, its dishes are not in this order, so nothing is taken out.
  const taken = new Map(sent.flatMap((s) => (s.lineId ? [[s.lineId, s.quantity] as const] : [])));
  const lines = draft.lines
    .map((l) => ({ ...l, quantity: l.quantity - (taken.get(l.lineId) ?? 0) }))
    .filter((l) => l.quantity > 0);
  return { ...draft, lines, settled: [...draft.settled, key].slice(-20) };
}

/** Every readable order of this person, and the visits whose order cannot be read. */
export function usePosDrafts(who: PosIdentity): { drafts: Map<string, PosDraft>; unreadable: Set<string> } {
  const prefix = prefixOf(who);
  const snapshot = useSyncExternalStore(subscribePosStorage, () => {
    try {
      return JSON.stringify(keysWith(prefix).sort().map((k) => [k, localStorage.getItem(k)]));
    } catch {
      return '[]';
    }
  });
  return useMemo(() => {
    const drafts = new Map<string, PosDraft>();
    const unreadable = new Set<string>();
    for (const [key, raw] of JSON.parse(snapshot) as Array<[string, string | null]>) {
      const sessionId = key.slice(prefix.length);
      const draft = parseDraft(raw, sessionId);
      if (draft === 'unreadable') unreadable.add(sessionId);
      else if (draft) drafts.set(sessionId, draft);
    }
    return { drafts, unreadable };
  }, [snapshot, prefix]);
}
