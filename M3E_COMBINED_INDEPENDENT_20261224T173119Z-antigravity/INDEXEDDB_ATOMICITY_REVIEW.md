# IR01 — IndexedDB Atomicity & Web Locks Omission Review

## Assessment: ACCEPTED
The owner authorized Option B (atomic frontend coordination on HTTP LAN, Web Locks where supported). The author implemented **IndexedDB-only** coordination in `apps/operations/src/features/waiter-pos/posStorage.ts`, omitting Web Locks.

## Source Audit
- **Transaction durability:** `db.transaction(STORE, 'readwrite', { durability: 'strict' })` serializes all mutations and submission decisions across all tabs of an origin on both plain HTTP and HTTPS.
- **No network inside transactions:** `exclusively` accepts only synchronous work; no `await` occurs between `store.get` completion and `store.put`.
- **Cross-tab staleness guard:** `TURN` counter is stored in both IndexedDB and `localStorage`; if `seen < turn`, the tab retries with `10ms` backoff up to `CATCH_UP_MS = 2_000` ms, after which `takeOlder = true` recovers from post-crash `localStorage` lag.
- **HTTP LAN entropy:** `newId()` in `posCarts.ts` uses `crypto.getRandomValues(new Uint8Array(16))` (128 random bits, 32 hex chars). Zero `crypto.randomUUID` calls exist in `waiter-pos`.
- **Commit-before-dispatch:** `beginSubmission` resolves only after `tx.oncomplete`.

## Independent Real-Browser Evidence
Executed `tests/e2e/m3e/pos-tabs.spec.ts` against genuine non-secure HTTP LAN adapter `http://192.168.56.1` (`Ethernet 2`), asserting `isSecureContext === false` and `'locks' in navigator === false`:
- `@same` (20 rounds simultaneous 2-tab Confirm): **PASS** (`20` orders, `20` unique keys, `336,000` paise)
- `@slow` (2nd tab confirms while 1st waits, both orders): **PASS**
- `@again` (10 double presses + 10 lost-answer 2-tab repeats): **PASS**
- `@refuse` (quota full + IDB denied + unreadable record): **PASS**
- `@people` (sign-out + another account + 2 visits at once): **PASS**
- `@old` (pre-M3E record honored with its key): **PASS**
