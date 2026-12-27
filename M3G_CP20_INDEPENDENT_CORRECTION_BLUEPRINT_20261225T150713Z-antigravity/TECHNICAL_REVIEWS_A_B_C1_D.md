# Technical Reviews — Parts A, B, C1 & D (Source-Confirmed)

## Part A — Realtime Invalidation Coalescing (`M3G-N-13`, P2)
- **Confirmed requirement:** `docs/blueprint/v0.2/ARCHITECTURE.md:111, 128` requires scoped/coalesced invalidation and testing simultaneous snapshot + event arrival.
- **Assessment:** Single-flight per scoped key + trailing dirty flag (`coalescedRefresh.ts`) is strictly better than fixed debounce (zero added latency in normal service, zero lost events, zero cancellation churn). Preserve immediate invalidation on explicit staff mutations, clear all marks on sign-out/revocation/unmount, and verify **kitchen** screens as well as cashier/manager in real browser.

## Part B — Bounded Bill History & Totals (`M3G-N-14`, P2)
- **Confirmed requirement:** `docs/blueprint/v0.2/API_CONTRACTS.md:11` requires capped `limit`, stable cursor, allowlisted filters.
- **Confirmed bug:** `billing.controller.ts:46-48` calls `billStatusSchema.parse(statusRaw)` unguarded → `500` on invalid `?status=` instead of `400`.
- **Assessment:** Separate `view=active` (max `200` + overflow banner) and `view=history` (`limit=50`, cap `100`, stable `(updatedAt DESC, id DESC)` cursor). Database computes all-time summary independent of page; **`reconcileBillingCache` (`CashierBillingFeature.tsx:128-187`) must NOT recompute collected totals from partial pages**.

## Part C1 — `2 s` Lock Timeout & Pool Safety (`M3G-N-15`, recommend P2)
- **Confirmed source:** `apps/api/src/database/prisma.service.ts:15-22` sets `connectionTimeoutMillis: 3000`, `maxWait: 10_000`, `timeout: 15_000`, **no `lock_timeout`**.
- **Principal-architect caveat:** `lock_timeout: 2000ms` reduces hold duration from `15 s` to `2 s` — **necessary and recommended** — **but** 10 concurrent waiters on one locked visit can still saturate all 10 connections for up to `2 s` (and renewed arrivals can starve the pool). Keep an explicit **staged stop gate**: if `W8` shows any unrelated-visit error OR the 60-concurrent-order single-phone probe starves the pool, stop and propose **C2** (per-visit pre-connection concurrency cap) rather than blindly raising pool size.

## Part D — Safe Structured Error Logging (`M3G-N-04`, P3)
- **Confirmed source:** `apps/api/src/common/filters/http-exception.filter.ts:1-46` discards every non-`HttpException` without logging.
- **Assessment:** One redacted structured JSON log line (`api.unexpected_error`) with `requestId`, route template, error class/code, fixed `reason` enum, and up to 5 internal stack frames — **zero** raw error text, bind params, cookies, headers, notes, or customer data. No extra line for 4xx responses.
