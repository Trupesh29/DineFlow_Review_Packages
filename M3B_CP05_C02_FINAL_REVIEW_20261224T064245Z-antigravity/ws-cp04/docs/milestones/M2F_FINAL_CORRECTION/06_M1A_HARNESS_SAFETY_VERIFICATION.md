# 06 — M1A Harness Safety Verification (F05)

- **Stage 7 Isolation:** `scripts/verification/verify-m1.mjs` Stage 7 now provisions and verifies `dineflow_verify_m1a_<run>` before running `@dineflow/api-test test:int` with `DATABASE_URL`, `DINEFLOW_RUN_ID`, and `DINEFLOW_M1A_OWNED_DB`. Stage-only manifests now populate `gitSha` at startup.
- **Fail-Closed Test Guard:** `engineering/spikes/m1a/apps/api-test/src/test-records.int.test.ts` rejects missing `DATABASE_URL`, wrong host/port, `dineflow_m1a_spike` or any non-`dineflow_verify_m1a_*` database, and verifies the `_dineflow_verify._dineflow_verify_ownership` marker.
- **Verification:**
  - `node --test scripts/verification/harness-safety.test.mjs`: **12/12 PASS** (including test 14 for M1A Stage 7 URL/marker/cleanup isolation).
  - Standalone `pnpm verify:m1 --stage 7`: **PASS** (`20261216T122513Z-b1cd2d10`, `gitSha: b51d657...`).
  - Persistent `dineflow_m1a_spike.test_records` fingerprint before & after Stage 7 and full M1: `4|dd1659c6e1c963fc14dab07cece5d829` (unchanged).
