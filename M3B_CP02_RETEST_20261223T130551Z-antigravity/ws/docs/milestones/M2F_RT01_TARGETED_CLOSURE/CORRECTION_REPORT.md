# M2F Targeted Correction & Closure Report

## Verdict

**M2F TARGETED CLOSURE PASS — READY FOR INDEPENDENT ACCEPTANCE**

All four remediation gates (`RT-01`, `F01`/`F02`, `A10`, and full sequential verification on an immutable SHA) are closed with deterministic automated proof on `feat/m2f-exceptions-closure` commit `cc690527704acbe8f393d636a50b92e90abab09c`.

## Summary of Corrections Implemented

### 1. Gate 1 — `RT-01` Realtime Handshake & Revocation Coordination

- **Defect:** In `apps/api/src/realtime/realtime.gateway.ts`, `handleConnection` awaited `authenticateStaffSocket` / `authenticateGuestSocket` and kitchen station / credential lookups before populating `client.data` and calling `client.join(rooms)`. A concurrent `revokeUserSessions`, `logout`, `closeSession`, `revokeGuestCredential`, or credential expiry committed during those async boundaries missed the unpopulated socket in `RealtimeRevocationService` and allowed stale credentials to emit `df:ready`, join protected rooms, and receive private `df:invalidation` events.
- **Root Fix (`realtime-revocation.service.ts`, `realtime.gateway.ts`, `socket-auth.ts`):**
  - Enforced the single-instance deployment boundary fail-closed in `RealtimeRevocationService.bindServer` (rejects any non-default Socket.IO adapter other than single-instance in-memory `Adapter`).
  - Added synchronous pending-handshake tracking (`beginHandshake`, `bindHandshakeScope`, `commitHandshake`, `abortHandshake`, `finishHandshake`) combined with monotonic sequence fencing (`currentSeq` across `staffSessionRevokedSeq`, `userRevokedSeq`, `guestCredentialRevokedSeq`, `guestSessionRevokedSeq`) captured before the first `await`.
  - Added authoritative PostgreSQL re-verification (`reverifyStaffSocket`, `reverifyGuestSocket`) both prior to `joinClientRooms` and after `joinClientRooms` (validating `revokedAt`, `expiresAt`, `user.active`, `restaurant.active`, and for guests `tokenHash`, `status`, and `session.status !== 'CLOSED'`) with zero awaits between post-join DB confirmation and synchronous `commitHandshake` + `df:ready`.
  - Restricted `emitToAuthorizedRooms` to deliver strictly to sockets with `admitted === true`, `!revoked`, `expiresAt > nowMs`, non-pending status, and active room membership—independent of the 20ms transport flush disconnect delay.
- **Permanent Regression (`apps/api/src/realtime/tests/realtime-auth-revocation.int.test.ts`):**
  - Verifies adapter boundary rejection, post-`validateSessionToken` pause with user-wide multi-socket pending revocation + unaffected Waiter + valid fresh login, pre-validation revocation, mid-`joinClientRooms` revocation barrier, post-admission revocation (`0ms` dispatch during teardown), session-specific `logout` isolation for sibling sessions, direct DB account disablement, and guest closure / replacement-promotion / stale-provisional-token / expiry admission races (4/4 integration tests passing in both standard and alternate orders).

### 2. Gate 2 — `F01`/`F02` Full Scoped Row Snapshots & Realtime Controls (`m2f.int.test.ts`)

- Paused background outbox polling deterministically (`setPollingPaused(true)`) around the F01/F02 transactional proof and replaced scalar/count assertions with `captureScopedSnapshot`, capturing complete sorted scoped rows across `RestaurantTable`, `DiningSession`, `GuestBootstrap` & `GuestCredential` (with SHA-256 secret fingerprints), `ServiceRequest`, `Order`, `OrderItem`, `OrderItemModifier`, `KitchenTask`, `Bill`, `BillItem`, `BillRevision`, `BillAdjustment`, `ExceptionRecord`, `Payment`, `PaymentMethodCorrection`, `Receipt`, `AuditLog`, and `OperationalEvent` + linked `EventOutbox` (`status`, `attempts`, `lastError`).
- Added live positive-control realtime deliveries (`service.completed`, `service.requested`) on the connected `managerSock` observer before asserting absence of leaked failure events, and verified post-retry `session.closed` / `table.updated` deliveries plus both PostgreSQL `FOR UPDATE` lock queue orderings (`request-first` and `closure-first`).

### 3. Gate 3 — `A10` Extended Guest Browser Privacy

- **Hardening (`apps/guest/src/lib/guestPrivacy.ts`, `realtime.ts`, `GuestBillView.tsx`, `GuestTablePage.tsx`):**
  - Added monotonic `guestPrivacyEpoch` guarding async private queries (`getGuestSession`, `getGuestOrders`, `getGuestServiceRequests`, `getGuestBill`, `getGuestReceipt`) so stale in-flight HTTP `200` responses resolving after `guest.revoked` or `401` cannot repopulate React Query caches or DOM.
  - Cleared transient drawers/selection state (`cartOpen`, `sheetItem`, `editingLine`, `replacementRef`), private React Query entries, CSRF token, and persisted `localStorage` cart on revocation, `401`, or inactive table restoration.
  - Added `pageshow` and `visibilitychange` revalidation handlers so `goBack` / `goForward` history navigation immediately re-checks session state.
  - Fixed `DishCard` and 4-tab bar CSS wrapping/grid spacing in `GuestTablePage.tsx` so `320px` mobile viewports render with zero horizontal overflow across all 106 Ramanam menu entries.
- **Extended Playwright Verification (`tests/e2e/m2f-exceptions-recovery-closure.spec.ts` + `verify-m2f-ramanam.mjs`):**
  - Added `A10 Extended` on Ramanam Table `T6`: populates Orders, Service Requests, Bill, Settled Receipt (`RCP-...`), and `localStorage` cart; inspects live React Query cache via `#root` React Fiber (`4+` populated private queries before closure); holds a genuine pre-closure `GET /guest/orders` across `SETTLED` closure to prove stale response rejection; exercises forced raw WebSocket reconnect (`EIO=4`) with old cookies (`ready: false, closed: true`), `goBack`/`goForward` history navigation, `401` REST checks across all four private routes, `390px`/`320px` responsive + keyboard Tab traversal, and clean Family B activation.

## Scope & Preserved Boundaries

- Only `F:\DineFlow` modified; Ramanam remains the sole dataset (`DINEFLOW_DATASET=ramanam`).
- All six existing verified tags (`m1-foundation-verified`, `m2b-verified`, `m2c-verified`, `m2d-verified`, `r03-verified`, `m2e-verified`) remain untouched; no `m2f-verified` tag created; no remote push or hosted CI run; no M2G work initiated.
- Protected persistent databases (`dineflow_dev`, `dineflow_ramanam`, `dineflow_test`, `dineflow_m1a_spike`) and Docker infrastructure remain bit-for-bit unchanged.
