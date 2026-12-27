# Source Attribution & Commit Lineage

- **Branch:** `feat/m2f-exceptions-closure`
- **Audited Prior Candidate SHA:** `cc690527704acbe8f393d636a50b92e90abab09c`
- **Audited Prior Documentation Commit:** `e390d893e63fd6a1daad08d1f37eb792939567f0`
- **Immutable Application & Test Candidate SHA:** `ba85b20f44a11c9459f063eb93875ac9baf1edd8`
- **Evidence Documentation Commit:** Recorded in the immediately following docs-only commit atop `ba85b20f44a11c9459f063eb93875ac9baf1edd8` (exact SHA reported in the handoff message).

## Modified Files in `ba85b20f44a11c9459f063eb93875ac9baf1edd8` (`690 insertions(+), 46 deletions(-)`)

| File | Role | Summary of Changes |
|---|---|---|
| [restaurant.service.ts](file:///F:/DineFlow/apps/api/src/modules/restaurant/restaurant.service.ts) | Station Assignment Transaction | `SELECT ... FOR UPDATE` row lock on `users`, monotonic `user.version` increment, DB role-permission resolution for `canAccessAll`, `dbRevision` passed to `syncStaffStationAssignments`, and `pruneInactiveStationRoom` call on `updateStation` deactivation. |
| [realtime-revocation.service.ts](file:///F:/DineFlow/apps/api/src/realtime/realtime-revocation.service.ts) | Fenced State & Commit Guard | Added `userStationStates`, monotonic `dbRevision`/`seq` stale-notification rejection, `getUserStationSeq`, `getUserStationState`, `exactStationRoomsMatch`, `pruneInactiveStationRoom`, and `stationGuard` validation in `commitHandshake`. |
| [realtime.gateway.ts](file:///F:/DineFlow/apps/api/src/realtime/realtime.gateway.ts) | Staff Handshake Reconciliation | Extracted `reconcileClientStationRooms`, selected `user.version` in `reverifyStaffSocket`, and implemented bounded (`MAX_STATION_RECONCILE_ATTEMPTS = 4`) post-join station/non-station reconciliation + sequence/revision checks + fail-closed abort before `df:ready`. |
| [realtime-auth-revocation.int.test.ts](file:///F:/DineFlow/apps/api/src/realtime/tests/realtime-auth-revocation.int.test.ts) | Deterministic Station Regression | Added `assignStaffStationsViaHttp`, `KITCHEN` disposable helper + `kitchenStaffAssignment` teardown cleanup, and 3 permanent deterministic station-scope tests covering `joinClientRooms` `A->B`, `reconcileClientStationRooms` `A->B->C` + oscillation fail-closed, `[A]->[]` pending/admitted clearing, transient delivery absence, and positive controls. |

No Prisma schema files, migrations, dependencies, lockfiles, frontend sources, or verification harness scripts were modified.
