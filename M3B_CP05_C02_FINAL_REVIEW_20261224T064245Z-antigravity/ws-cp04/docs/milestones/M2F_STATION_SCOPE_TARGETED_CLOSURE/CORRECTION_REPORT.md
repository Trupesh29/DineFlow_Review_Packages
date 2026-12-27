# Station-Scope Authorization Correction Report

## 1. Confirmed Defect (`M2F_RT01_INDEPENDENT_ACCEPTANCE`)

On baseline `cc690527704acbe8f393d636a50b92e90abab09c`:

1. `RealtimeGateway.handleConnection` built the staff room array from `staffAuthCheckPreJoin.stationIds` (station `A`) before awaiting `this.joinClientRooms(client, rooms)`.
2. While paused at that await boundary, `RestaurantService.updateStaffStations` committed assignment `[B]` in PostgreSQL and called `RealtimeRevocationService.syncStaffStationAssignments`, which joined `station:B` on the pending socket (`Socket.IO` `pendingHandshakes`).
3. When `joinClientRooms` resumed, `client.join(rooms)` added `station:A` back onto `client.rooms`.
4. `reverifyStaffSocket` returned `[B]`, yet `RealtimeGateway` did not reconcile `client.rooms` against `staffAuthCheckPostJoin.stationIds` before calling `commitHandshake` and emitting `df:ready`.
5. `emitToAuthorizedRooms` delivered `kitchen.task.created` targeted to `station:A` to the admitted kitchen socket despite DB holding `[B]` only.

## 2. Implemented Root Correction (`ba85b20f44a11c9459f063eb93875ac9baf1edd8`)

