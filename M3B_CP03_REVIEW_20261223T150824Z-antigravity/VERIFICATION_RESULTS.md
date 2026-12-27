# M3B CP03 — Independent Verification Results

**Workspace:** `F:\DineFlow-Review-Packages\M3B_CP03_REVIEW_20261223T150824Z-antigravity\ws` (isolated copy of base `a30c4a650020d1c03db7f77d5741faa18b54f2ea` + 23 CP03 files)  
**Dependency Install:** `pnpm install --frozen-lockfile` — exit `0` (11.5s)  
**Disposable PostgreSQL Server:** `dineflow-m3b-cp03-3dce1090-pg` / `dineflow_verify_m3b_3dce1090` (106 menu items), cleanly removed by `env-down.mjs`.

## 1. Initial Setup-Order Failures (Preserved Honestly)
In the first batch (`evidence/static-and-test-results.jsonl`):
- `typecheck`: exit `2` (4.8s) — `packages/contracts/dist` did not exist yet in the fresh `git archive` extract.
- `build`: exit `2` (14.8s) — `prisma generate` had not been run yet (`src/generated/prisma/client.js` missing).
- `api-unit`, `guest-unit`, `ops-unit`: exit `1` — PowerShell array-splatting passed `'filter @dineflow/api test'` as one token.
- `api-int`: exit `1` (24.0s) — `prisma generate` had not been run yet.
- `lint`: exit **`0`** (17.2s) — passed on first run.
- `preflight-unit`: exit **`0`** (8.5s) — **5/5** passed on first run.

## 2. Clean Verification Batch (`evidence/static-and-test-results-2.jsonl`)

| Check | Command | Exit | Elapsed | Result | Log |
|---|---|---:|---:|---|---|
| Prisma generate | `pnpm --filter @dineflow/api exec prisma generate` | `0` | 3.3s | PASS | `evidence/workflows/prisma-generate.log` |
| Build | `pnpm build` | `0` | 26.1s | PASS | `evidence/workflows/build-2.log` |
| Typecheck | `pnpm typecheck` | `0` | 10.8s | PASS | `evidence/workflows/typecheck-2.log` |
| API unit | `pnpm --filter @dineflow/api test` | `0` | 5.2s | **9 files / 58/58 PASS** | `evidence/workflows/api-unit-2.log` |
| Guest unit | `pnpm --filter @dineflow/guest test` | `0` | 16.4s | **9 files / 90/90 PASS** | `evidence/workflows/guest-unit-2.log` |
| Operations unit | `pnpm --filter @dineflow/operations test` | `0` | 7.2s | **6 files / 41/41 PASS** | `evidence/workflows/ops-unit-2.log` |
| API integration | `node scripts/verification/run-int-tests.mjs` | `0` | 145.5s | **14 files / 113/113 PASS** | `evidence/workflows/api-int-2.log` |

## 3. Browser E2E, Proofs & Reliability

| Suite | Exit | Result | Evidence |
|---|---:|---|---|
| `claim-e2e.mjs` (9 tags) | `0` | **9/9 PASS** (`claim`, `race`, `tabs`, `nolocks`, `lost`, `r04`, `turnover`, `expired`, `widths`) | `evidence/workflows/claim-e2e.log` |
| `nolocks` 20× repeat | `0` | **20/20 PASS, 0/20 FAIL** (5.6s–8.8s per fresh clone) | `evidence/nolocks-20x.jsonl` |
| Adapted `3-scenario.mjs` (`T1`–`T8`) | `0` | **8/8 PASS** | `evidence/workflows/scenario-T1..T8.log` |
| `preflight-proof.mjs` | `0` | **10/10 PASS**, 0 leaks | `evidence/workflows/preflight-proof.log` |
| `pg-activity-proof.mjs` | `0` | `sameTransaction: 1`, `separateConnection: 3`, `sameTransactionAfterRefresh: 3` | `evidence/workflows/pg-activity-proof.log` |
| `p1-probe.mjs` (run 1) | `1` | Script typo (`kt.order_id` instead of joining `order_items`) — preserved honestly | `evidence/workflows/p1-probe.log` |
| `p1-probe.mjs` (run 2) | `0` | PASS — confirmed Priority 1 strand & Challenge #4 parity | `evidence/workflows/p1-probe-2.log` |

## 4. Guest Regression Diff Review (Challenge #8)
- `GuestOrderRetry.test.tsx`: Only changes `beforeEach` from `unauthenticated()` to `guestSession('s1', 'PROVISIONAL')` so legacy initial-order retry semantics remain tested while `Start Ordering` covers unauthenticated entry.
- `GuestOrderSettlement.test.tsx`: Same `PROVISIONAL` setup in `initialLost`/`startSlowFirstOrder`, plus explicitly seeds the `UNKNOWN INITIAL` submission state to keep testing "still confirms the order when the phone can no longer be signed back in."
- `GuestCartPrivacy.test.tsx`: Replaces `submitFirstOrder()` helper with `startOrdering()`, preserving assertions that slow pre-sign-in answers do not wipe cart/CSRF and that lost credentials clear the cart.

## 5. Not Run / Deferred
- Base negative control (`guest-claim.int.test.ts` on unpatched `a30c4a6`): NOT_RUN in this review (author package reports 26/28 fail; 865/865 author index hashes verified).
- Physical phone scan/print tests, full M1/M2 gates, and `RAM-UPG-F01` load repeats: NOT_RUN (scheduled for M3G / separate physical checks).
