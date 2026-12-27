# M2B Correction Report (`F-B01`, `F-B02`, `F-B03`)

- **Initial Repository HEAD:** `9d4f7c54159bb0d6d1e50dc582d612cf7f0f2dc2`
- **Codex Audit Baseline:** `fac4afb` (auditing M2B commit `072c211ddacff7f446922df62723d8ee290324a7`, Run `20261213T143234Z-b4036e2a`)
- **Application Correction Commits:** `95a060813e6bc96da879ed83198b20ad660fa26d`, `076e1754aa6684db5453787f04cf44b4e9e80a4d`

## 1. F-B01 — Verification Database Isolation
- **Root Cause:** `verify-m1.mjs` Stage 3 invoked `pnpm test:int` without provisioning a disposable database or setting `TEST_DATABASE_URL`; `auth.int.test.ts` and `m2a.int.test.ts` hardcoded `dineflow_test`; `m2b.int.test.ts` lacked a guard and ran `deleteMany()`.
- **Solution:**
  - Added shared fail-closed guard [test-db-guard.ts](../../../apps/api/src/database/test-db-guard.ts) (`validateIntegrationDbTarget`, `assertSafeIntegrationTestDatabase`) requiring `TEST_DATABASE_URL` on port `5435`, rejecting `dineflow_dev`, `dineflow_ramanam`, `dineflow_test`, and system DBs, and verifying `DINEFLOW_VERIFY_RUN_ID` + `DINEFLOW_VERIFY_OWNED_DB` ownership.
  - Added [run-int-tests.mjs](../../../scripts/verification/run-int-tests.mjs) so standalone `pnpm test:int` provisions and cleans up its own run-owned disposable DB (`dineflow_verify_int_<suffix>`), while `verify-m1.mjs` Stage 3 provisions `dineflow_verify_s3_<suffix>`.
  - Wired `assertSafeIntegrationTestDatabase(prisma)` into `health.int.test.ts`, `auth.int.test.ts`, `m2a.int.test.ts`, and `m2b.int.test.ts`, and added unit tests in [test-db-guard.unit.test.ts](../../../apps/api/src/database/test-db-guard.unit.test.ts).

## 2. F-B02 — Table Configuration Concurrency
- **Root Cause:** `RestaurantService.updateTable` read `restaurant_tables` and `dining_sessions` without acquiring a `FOR UPDATE` row lock on `restaurant_tables`, allowing a concurrent `SessionsService.openSession` to commit an active visit after `updateTable` checked `activeSession`.
- **Solution:** Updated `RestaurantService.updateTable` in [restaurant.service.ts](../../../apps/api/src/modules/restaurant/restaurant.service.ts) to acquire `SELECT id FROM restaurant_tables WHERE id = ... AND restaurant_id = ... FOR UPDATE` first (matching `SessionsService.openSession` lock order: `RestaurantTable` → `DiningSession`), then re-read `existing` (verifying `expectedVersion`) and `activeSession` before validating `active: false`, `areaId`, and `capacity`.

## 3. F-B03 — Outbox Error Redaction
- **Root Cause:** `OutboxDispatcherService.markFailedAttempt` in [outbox.dispatcher.ts](../../../apps/api/src/modules/outbox/outbox.dispatcher.ts) persisted `errorMessage.slice(0, 240)` directly to `last_error`.
- **Solution:** Replaced raw string truncation with fixed allowlisted `OutboxErrorCode` values (`OUTBOX_TRANSPORT_FAILED`, `OUTBOX_DELIVERY_REJECTED`, `OUTBOX_UNEXPECTED_FAILURE`, `OUTBOX_TRANSPORT_MISSING`) via `classifyOutboxError(err)` and allowlist validation in `markFailedAttempt`.

## 4. State-Machine Clarification
- Updated [M2_STATE_MACHINES.md](../../planning/M2/M2_STATE_MACHINES.md) to remove the `"at promotion (or approval)"` ambiguity and state explicitly that replacement revokes the prior `APPROVED` credential atomically at successful promotion.
