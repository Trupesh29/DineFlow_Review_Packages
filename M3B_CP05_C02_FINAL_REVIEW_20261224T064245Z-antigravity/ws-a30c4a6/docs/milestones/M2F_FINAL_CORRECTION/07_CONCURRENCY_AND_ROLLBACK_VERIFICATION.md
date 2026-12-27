# 07 — Concurrency & Rollback Verification (A09)

- **Standard & Alternate-Order Integration (`b51d657`):**
  - `pnpm test:int`: **PASS** (8/8 files, 46/46 tests).
  - `node scripts/verification/run-int-tests-altorder.mjs`: **PASS** (8/8 files, 46/46 tests, run `20261216T115407Z-9a8c2205`).
- **Covered Races & Rollbacks:**
  - Concurrent `createGuestRequest` vs `closeSession` (`UNPAID_EXCEPTION`): serialized on `dining_sessions FOR UPDATE`; zero open requests on closed visits.
  - Concurrent `closeSession` race (`[200, 409]`).
  - Populated upgrades (`verify-m2b-upgrade.mjs` and `verify-m2f-upgrade.mjs`): **PASS**.
  - Cross-bill and cross-restaurant `BillAdjustment` FK rejection (`bill_adjustments_restaurant_id_bill_id_bill_item_id_fkey`).
