/**
 * One order of events for every tab of this browser. IndexedDB lets only one read-write transaction run at a time across all tabs of
 * an origin, on plain HTTP as well as on HTTPS; Web Locks do not exist on plain HTTP. So every change of a staff order, and every
 * decision to send one, happens inside `exclusively`.
 *
 * Orders are kept in localStorage, which every tab can read at once, but whose changes reach another tab a moment later. The turn
 * number is kept in both places: a tab that does not see the latest turn yet waits for it instead of working with old content.
 * After a crash the wait is in vain, because a browser writes localStorage to disk seconds later than IndexedDB. Then the older content
 * is taken, and what IndexedDB knows about sent orders is applied to it (see posCarts.ts).
 * Nothing here waits for the network, so no transaction is ever held open by a slow server or a closed laptop.
 */
const DATABASE = 'dineflow-pos';
const STORE = 'state';
const TURN = 'dineflow-pos-turn-v1';
/** Long enough for a busy computer; after that nothing is changed and nothing is sent. */
const LIMIT_MS = 5_000;
const CATCH_UP_MS = 2_000;

/** The browser cannot keep orders safely, so none may be changed or sent. */
export class PosStorageError extends Error {
  constructor(cause?: unknown) {
    super('This browser cannot store staff orders safely, so nothing was changed or sent. Reload the page or use another browser.', { cause });
  }
}
/** The change was understood and refused; the message is for staff. */
export class PosRefusal extends Error {}
class Behind extends Error {}

let connection: Promise<IDBDatabase> | null = null;
function connect(): Promise<IDBDatabase> {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => {
      const db = request.result;
      const forget = () => {
        db.close();
        connection = null;
      };
      db.onversionchange = forget;
      db.onclose = forget;
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('blocked'));
  }).catch((err: unknown) => {
    connection = null;
    throw err;
  });
  return connection;
}

const listeners = new Set<() => void>();
export function subscribePosStorage(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

export interface PosState {
  get: <T>(key: string) => T | undefined;
  set: (key: string, value: unknown) => void;
  remove: (key: string) => void;
}

async function attempt<T>(keys: string[], work: (state: PosState) => T, takeOlder: boolean): Promise<T> {
  const db = await connect();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite', { durability: 'strict' });
    const store = tx.objectStore(STORE);
    let failure: unknown;
    let result: T;
    const stop = (err: unknown) => {
      failure ??= err;
      try {
        tx.abort();
      } catch {
        // It has ended already.
      }
    };
    const timer = setTimeout(() => stop(new Error('timeout')), LIMIT_MS);
    const end = (finish: () => void) => {
      clearTimeout(timer);
      finish();
    };
    tx.oncomplete = () => end(() => resolve(result));
    tx.onabort = () => end(() => reject(failure ?? tx.error ?? new Error('aborted')));

    const wanted = [TURN, ...keys];
    const found = new Map<string, unknown>();
    let open = wanted.length;
    for (const key of wanted) {
      const read = store.get(key);
      read.onsuccess = () => {
        found.set(key, read.result);
        if ((open -= 1) > 0) return;
        // From here to the last `put` nothing waits: no other tab can come between.
        try {
          const turn = Number(found.get(TURN) ?? 0);
          const seen = Number(localStorage.getItem(TURN) ?? 0);
          if (seen < turn && !takeOlder) throw new Behind();
          const next = Math.max(turn, seen) + 1;
          result = work({
            get: <V>(key: string) => found.get(key) as V | undefined,
            set: (key, value) => {
              found.set(key, value);
              store.put(value, key);
            },
            remove: (key) => {
              found.delete(key);
              store.delete(key);
            },
          });
          store.put(next, TURN);
          localStorage.setItem(TURN, String(next));
        } catch (err) {
          stop(err);
        }
      };
    }
  });
}

/** Runs `work` while no other tab can run any. It must not wait for anything. What it throws undoes the IndexedDB part. */
export async function exclusively<T>(keys: string[], work: (state: PosState) => T): Promise<T> {
  const start = Date.now();
  for (;;) {
    try {
      const result = await attempt(keys, work, Date.now() - start > CATCH_UP_MS);
      listeners.forEach((l) => l());
      return result;
    } catch (err) {
      if (err instanceof PosRefusal) throw err;
      if (!(err instanceof Behind) || Date.now() - start > LIMIT_MS) throw new PosStorageError(err);
      await new Promise((r) => setTimeout(r, 10));
    }
  }
}
