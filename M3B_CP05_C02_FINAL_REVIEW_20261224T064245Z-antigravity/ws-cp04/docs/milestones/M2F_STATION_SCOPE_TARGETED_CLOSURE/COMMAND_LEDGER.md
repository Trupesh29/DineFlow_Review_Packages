# Command & Verification Ledger

All post-fix verification commands below ran sequentially on `feat/m2f-exceptions-closure` at immutable application/test commit **`ba85b20f44a11c9459f063eb93875ac9baf1edd8`**. Every integration/E2E suite provisioned a dedicated run-owned disposable PostgreSQL database with cryptographic ownership verification (`DINEFLOW_VERIFY_OWNERSHIP_SECRET`) and verified complete resource cleanup.

## 1. Pre-Commit Baseline & Targeted Focus Checks

| Step | Command / Scope | Target SHA | Result & Exact Counts | Run ID / Evidence |
|---|---|---|---|---|
| 1. Pre-fix failure proof | `vitest run src/realtime/tests/realtime-auth-revocation.int.test.ts` | `e390d89` | `EXIT_CODE=1` — `4/4` existing RT-01 PASS; `3/3` new station tests FAIL | [baseline-regression-fail.log](file:///F:/DineFlow/docs/milestones/M2F_STATION_SCOPE_TARGETED_CLOSURE/evidence/baseline-regression-fail.log) |
| 2. API typecheck & build | `pnpm --filter @dineflow/api typecheck; pnpm --filter @dineflow/api build` | working tree (`ba85b20` source) | PASS (`exit 0`, `55s`) | — |
| 3. Post-fix focused RT-01 + station | `vitest run src/realtime/tests/realtime-auth-revocation.int.test.ts` | working tree (`ba85b20` source) | PASS (`exit 0`, `7/7` tests, `26.89s`) | [corrected-regression-pass.log](file:///F:/DineFlow/docs/milestones/M2F_STATION_SCOPE_TARGETED_CLOSURE/evidence/corrected-regression-pass.log) |
| 4. Targeted M2D & M2F integration | `vitest run --no-file-parallelism m2d.int.test.ts m2f.int.test.ts` | working tree (`ba85b20` source) | PASS (`exit 0`, `2/2` files, `9/9` tests: M2F `5/5` + M2D `4/4`, `129.43s`) | `dineflow_verify_tgt_20261217t081150z_7d906d1f` (cleaned) |

## 2. Sequential Full Gate 3 Ledger on Immutable Candidate `ba85b20`

| # | Command | Result | Exact Counts / Outcome | Duration | Run ID / Log |
|---|---|---|---|---|---|
| 1 | `pnpm typecheck` | PASS | `7` of `8` workspace projects passed | part of Batch A (`6m11s`) | [batch-a.log](file:///F:/DineFlow/docs/milestones/M2F_STATION_SCOPE_TARGETED_CLOSURE/evidence/batch-a.log) |
| 2 | `pnpm lint` | PASS | `eslint apps packages` zero errors | part of Batch A | [batch-a.log](file:///F:/DineFlow/docs/milestones/M2F_STATION_SCOPE_TARGETED_CLOSURE/evidence/batch-a.log) |
| 3 | `pnpm test` | PASS | `36/36` unit/component tests (API `34/34` in `7` files, Guest `1/1`, Ops `1/1`) | part of Batch A | [batch-a.log](file:///F:/DineFlow/docs/milestones/M2F_STATION_SCOPE_TARGETED_CLOSURE/evidence/batch-a.log) |
| 4 | `pnpm test:dev-config` | PASS | `7/7` passed (`675ms`) | part of Batch A | [batch-a.log](file:///F:/DineFlow/docs/milestones/M2F_STATION_SCOPE_TARGETED_CLOSURE/evidence/batch-a.log) |
| 5 | `node --test scripts/verification/harness-safety.test.mjs` | PASS | `13/13` passed (`227s`) | part of Batch A | [batch-a.log](file:///F:/DineFlow/docs/milestones/M2F_STATION_SCOPE_TARGETED_CLOSURE/evidence/batch-a.log) |
| 6 | `pnpm build` | PASS | All 6 packages/apps built cleanly | part of Batch A | [batch-a.log](file:///F:/DineFlow/docs/milestones/M2F_STATION_SCOPE_TARGETED_CLOSURE/evidence/batch-a.log) |
| 7 | `pnpm test:int` | PASS | `9/9` files, `53/53` PostgreSQL integration tests (`347.51s`) | `12m15s` Batch B1 | [batch-b1-int.log](file:///F:/DineFlow/docs/milestones/M2F_STATION_SCOPE_TARGETED_CLOSURE/evidence/batch-b1-int.log) |
| 8 | `node scripts/verification/run-int-tests-altorder.mjs` | PASS | `9/9` files in reverse order, `53/53` tests (`7+5+5+4+5+6+5+13+3`), cleanup `ok: true` | `20261217T082917Z-dcf4820d` | [manifest.json](file:///F:/DineFlow/docs/evidence/verification-runs/M2F_ALT_ORDER/20261217T082917Z-dcf4820d/manifest.json) |
| 9 | `node scripts/verification/verify-m2f-upgrade.mjs` | PASS | Legacy schema upgrade + M2F F06 cross-bill FK check + cleanup `ok: true` | `20261217T083332Z-38ccae3c` | [manifest.json](file:///F:/DineFlow/docs/evidence/verification-runs/M2F_UPGRADE/20261217T083332Z-38ccae3c/manifest.json) |
| 10 | `pnpm verify:m2f:ramanam` | PASS | `4/4` Playwright tests (`1.1m`); T1=`8400`, T2=`0`, T3=`13650`, T6=`8400` (`₹304.50` = `30450` paise effective collections across `3` effective receipts); cleanup `ok: true` | `20261217T083509Z-f32ea707` | [manifest.json](file:///F:/DineFlow/docs/evidence/verification-runs/M2F_RAMANAM/20261217T083509Z-f32ea707/manifest.json) |
| 11 | `pnpm verify:m2d:ramanam` | PASS | `1/1` Playwright test (`26.8s`); `4` orders, `5` tasks served, `0` unserved, T1=`74550`, T2=`17850`; cleanup `ok: true` | `20261217T083700Z-4c49fb06` | [manifest.json](file:///F:/DineFlow/docs/evidence/verification-runs/M2D_RAMANAM/20261217T083700Z-4c49fb06/manifest.json) |
| 12a | `pnpm verify:m2e:ramanam` (initial attempt) | FAIL | Timed out at `Finalize bill` (`m2e-billing-settlement.spec.ts:200`): `api.log` showed `billsQuery` (`GET /api/v1/billing/bills`) continued refetching `14` times (`Select Table T1 bill` displayed `Ready`), whereas `detailQuery` (`GET /api/v1/billing/bills/:id`) stopped refetching after line 400. Cleanup `ok: true`. | `20261217T083759Z-364ffe6d` | [error-context.md](file:///F:/DineFlow/docs/evidence/verification-runs/M2E_RAMANAM/20261217T083759Z-364ffe6d/playwright-artifacts/m2e-billing-settlement-M2E-fe631-d-7-viewport-responsiveness/error-context.md) |
| 12b | `pnpm verify:m2e:ramanam` (re-run) | PASS | `1/1` Playwright test (`48.6s`); `3` settled bills, `3` receipts, `92400` paise collected (T1 `74550` CASH + T2 `17850` UPI + T3 CARD); cleanup `ok: true` | `20261217T084442Z-3e6deae3` | [manifest.json](file:///F:/DineFlow/docs/evidence/verification-runs/M2E_RAMANAM/20261217T084442Z-3e6deae3/manifest.json) |
| 13 | `pnpm verify:m1` | PASS | Stages 1, 2 (Node `24.24.0` Alpine), 3 (Host Regression), 4 (Disposable DB), 5 (HTTP/HTTPS Proxy & Browser), 7 (M1A `3/3` int + `1/1` E2E); cleanup `ok: true` (`21m57s`) | `20261217T084624Z-fb83b443` | [manifest.json](file:///F:/DineFlow/docs/evidence/verification-runs/M1/20261217T084624Z-fb83b443/manifest.json) |
