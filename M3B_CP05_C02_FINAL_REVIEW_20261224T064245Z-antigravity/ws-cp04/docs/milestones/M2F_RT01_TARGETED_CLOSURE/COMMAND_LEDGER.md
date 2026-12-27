# Verification Command Ledger (Immutable SHA `cc690527704acbe8f393d636a50b92e90abab09c`)

All checks below ran sequentially on `feat/m2f-exceptions-closure` commit `cc690527704acbe8f393d636a50b92e90abab09c` with `DINEFLOW_DATASET=ramanam` and zero skipped or relaxed assertions.

| # | Command / Suite | Run ID / Evidence | Result | Key Metrics Observed |
|---|---|---|---|---|
| 1 | `pnpm typecheck` | Local batch A (`12:05:27Z+05:30`) | **PASS (exit 0)** | All 7/8 workspace projects cleanly typechecked |
| 2 | `pnpm lint` | Local batch A (`12:05:50Z+05:30`) | **PASS (exit 0)** | `eslint apps packages` zero errors/warnings |
| 3 | `pnpm test` | Local batch A (`12:06:11Z+05:30`) | **PASS (exit 0)** | `apps/api`: 7 files, 34/34; `apps/guest`: 1/1; `apps/operations`: 1/1 (36/36 total) |
| 4 | `pnpm test:dev-config` | Local batch A (`12:06:25Z+05:30`) | **PASS (exit 0)** | 7/7 development config & proxy tests passed |
| 5 | `node --test scripts/verification/harness-safety.test.mjs` | Local batch A (`12:06:26Z+05:30`) | **PASS (exit 0)** | 13/13 harness safety & F05 ownership guard tests passed |
| 6 | `pnpm build` | Local batch A (`12:09:26Z+05:30`) | **PASS (exit 0)** | `@dineflow/contracts`, `api-client`, `ui`, `api`, `guest`, `operations` built cleanly |
| 7 | `pnpm test:int` | Owned disposable DB on 5435 | **PASS (exit 0)** | 9/9 test files, **50/50** PostgreSQL integration tests passed (standard order) |
| 8 | `node scripts/verification/run-int-tests-altorder.mjs` | `20261217T064132Z-d8d64ced` | **PASS (exit 0)** | 9/9 test files, **50/50** PostgreSQL integration tests passed (reverse order, cleanup `ok: true`) |
| 9 | `node scripts/verification/verify-m2f-upgrade.mjs` | `20261217T064256Z-5c17da1a` | **PASS (exit 0)** | M2E populated schema upgraded to M2F; cross-bill FK rejected; cleanup `ok: true` |
| 10 | `pnpm verify:m2f:ramanam` | `20261217T064332Z-df733c68` | **PASS (exit 0)** | 4/4 Playwright E2E specs passed (27.4s); T1=`8400`, T2=`0`, T3=`13650`, T6=`8400`, 3 effective receipts, cleanup `ok: true` |
| 11 | `pnpm verify:m2d:ramanam` | `20261217T064411Z-d3ab4f5b` | **PASS (exit 0)** | 1/1 Playwright E2E passed (10.5s); T1=`74550`, T2=`17850`, cleanup `ok: true` |
| 12 | `pnpm verify:m2e:ramanam` | `20261217T064432Z-c98e877e` | **PASS (exit 0)** | 1/1 Playwright E2E passed (18.0s); `t1_t2_collected_minor="92400"`, 3 settled bills/receipts, cleanup `ok: true` |
| 13 | `pnpm verify:m1` | `20261217T064501Z-fa736320` | **PASS (exit 0)** | Stages 1, 2 (Node 24.24.0 Alpine clean frozen install/build/test), 3 (host + 50/50 int + 13/13 safety), 4 (DB/seed/503), 5 & 6 (HTTP/HTTPS Nginx + 3 Playwright E2E specs), 7 (M1A 4/4 unit, 3/3 int, 1/1 WS E2E); cleanup `ok: true` |
