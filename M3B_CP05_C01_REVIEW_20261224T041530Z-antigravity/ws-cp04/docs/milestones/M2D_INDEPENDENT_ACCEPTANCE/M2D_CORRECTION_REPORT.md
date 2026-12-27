# M2D — Targeted Correction & Closure Report

## 1. Summary & Attribution

- **Previous audited application checkpoint:** `e0dfd61` (independent verdict `2950400`: `M2D CONDITIONAL`).
- **Corrected application & test checkpoint:** `df54fb3` (`df54fb338905f1c59366d964d0d95ac96ca0fb55`).
- **Preserved tags:** `m1-foundation-verified`, `m2b-verified`, `m2c-verified` (no `m2d-verified` tag created; no remote push).
- **Active restaurant dataset:** Ramanam — Authentic South Indian (`ramanam`, `dineflow_ramanam`). Saffron House remains retired.

---

## 2. M2D-A01 Root Cause & BILL Checkout Boundary Fix

- **Root cause:** `ServiceService.transitionStaffRequest` in [service.service.ts](file:///F:/DineFlow/apps/api/src/modules/service/service.service.ts) was shared by `acknowledgeRequest`, `completeRequest`, and `dismissRequest` without a `BILL`-specific domain guard, allowing `POST /api/v1/service/requests/:id/complete` and `/dismiss` to mark a `BILL` request `COMPLETED` or `DISMISSED` while the `Bill` remained `DRAFT` and no cashier `begin-checkout` had occurred.
- **Corrected policy & transaction guard:** Inside `transitionStaffRequest`, after acquiring `FOR UPDATE` row locks on `dining_sessions` and `service_requests` and loading the authoritative `ServiceRequest`:
  - `COMPLETED` and `DISMISSED` are unconditionally rejected with `409 ConflictException` (`BILL_CHECKOUT_REQUIRED`) whenever `req.requestType === 'BILL'`, regardless of caller roles/permissions (waiter, manager, or owner).
  - `OPEN -> ACKNOWLEDGED` remains permitted for `BILL` (`orders:confirm`), updating only `acknowledgedByUserId` / `acknowledgedAt` / `version` without completing the request, finalizing the `Bill`, reopening the `DiningSession`, or altering `checkoutStartedAt`.
  - Ordinary `WATER`, `NAPKINS`, and `ASSISTANCE` requests preserve full `OPEN -> ACKNOWLEDGED -> COMPLETED / DISMISSED` lifecycle.

### Frontend Restrictions & Guest CLOSING Consistency

- **Waiter UI ([WaiterRequestsPanel.tsx](file:///F:/DineFlow/apps/operations/src/features/waiter-requests/WaiterRequestsPanel.tsx)):** For `BILL` requests, generic `Complete` and `Dismiss` buttons (and dismiss-reason form) are omitted; `Acknowledge` is shown while `OPEN`, alongside `"Bill requested — awaiting cashier."`. Ordinary `WATER`, `NAPKINS`, and `ASSISTANCE` controls are unchanged.
- **Guest CLOSING Consistency ([GuestTablePage.tsx](file:///F:/DineFlow/apps/guest/src/features/guest-access/pages/GuestTablePage.tsx), [GuestServiceView.tsx](file:///F:/DineFlow/apps/guest/src/features/service/GuestServiceView.tsx), [realtime.ts](file:///F:/DineFlow/apps/guest/src/lib/realtime.ts)):** Derived `isClosing` from `tableInfo.sessionStatus`, `guestSession?.sessionStatus`, and `guestServiceRequestsQuery.data?.sessionStatus`, and invalidated `['guest', 'table']` on service-request creation and `session.*` realtime events. During `CLOSING`, the guest top banner shows `"Bill preparation is underway. Additional food ordering is paused."` instead of the `"Verified table access active..."` ordering prompt, while preserving order history and service assistance.

---

## 3. Regression & Verification Results

### M2D-A01 & Connected-Socket Integration Tests (`pnpm test:int`)

Executed against disposable PostgreSQL database `dineflow_verify_int_20261214t105931z_7b19c564`: **6/6 files, 36/36 tests PASS** (exit 0).

- **M2D-A01 assertions (`m2d.int.test.ts`):**
  - Approved guest `BILL` request transitions `DiningSession` `OPEN -> CLOSING` with `checkoutStartedAt` set and `BILL` `ServiceRequest` `OPEN` (`version: 1`).
  - Waiter and Manager generic `complete` and `dismiss` on `OPEN` `BILL` return `409`; `ServiceRequest` stays `OPEN` (`version: 1`, null completion/dismissal metadata), `DiningSession` stays `CLOSING` with unchanged `checkoutStartedAt`, `Bill` stays `DRAFT` (`44100n`), and zero `service.completed` / `service.dismissed` `AuditLog` or `OperationalEvent` rows are written.
  - Waiter `acknowledge` transitions `BILL` `OPEN -> ACKNOWLEDGED` (`version: 2`) without resolving checkout.
  - Waiter and Manager generic `complete` and `dismiss` on `ACKNOWLEDGED` `BILL` also return `409` with all DB/audit/outbox invariants preserved.
  - Repeated `BILL` request returns `409` with `1` `BILL` row; ordinary `NAPKINS` dismissal with reason and `WATER` completion work; additional ordering is blocked (`409`) while existing `KitchenTask` `QUEUED -> PREPARING -> READY -> served` continues during `CLOSING`.
- **D-V03 connected-socket assertions (`m2d.int.test.ts`):**
  - Provisional guest socket on `T6` does not receive session-wide `service.requested` events.
  - Staff account disablement (`active: false`) + `revokeUserSessions` disconnects the active staff socket (`staff.revoked`), prevents reconnection, and blocks delivery of a previously queued `EventOutbox` `service.requested` event dispatched afterward (while a positive-control authorized waiter socket receives it).
  - Approved guest expiry (`pruneExpiredSockets(Date.now() + 24h)` + DB `expiresAt`) emits `guest.revoked`, disconnects the guest socket, and blocks reconnection.
  - **Scope/timing note:** In-memory socket expiry pruning was triggered deterministically via `pruneExpiredSockets(futureMs)` rather than waiting 2–8 real hours; `m2b.int.test.ts` retry-backoff test pauses `outboxDispatcher` background polling with `try/finally` to avoid 250ms timer races.

### Permanent Browser Acceptance (D-V02) & ₹745.50 Ramanam Scenario

- **`tests/e2e/m2d-operations.spec.ts` (D-V02):** Replaced the stale-toast loop on `Mark served` with explicit button-count & enabled-state synchronization (`expect(serveBtns).toHaveCount(remaining)` and `toBeEnabled()`), plus assertions for guest `CLOSING` banner consistency and waiter `BILL` UI (`"Bill requested — awaiting cashier."`, zero `Complete`/`Dismiss` buttons).
- **`pnpm verify:m2d:ramanam`:** Run `20261214T110054Z-16a96dbf` — **PASS** (exit 0). DB proof: `orders: 3, tasks_ready_served: 4, ready_unserved: 0, bill_items: 4, bills: 1, bill_status: "DRAFT", subtotal_minor: "71000", cgst_minor: "1775", sgst_minor: "1775", total_minor: "74550", session_status: "CLOSING", water_completed: 1, bill_open: 1`. Cleanup: `ok: true` (2 processes, 1 Nginx container, 1 disposable DB removed).
- **`pnpm verify:m2c:ramanam`:** Run `20261214T110119Z-631564a4` — **PASS** (exit 0). DB proof: `orders: 3, tasks_queued: 4, bill_items: 4, bills: 1, subtotal_minor: "71000", cgst_minor: "1775", sgst_minor: "1775", total_minor: "74550"`.
- **Fresh targeted screenshots (copied to `docs/milestones/M2D/screenshots/`):**
  - `m2d-waiter-bill-request-1440.png` (outstanding `BILL` request in waiter workspace)
  - `m2d-guest-bill-closing-390.png` (guest `CLOSING` state without ordering prompt)
  - `m2d-guest-request-done-390.png` (normal `WATER` completion)

### Final Committed Dependency & M1 Regression (D-V01)

Executed against exact source/dependency commit `df54fb338905f1c59366d964d0d95ac96ca0fb55`:

- `pnpm typecheck`, `pnpm lint`, `pnpm build`: **PASS**
- `pnpm test`: **27/27 PASS** (`25` API + `1` guest + `1` operations)
- `node scripts/verification/harness-safety.test.mjs`: **11/11 PASS**
- `pnpm verify:m1`: Run `20261214T110206Z-eb7bc5d6` — **PASS** (exit 0; Node `24.24.0-alpine` clean frozen install/build, `pnpm test` 27/27, `pnpm test:int` 36/36, Nginx + Playwright 3/3, M1A 4/4 unit + 3/3 int + 1/1 E2E, cleanup `ok: true`).

---

## 4. Verdict

**M2D CORRECTION PASS — BILL checkout authorization boundary corrected, ordinary service requests preserved, permanent Ramanam browser acceptance reliable, connected-socket verification gaps addressed, and final committed dependency regression passed. Ready for focused independent closure.**
