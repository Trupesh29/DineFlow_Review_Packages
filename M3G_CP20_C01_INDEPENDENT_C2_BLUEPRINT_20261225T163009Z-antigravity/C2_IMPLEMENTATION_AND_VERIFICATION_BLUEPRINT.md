# C2 Implementation and Verification Blueprint (R06)

## Phase 1 — Staged C2 Implementation (Isolated Scratch Only)
1. **Limiter helper:** `apps/api/src/modules/auth/guards/in-flight-mutation-limiter.ts`
   - `Map<string, number>` keyed by SHA-256 hash of cookie token (`tokenHash`), strictly bounded to active in-flight requests (entry deleted when count hits `0`).
   - `tryAcquire(key, max)` → returns idempotent `release()` function or `null` (when count ≥ `max`).
   - `GuestAuthGuard`: cap `3` for `MUTATING_METHODS` (`POST`/`PUT`/`PATCH`/`DELETE`), placed **before** `this.prisma.guestCredential.findUnique(...)`.
   - `StaffAuthGuard` (if `C2-a+S`): cap `4` for `MUTATING_METHODS`, placed **before** `this.authService.validateSessionToken(...)`.
   - Bind `release()` to **both** `res.once('finish', release)` and `res.once('close', release)`; also call `release()` if an exception occurs synchronously before handler entry.
   - Return `429` (`TOO_MANY_IN_FLIGHT_REQUESTS`, `Retry-After: 1`, clear message that nothing was written).
2. **Watchdog test fix:** Replace fixed `1800 ms` `setTimeout` in `watchdog-test.mjs:7` with polling for `started` in `events.jsonl` (up to `10 s`); re-run full **21/21** validation before any C2 runtime.
3. **Browser test completion:** Move `candidate/draft-not-run/billing-live.spec.ts` to `tests/e2e/m3g/billing-live.spec.ts`, register it, and add:
   - Legacy request (`GET /billing/bills` without `view`) against `200` (succeeds, complete) and `201` (returns `409 PAGE_RELOAD_REQUIRED`) settled bills.
   - Actual cashier settlement executed during the 60-order burst (`A-5` parity).

## Phase 2 — Staged Proof Gate (STOP Before Expensive Full Gates If Any Fail)
1. **Unit & Integration C2 tests:**
   - Guest 4th–60th concurrent mutation refused `429` with `Retry-After: 1` and **zero** DB queries executed for refused requests.
   - Staff 5th+ concurrent mutation refused `429` (if `C2-a+S`).
   - Reads (`GET`) remain allowed while mutation cap is full.
   - Release verified on 2xx, 4xx, 5xx, thrown exception, and client abort; map size returns to `0`.
   - Idempotent retry with same key after `429` succeeds exactly once.
2. **Unchanged Probe Trilogy (5 rounds each):**
   - `W8` (12 mutations, held 5 s): `0` unrelated failures, all `12` `VISIT_BUSY`, SQL oracle `RIGHT`.
   - `FLOOD` (60 orders, 1 phone, unheld): `0/800` unrelated failures, SQL oracle `RIGHT`.
   - `FLOODHELD` (60 orders, 1 phone, held 5 s): **`0` unrelated failures** across all 160/round requests, flood receives `429` / `VISIT_BUSY` / `201` (no `SERVICE_BUSY` starvation), SQL oracle `RIGHT`.
   - **Red control:** Without C2 limiter, `FLOODHELD` reproduces pool starvation (`31–36/160` unrelated failures).
3. **Real-browser & Scale:**
   - `billing-live.spec.ts` (`@history`, `@burst`, legacy 200/201, payment-during-burst).
   - `B-8`: 9k payload/time/memory + `EXPLAIN ANALYZE` at 10k and 50k settled bills (index only if >50 ms).

## Phase 3 — Full Verification (Only After Phase 2 Passes on Frozen Candidate)
- Detached scratch commit (owner-authorized), 120 historical files exact hashes.
- Full `W0–W9` (original workloads/durations, W1 60s drain, W9 RSS cap, W2 10s target).
- `T1–T8` + independent SQL oracle + `+1 paisa` negative control.
- Full M1 (approved 4-core cap on stage 2 only — never on load/benchmarks), M2 full, R04 suite, M3 gate.
- Polling measurement and final reconciliation.

## Stop Rules (Fail Closed)
- Stop immediately if **any** unrelated request fails in `FLOODHELD` (5 rounds), any financial oracle disagrees, any secret leaks in `api.unexpected_error`, or watchdog observes free RAM `< 0.7 GiB` (zero grace).
