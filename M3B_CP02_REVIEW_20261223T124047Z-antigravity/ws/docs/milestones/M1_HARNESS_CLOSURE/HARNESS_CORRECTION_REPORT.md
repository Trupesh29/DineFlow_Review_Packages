# M1 Verification Harness Correction Report

**Project:** DineFlow (`F:\DineFlow`)  
**Audited Baseline:** `b537f100a331556cce651d1008c801e80c1f3fb4`  
**Verified Harness Commit:** `37fad0291d4b9e26e66105a93d07a24451afd57a`  
**Date:** December 13, 2026  

---

| Issue | Correction Implemented | Verification |
| --- | --- | --- |
| **H-01** | Removed `DEV_DB_URL` (`dineflow_dev` on `5434`) from `scripts/verification/verify-m1.mjs`. Stage 5 now creates its own uniquely named disposable DB `dineflow_verify_s5_<runId>` on `dineflow-postgres-test` (`5435`), validated by `assertDisposableDatabaseTarget()` in `scripts/verification/harness-lib.mjs`. | PASS (`harness-safety.test.mjs` + `pnpm verify:m1` Stage 5) |
| **H-02** | Replaced historical screenshot/log destinations with run-unique `docs/evidence/verification-runs/M1/<run-id>/` (`manifest.json`, `verify-m1.log`, `screenshots/`, `playwright-artifacts/`), validated by `assertSafeEvidenceDir()` and passed via `DINEFLOW_SCREENSHOT_DIR` to Playwright specs. Added `docs/evidence/verification-runs/` to `.gitignore`. | PASS (pre/post SHA-256 hashes of `M1D`, `M1_FINAL_CLOSURE`, and `M1A` historical files unchanged) |
| **H-03** | Separated Stage 7 reporting accurately into M1A unit/component (`4/4`, noting mock-based failed-write unit test in `test-records.unit.test.ts`), M1A PostgreSQL integration (`3/3`), M1A realtime browser E2E (`1/1`), and M1A API restart persistence (`2` records). | PASS |
| **H-04** | Integrated M1A realtime browser E2E (`engineering/spikes/m1a/tests/e2e.spec.ts`) and API restart persistence into Stage 7 using a run-owned disposable DB `dineflow_verify_m1a_<runId>` on `dineflow-m1a-postgres` (`5433`), waiting for owned process termination before restart and cleanup. | PASS |
| **H-05** | Added `ResourceRegistry` in `harness-lib.mjs` with `SIGINT`/`SIGTERM` handlers, process exit waiting, run-owned container/network/DB cleanup, and fail-closed `evaluateOverallStatus()` so cleanup failures fail the run. | PASS (`harness-safety.test.mjs` + `manifest.json` `cleanup.ok=true`) |
