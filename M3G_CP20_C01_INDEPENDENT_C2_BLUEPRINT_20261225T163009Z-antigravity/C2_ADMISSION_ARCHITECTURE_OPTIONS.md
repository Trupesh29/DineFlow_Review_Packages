# C2 Admission Architecture Options (R05)

## Root Cause Summary
C1 bounds each lock wait to `2 s`, freeing connections after 2 s, **but** queued requests for the same locked visit immediately refill all 10 pool connections and wait another `2 s`. Unrelated requests give up waiting for a free connection after `3 s` (`DB_POOL_TIMEOUT` → `503 SERVICE_BUSY`).

## Option Comparison

| Option | Design | Stops `FLOODHELD` (1 phone, 60 orders, 5 s hold)? | Stops Staff Loop / Multi-Phone? | Files / Blast Radius | Verdict |
|---|---|---|---|---|---|
| **C2-a** (Author recommended) | Per-guest-credential (`tokenHash`) in-flight **mutation** cap = **3** in `GuestAuthGuard`, **before** DB lookup. 4th+ returns `429 TOO_MANY_REQUESTS` (`Retry-After: 1`). | **YES** (3/10 used, 7/10 free) | No (staff trusted; 4+ simultaneous phones held could still saturate 10-conn pool) | 1 small limiter module + `auth.guards.ts` + 1 test file + `apps/api/package.json` | **Strong minimal choice** |
| **C2-a+S** (Refined Hybrid — **Recommended if staff protection desired**) | C2-a (`tokenHash`, max **3** concurrent mutations) **PLUS** per-staff-session (`staffSessionTokenHash`, max **4** concurrent mutations) in `StaffAuthGuard`, both **before** DB lookup, both using response-lifecycle release. | **YES** (3/10 used by guest, 7/10 free) | **Staff single-terminal loop capped** (4/10 used, 6/10 free). Multi-phone (4+ distinct valid phones held) remains a documented residual limit. | Same 1 limiter module + 2 guards in `auth.guards.ts` + 1 test file + `apps/api/package.json` | **BEST risk/complexity ratio** |
| **C2-b** | Per immutable `visitId` concurrent mutation cap = 3 across guest + staff. | YES | YES (single visit) | **High blast radius:** must resolve `visitId` across **56 `FOR UPDATE` sites** in 10 files (and many routes like `/orders/:id/accept`, `/billing/bills/:id/settle` do **not** carry `visitId` in URL, forcing a DB lookup on the **same starved pool** before admission!). | **Not recommended now** (over-broad, risks financial paths & pool-before-admission trap) |
| **C2-c** | Reserve 4/10 connections for reads by capping all mutations at 6/10. | Reads only — **unrelated writes (POS, payments, service requests) still fail** | Same flaw | Small | **REJECT** (fails acceptance rule) |
| **C2-d** | Accept C1 as-is; waive `FLOODHELD`. | **NO** (31–36/160 fail per round) | NO | None | **REJECT** unless owner explicitly waives P2 stop gate |

## Critical Technical Guardrails for C2-a / C2-a+S
1. **Release timing (BUG AVOIDANCE):** Do **NOT** decrement in `canActivate`'s `finally` block — `canActivate` finishes *before* the controller and DB transaction execute! Decrement in an **idempotent** handler bound to **both** `res.once('finish', release)` and `res.once('close', release)` (plus error path if guard itself throws after incrementing). Delete the map entry when count drops to `0` so memory stays strictly bounded to in-flight requests.
2. **Pre-DB keying & cookie-spray limit:** Key by `this.authService.hashToken(rawToken)` (pure SHA-256, zero DB cost). Because this happens *before* DB token validation, random/invalid cookie tokens cannot be distinguished from valid ones; **explicitly document** that unauthenticated cookie-spray DoS requires hosting-layer IP rate limiting (not solved by in-memory credential caps).
3. **Reads exempt:** Apply **only** to `MUTATING_METHODS` (`POST`, `PUT`, `PATCH`, `DELETE`) so guest/staff reads and reconciliation checks remain responsive.
4. **Error contract:** Return `429` with code `TOO_MANY_IN_FLIGHT_REQUESTS` (or `RATE_LIMITED` — distinct from DB `TOO_MANY_PENDING_REQUESTS`), message clearly stating nothing was accepted/written, and `Retry-After: 1` header. No automatic client resend; cart and idempotency key preserved.
5. **Single-process vs multi-process:** An in-memory `Map` is **per API process**. For DineFlow's current single-instance SGP deployment, it guarantees `<= 3` (guest) / `<= 4` (staff) against the 10-connection pool. Under horizontal scaling to `N` processes sharing one DB pool, effective bound becomes `3N` / `4N` (requires shared limiter such as Redis/edge rate-limit in production hosting).
6. **Zero new dependencies / schema / pool tuning:** No Redis, no npm package, no Prisma migration, no pool size bump.

## Recommended Choice
- **Option C2-a+S** (or **C2-a** if the owner explicitly prefers guest-only scope to keep the diff even smaller). Both reuse the exact same tiny helper class in `apps/api/src/modules/auth/guards/` and pass `FLOODHELD` cleanly without touching order/billing/settlement transactions.