### A. Authoritative Transaction Ordering & Revision Bump (`restaurant.service.ts`)
- Inside `RestaurantService.updateStaffStations` ([restaurant.service.ts](file:///F:/DineFlow/apps/api/src/modules/restaurant/restaurant.service.ts)), locked the target `users` row with `SELECT id FROM users WHERE id = ... AND restaurant_id = ... FOR UPDATE` so concurrent reassignments for the same user serialize strictly in PostgreSQL commit order.
- Incremented `user.version` (`version: { increment: 1 }`) inside the same transaction, read the user's permission-derived `canAccessAll` flag (`PERMISSIONS.KITCHEN_ALL_STATIONS`), and passed both `canAccessAll` and `dbRevision` into `syncStaffStationAssignments` immediately after transaction resolution.
- Added post-commit pruning via `RealtimeRevocationService.pruneInactiveStationRoom` in `RestaurantService.updateStation` when `station.active` transitions to `false`.

### B. Fenced State, Room Reconciliation & Commit Guard (`realtime-revocation.service.ts`)
- Added `userStationStates` (`Map<string, StationAssignmentState>`) keyed by `userId`, tracking monotonic in-process `seq` (`currentSeq`) and highest applied `dbRevision` ([realtime-revocation.service.ts](file:///F:/DineFlow/apps/api/src/realtime/realtime-revocation.service.ts)).
- In `syncStaffStationAssignments`, ignored stale out-of-order notifications where `dbRevision <= existing.dbRevision`; otherwise incremented `currentSeq`, recorded `userStationStates`, left obsolete `station:*` rooms (`Array.from(socket.rooms)`), joined missing rooms across `pendingHandshakes` (without admitting or emitting `staff.stations_updated`) and admitted sockets (`data.admitted === true && !data.revoked`, emitting `staff.stations_updated`).
- Extended `commitHandshake(entry, data, nowMs, stationGuard)` to synchronously verify BOTH `getUserStationSeq(userId) === expectedStationSeq` AND `exactStationRoomsMatch(entry.socket, expectedStationIds)` before removing the entry from `pendingHandshakes` and marking `admitted = true`. Any mismatch aborts fail-closed.

### C. Bounded Post-Join Reconciliation Loop (`realtime.gateway.ts`)
- Extracted `reconcileClientStationRooms(client, addRooms, removeRooms)` and added `userVersion` selection to `reverifyStaffSocket` ([realtime.gateway.ts](file:///F:/DineFlow/apps/api/src/realtime/realtime.gateway.ts)).
- After `await this.joinClientRooms(client, rooms)` and revocation fencing, entered a bounded loop (`MAX_STATION_RECONCILE_ATTEMPTS = 4`):
  1. Read `stationSeqBefore = getUserStationSeq(userId)` before `await reverifyStaffSocket(staff)`.
  2. Re-check revocation/disconnect/abort after awaiting DB verification.
  3. Read `memStationState` and `stationSeqAfterRead`: if `stationSeqAfterRead !== stationSeqBefore` or `memStationState.dbRevision > staffAuthCheckPostJoin.userVersion`, an assignment mutated concurrently during the read -> retry loop without committing.
  4. Diff `client.rooms` against `staffAuthCheckPostJoin.stationIds` plus required non-station rooms (`restaurant:<id>:staff`, `staff:<id>`, `restaurant:<id>:role:<role>`). Only non-authorized `station:*` rooms are placed in `removeStationRooms`; legitimate non-station rooms are preserved and restored if missing.
  5. If any add/remove diff exists, await `reconcileClientStationRooms`, recheck revocation/disconnect and verify `getUserStationSeq(userId) === stationSeqBefore` and `exactStationRoomsMatch(client, expectedIds)`. Any change retries cleanly inside the bound.
  6. Perform zero awaits between the final sequence/room match and synchronous `commitHandshake(..., stationGuard)` -> `client.emit('df:ready', { kind: 'staff' })`.
  7. If `MAX_STATION_RECONCILE_ATTEMPTS` is exhausted under continuous mutation, call `abortHandshake(entry, null)` fail-closed.

## 3. DB Commit-to-Notification Boundary & Audit

- **Boundary Guarantee (Honest Scope):** PostgreSQL `COMMIT` and in-memory Socket.IO notification are NOT globally atomic across network/process boundaries. Instead:
  1. `updateStaffStations` commits PostgreSQL (`FOR UPDATE` serialized, monotonic `user.version`) and invokes `syncStaffStationAssignments` synchronously on transaction promise resolution before returning HTTP 200 to the admin caller.
  2. Because `RealtimeRevocationService.bindServer` enforces a single-process in-memory Socket.IO `Adapter` (`Adapter.addAll`/`Adapter.del` execute synchronously with zero I/O), `pendingHandshakes` and `userStationStates` live in the same Node process.
  3. Any handshake completing `reverifyStaffSocket` before or during notification arrival either reads the newer DB `user.version` and reconciles `client.rooms` directly, or observes the bumped `userStationSeq`/`dbRevision` and retries before `commitHandshake`. No socket is ever admitted (`admitted = true` / removed from `pendingHandshakes`) or receives `df:invalidation` while pending or reconciling.
  4. If the notification callback is delayed past `commitHandshake`, the socket already reconciled to the newer DB state read by `reverifyStaffSocket`, and subsequent arrival of `syncStaffStationAssignments` on the now-admitted socket leaves rooms idempotently consistent while emitting `staff.stations_updated`.
- **Audited Assignment Callers:** Only `RestaurantService.updateStaffStations` (reached via `PUT /api/v1/admin/users/:id/stations`) mutates `kitchenStaffAssignment`. `RestaurantService.updateStation` deactivates stations and calls `pruneInactiveStationRoom`.
- **Audited Private Emit Paths:** `RealtimeGateway.dispatchOutboxEvent` routes all `df:invalidation` payloads through `RealtimeRevocationService.emitToAuthorizedRooms` (which strictly filters `admitted === true`, `!revoked`, `!pendingHandshakes.has(id)`, `expiresAt > nowMs`, and `socket.rooms`). Direct emissions are restricted to `df:ready` (post-`commitHandshake`), `staff.stations_updated` (admitted non-revoked sockets only), and `staff.revoked` / `guest.revoked`.
