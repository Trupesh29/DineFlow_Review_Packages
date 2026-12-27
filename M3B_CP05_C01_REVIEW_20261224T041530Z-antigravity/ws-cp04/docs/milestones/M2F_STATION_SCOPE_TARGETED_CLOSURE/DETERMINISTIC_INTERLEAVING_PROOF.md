# Deterministic Interleaving Proof (`realtime-auth-revocation.int.test.ts`)

All deterministic station-scope tests run against real PostgreSQL (run-owned disposable DBs on port `5435`), real `PUT /api/v1/admin/users/:userId/stations` HTTP authorization (`RestaurantService.updateStaffStations`), real `socket.io-client` connections, and real `OutboxService` + `OutboxDispatcherService` event dispatch (`RealtimeGateway.dispatchOutboxEvent`).

## 1. Pre-Fix vs Post-Fix Regression Proof

| Artifact / Stage | Production Code | Command Result | Breakdown | Evidence |
|---|---|---|---|---|
| Unmodified baseline run | `e390d89` / `cc69052` | `EXIT_CODE=1` | Existing RT-01: `4/4` PASS; New station tests: `0/3` PASS (`3` FAILED) | [baseline-regression-fail.log](file:///F:/DineFlow/docs/milestones/M2F_STATION_SCOPE_TARGETED_CLOSURE/evidence/baseline-regression-fail.log) |
| Corrected candidate run | `ba85b20` | `EXIT_CODE=0` | Total: `7/7` PASS (`4/4` RT-01 + `3/3` station tests) | [corrected-regression-pass.log](file:///F:/DineFlow/docs/milestones/M2F_STATION_SCOPE_TARGETED_CLOSURE/evidence/corrected-regression-pass.log) |

**Exact Pre-Fix Baseline Failures Observed (`baseline-regression-fail.log`):**
- Test 1 (`closes station-scope race: reconciles A->B after paused joinClientRooms before df:ready...`): Failed at line 956 (`admittedSocket?.rooms.has('station:A')` was `true`, expected `false`).
- Test 2 (`closes station-scope race: handles reassignment during reconciliation (A->B->C) and repeated oscillation fail-closed`): Failed at line 1026 (`typeof gwInternal.reconcileClientStationRooms` was `'undefined'`, expected `'function'`).
- Test 3 (`closes station-scope race: handles removal of all assignments ([A]->[])...`): Failed at line 1157 (`emptySocketStationRooms` was `['station:...']`, expected `[]`).

*Note on distinguishing probe execution vs defect absence:* On the unmodified baseline, `PUT /admin/users/:id/stations` and socket test setup executed without error; failure occurred strictly on the security assertions detecting stale room retention.

---

## 2. Deterministic Test Cases Verified (`7/7` PASS on `ba85b20`)

| Test Case | Barrier / Interleaving | Negative & Positive Controls | Result |
|---|---|---|---|
| Original RT-01 Suite (`1`–`4`) | Non-memory adapter rejection; after-validation pause; before-val/during-join/post-admission revocation; logout & disablement; guest closure/expiry/promotion | Fresh login & unaffected waiter `df:invalidation` positive controls | `4/4` PASS |
| **Test 5: Paused `joinClientRooms` `A -> B`** | Pause inside `joinClientRooms` before `origJoin`; Owner calls `PUT /admin/users/:id/stations` `[B]`; verify DB `[B]` only & pending room `station:B`; dispatch `kitchen.task.created` (`A`, `B`) while pending; release join; await `df:ready` | **Transient pending:** `ownerConn` receives `A` & `B`, pending `kitchenConn` receives `0`. **Admitted:** `station:A` absent, `station:B` & non-station rooms present; post-admission `A` event delivered to `ownerConn`, blocked from `kitchenConn`; `B` event delivered to `kitchenConn` | PASS (`2072ms`) |
| **Test 6: Reassign during `reconcileClientStationRooms` (`A -> B -> C`) + oscillation fail-closed** | Pause `joinClientRooms` for `A -> B`, then pause inside `reconcileClientStationRooms` after removing `A`, mutate `B -> C` via HTTP; dispatch `B` while paused; release; afterward reconnect under continuous `reverifyStaffSocket` flip oscillation across `5` checks (`> MAX_STATION_RECONCILE_ATTEMPTS`) | `kitchenConn` receives `0` transient `B`; stabilizes with ONLY `station:C`; `ownerConn` receives `A`, `B`, `C`; `kitchenConn` receives ONLY `C`. Oscillation connection disconnects with `ready.length === 0` and `getPendingHandshakeCount() === 0` | PASS (`3079ms`) |
| **Test 7: Removal of all assignments (`[A] -> []`) pending + admitted (`[] -> [B] -> []`)** | Pause `joinClientRooms`, clear all stations (`stationIds: []`), release join; verify zero `station:*` rooms & non-station rooms intact; then reassign `[B]` and `[]` on admitted socket | Pending `[A]->[]`: `ownerConn` receives `kitchen.task.created(A)`; `kitchenConn` receives `table.status_changed` positive control and NOT `A`. Admitted `[]->[B]->[]`: receives `staff.stations_updated` `[B]` then `[]`, receives `B` while assigned, drops `B` after `[]` while continuing to receive `table.status_changed` | PASS (`2113ms`) |
