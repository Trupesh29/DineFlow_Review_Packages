# Final command ledger

All commands below ran sequentially with exit 0 on application/test SHA `90210fbeebe683865931c1b26960edf82fb1b00c`. Exact start times, durations and raw outputs are in `evidence/final-ledger.json` and `evidence/01-` through `13-*.log`.

| # | Command | Result | Run ID or test count |
| --- | --- | --- | --- |
| 1 | `pnpm typecheck` | PASS | 7 of 8 workspace projects |
| 2 | `pnpm lint` | PASS | zero ESLint errors |
| 3 | `pnpm test` | PASS | 36/36 unit/component |
| 4 | `pnpm test:dev-config` | PASS | 7/7 |
| 5 | `node --test scripts/verification/harness-safety.test.mjs` | PASS | 13/13 |
| 6 | `pnpm build` | PASS | all app/package builds |
| 7 | `pnpm test:int` | PASS | 9 files, 56/56 PostgreSQL integration |
| 8 | `node scripts/verification/run-int-tests-altorder.mjs` | PASS | 9 files, 56/56; `20261217T102133Z-336da458` |
| 9 | `node scripts/verification/verify-m2f-upgrade.mjs` | PASS | `20261217T102300Z-737d97e3` |
| 10 | `pnpm verify:m2f:ramanam` | PASS | 4/4 browser; `20261217T102324Z-20029f05` |
| 11 | `pnpm verify:m2d:ramanam` | PASS | 1/1 browser; `20261217T102400Z-8d1c7234` |
| 12 | `pnpm verify:m2e:ramanam` | PASS | 1/1 browser; `20261217T102422Z-75ac86fa` |
| 13 | `pnpm verify:m1` | PASS | Stages 1, 2, 3, 4, 5/6, 7; `20261217T102451Z-c9570da5` |

M1 used Node 24.24.0 Alpine for clean frozen install/build/test and host Node 24.13.1 for the remaining checks. Stage 5/6 passed genuine two-client proxied IP isolation, HTTP/HTTPS browser tests, and default-deny paths. Stage 7 passed M1A unit 4/4, PostgreSQL integration 3/3, realtime browser 1/1, and restart persistence. All M1 stage statuses and cleanup are PASS in `evidence/final-m1-manifest.json`.

**Preserved failures and triage:** At previous checkpoint `c526671`, the first M2D run `20261217T095532Z-bf4255c4` failed because a serving-list mutation remained pending with two disabled buttons. Its API log recorded only two completed serve POSTs; it did not record a failed third POST. Cleanup passed. A diagnostic rerun `20261217T095742Z-809570ca` and a plain rerun `20261217T095832Z-6ba8d2de` both passed with 5/5 tasks served. The final SHA's M2D run passed again. The prior M2E failure `20261217T083759Z-364ffe6d` is documented in [Browser and privacy proof](BROWSER_AND_PRIVACY_PROOF.md). Neither failure was erased or counted as a passing first attempt.

Nonblocking output warnings: pg 8 reports deprecated overlapping `client.query()` use in some tests; Vite reports an operations bundle above 500 kB; Playwright notes `NO_COLOR` versus `FORCE_COLOR`. The required commands exited 0, and these warnings did not bypass assertions.
