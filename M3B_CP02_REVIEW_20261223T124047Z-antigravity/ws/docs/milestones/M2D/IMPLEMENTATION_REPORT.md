# M2D — Implementation Report: Kitchen Preparation, Serving & Connected Operations

**Application Commits:** `3657295` (M2D backend, Socket.IO gateway, frontend), `46f0814` (M2D tests & Ramanam runner), `21b0f63` (promotion socket routing & serving cache prune)  
**Active Restaurant Dataset:** Ramanam — Authentic South Indian (`slug: ramanam`, `DINEFLOW_DATASET=ramanam`, `dineflow_ramanam` port `5434`)  
**Preserved Foundation Tags:** `m1-foundation-verified`, `m2b-verified`, `m2c-verified`

---

## 1. Gate 0 Summary

- `HEAD` prior to M2D: `ca2907b` (`M2C_FOUNDATION_FREEZE.md`), with `m1-foundation-verified`, `m2b-verified`, and `m2c-verified` tags intact.
- `dineflow_ramanam` (port `5434`) verified read-only: `ramanam | Ramanam | Authentic South Indian | 4 stations | 106 items`.
- M2C-A01 database ownership safety (`provisionOwnedDisposableDatabase` + `_dineflow_verify._dineflow_verify_ownership`) preserved across all runners, including new `pnpm verify:m2d:ramanam`.

---

## 2. Implemented Scope

1. **Database & Contracts (`20261214090000_m2d_service_requests`, `packages/contracts/src/kitchen/`):**
   - Added `ServiceRequest` (`WATER`, `NAPKINS`, `ASSISTANCE`, `BILL`; `OPEN`, `ACKNOWLEDGED`, `COMPLETED`, `DISMISSED`), composite `(session_id, restaurant_id)` FK, check constraints, and partial unique index `one_outstanding_service_request_per_type`.
   - Reused existing M2C `KitchenTask` preparation and serving columns (`startedAt`, `startedByUserId`, `readyAt`, `readyByUserId`, `servedAt`, `servedByUserId`, `version`).
   - Added `kitchenTaskServedAt` to `OrderItemDto` and M2D DTOs/methods in `@dineflow/contracts` and `@dineflow/api-client`.
2. **Kitchen & Serving Backend (`apps/api/src/modules/kitchen/`, `apps/api/src/modules/service/`):**
   - `GET /api/v1/kitchen/stations`, `GET /api/v1/kitchen/stations/:id/tasks`, `POST /api/v1/kitchen/tasks/:id/start`, `POST /api/v1/kitchen/tasks/:id/ready` (`kitchen:read` / `kitchen:operate`, station-scoped via DB `KitchenStaffAssignment`).
   - `GET /api/v1/service/ready-items`, `POST /api/v1/service/ready-items/:id/serve` (`orders:confirm`, sets `servedAt` + `servedByUserId` independently of preparation `status = READY` and without mutating `Bill`).
3. **ServiceRequest & BILL Handoff (`apps/api/src/modules/service/`):**
   - `GET /api/v1/guest/service-requests`, `POST /api/v1/guest/service-requests` (`@GuestAuth('APPROVED')`, `Idempotency-Key`, `BILL` atomically transitions `DiningSession` `OPEN -> CLOSING` + `checkoutStartedAt`).
   - `GET /api/v1/service/requests`, `POST /api/v1/service/requests/:id/{acknowledge,complete,dismiss}` (`orders:confirm`).
4. **Socket.IO Gateway, Outbox Transport & Connected Revocation (`apps/api/src/realtime/`):**
   - `RealtimeGateway` authenticates staff (`df_staff_session`) and guest (`df_guest_session`) cookies on handshake, validates `CORS_ORIGINS`, joins server-computed rooms (`restaurant:{id}:role:{role}`, `station:{id}`, `guest:session:{id}`, `guest:credential:{id}`), and connects `OutboxDispatcherService` (`250ms` poll + post-commit `triggerDispatch()`).
   - `RealtimeRevocationService` disconnects/prunes sockets on staff logout, staff session revocation, station assignment removal (`syncStaffStationAssignments`), guest replacement promotion, staff guest revocation, and credential expiry.
5. **Frontend (`apps/operations`, `apps/guest`):**
   - `KitchenWorkspace.tsx` (station selector, `QUEUED`/`PREPARING`/`READY` ticket lanes, 48px touch buttons, live `useOpsRealtime`).
   - `WaiterWorkspace.tsx` (`WaiterServingPanel.tsx`, `WaiterRequestsPanel.tsx`, `useOpsRealtime`).
   - `GuestTablePage.tsx`, `GuestOrdersView.tsx` (line-level `Order confirmed` / `Being prepared` / `Ready for serving` / `Served`), `GuestServiceView.tsx` (`WATER`/`NAPKINS`/`ASSISTANCE`/`BILL` + `CLOSING` notice), `useGuestRealtime`.
