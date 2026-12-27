# Author Test and Failure Audit — M3G CP20-C01

**Evidence Tier Rule:** New static/log recalculation in this review = `FRESH_INDEPENDENT`. Prior runtime runs = `AUTHOR_VERIFIED` (not re-executed here).

## Part-by-Part Review

| Part | Author Claim | Independent Static Audit | Gaps / Notes |
|---|---|---|---|
| **A (`coalescedRefresh.ts`, `realtime.ts`)** | 15/15 helper tests, 192 ops tests, 3 baseline red, 7 planted faults caught | **Sound design.** `PATIENCE_MS = 10_000` with exponential backoff prevents a hung fetch from blocking newer invalidations; `dirty = !instead && query.state.fetchStatus === 'fetching'` fixes the first-load lost event; `onScreen()` prevents background/signed-out refetches. | 2 planted faults caused hanging tests (expected hang vs harness timeout — acceptable as caught, confirmed restored in `NEGATIVE_CONTROL_LEDGER.csv`). `W2` 10 s target and real-browser `@burst` remain `NOT_RUN`. |
| **B (`billing.service.ts`, `billing.controller.ts`, `CashierBillingFeature.tsx`, contracts, api-client)** | 34/34 server tests, 32 baseline red, 7/7 page tests, 4 server / 3 page faults caught | **Sound design.** Composite keyset cursor `updatedAt|id` DESC (base64url, strict regex validation in `billCursor.read`) prevents duplicate/skip on equal timestamps; DB `_sum`/`_count` aggregate is independent of pagination; `refuseOversizedList` protects legacy clients above 200 settled/open bills with `409 PAGE_RELOAD_REQUIRED`; invalid `status` now returns `400` instead of `500`. | Real-browser old-client `409`, 9k/10k/50k query plan & payload size (`B-8`), and `T1–T8` SQL oracle remain `NOT_RUN`. Note: `billCursor.read` checks `updatedAt`/`id` format safely and does not accept raw SQL. |
| **C1 (`prisma.service.ts`, `http-exception.filter.ts`, `visit-lock.int.test.ts`)** | 5/5 pass, 5/5 baseline red, `55P03` → `503 VISIT_BUSY`, pool timeout → `503 SERVICE_BUSY` | **Verified against `evidence/C/error-shapes.json`.** Prisma 7 + `pg` adapter reports `55P03` via `meta.driverAdapterError.cause.originalCode` (with `prismaCode` `P2010` raw / `P2039` model). Pool saturation throws plain `Error('timeout exceeded when trying to connect')`. Exact mapping avoids catching unrelated errors. | **STOP GATE FAILED** on `FLOODHELD` (see `C1_STOP_GATE_REVIEW.md`). Finalize, Start Ordering, and Release were not in `visit-lock.int.test.ts` table (`C-3 PARTIAL`). |
| **D (`http-exception.filter.ts`, `http-exception.filter.test.ts`)** | 21/21 pass, 14 baseline red, zero secret leakage, 578/578 `FLOODHELD` lines logged | **Strong redaction.** Logs fixed `event: 'api.unexpected_error'`, `requestId`, `method`, `route` pattern (never URL/query/body/cookie/error message), enum `reason`, `errorCode`, `errorName`, and max 5 own-code stack frames extracted *after* `exception.message`. Fails closed silently if `console.log` throws. 4xx writes nothing. | Exact reconciliation: `FLOODHELD` produced 578 logged 5xx lines (295 flood + 169 unrelated `SERVICE_BUSY` + remaining across rounds; all `DB_POOL_TIMEOUT` / `DB_LOCK_TIMEOUT` — zero unknown 500s). |

## Watchdog Validation Audit (`evidence/watchdog/validation-1.log`)
- **Passed:** `18 / 21` checks in `validation-1.log` (byte-exact `0.7 GiB` floor `751,619,276` vs `751,619,277`, single `0.17 GiB` dip immediate abort without grace, invalid/stale telemetry abort, `1.49 GiB` start refusal, second-defence self-stop, `STOP_FAILED` latch after 5 s).
- **Failed / Unrun in this package:** The 19th check crashed with `TypeError: Cannot read properties of undefined (reading 'started')` at `watchdog-test.mjs:7` because the harness waited a fixed `1800 ms` before reading `events.jsonl` while the host was busy. As a result, the final **3 checks** (watchdog death kills workload+child, workload without watchdog exits 74, protected services unchanged) did **not run** here.
- **Required before next runtime:** Fix the test harness wait (poll for `started` up to e.g. 5–10 s instead of fixed `1800 ms`) and re-run **all 21/21** watchdog checks before C2 runtime starts. Do not rely on blanket reuse from CP20.

## Runtime & Memory Observations (7 Counted Runs)
- Minimum free RAM observed across `W8-r1..r5`, `FLOOD`, `FLOODHELD`: **`2.648 GiB`** (`FLOOD`), well above `0.7 GiB` abort and `1.5 GiB` start floors.
- Longest watchdog polling gap: **`269 ms`**.
- Left-behind processes after each run: **`[]`** (zero).
