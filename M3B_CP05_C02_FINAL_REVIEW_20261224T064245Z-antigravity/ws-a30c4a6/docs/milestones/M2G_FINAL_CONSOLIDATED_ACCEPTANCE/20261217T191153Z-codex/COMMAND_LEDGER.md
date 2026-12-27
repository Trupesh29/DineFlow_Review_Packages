# M2G Final Command Ledger

The accepted executable source SHA was `6a4a8da890d3a818154bc6830bd54cfe97249bd4`. Final browser and database workflows ran sequentially on Ramanam using unique disposable database names. Manifests report cleanup for every completed wrapper.

## Final accepted-source commands

| Command | Run ID / source | Result | Evidence |
|---|---|---|---|
| `pnpm verify:m1` | `20261218T082251Z-c19dfcfb`; source `6a4a8da` | Exit 0. Node 24.24.0 Alpine, host regression, disposable DB, HTTP/HTTPS proxy/browser, M1A compatibility/realtime, cleanup all PASS. Stage 3 included harness safety 13/13, host unit/component 39/39, standard integration 56/56, M1A unit 4/4, M1A integration 3/3, realtime browser 1/1. | `verify-m1-final-5.log`; copied `machine-evidence/m1-manifest.json` |
| `pnpm verify:m2g:ramanam` | `20261218T083600Z-ae57ae37`; source reported in all machine reports | Exit 0; ownership controls 3/3, master 1/1, CP01–CP09 PASS, INV-01–INV-10 PASS, expected/observed financial ledger matches, cleanup PASS. | `master-final-committed.log`; `machine-evidence/manifest.json`, `scenario-results.json`, `financial-ledger.json`, `invariant-matrix.json` |
| `pnpm verify:m2g:responsive` | `20261218T100224Z-dfcdad96`; report source `6a4a8da` | Exit 0; 24/24 role/viewport checks, report contract PASS, no page or unexpected console errors, no HTTP 5xx, cleanup PASS. | `machine-evidence/m2g-responsive-manifest.json`, `responsive-qa-results.json`, `screenshots/` |
| `pnpm verify:m2d:ramanam` | `20261218T095134Z-51cc592f`; accepted source | Exit 0; 1/1 browser lifecycle, exact T1/T2 totals and service-request proof, cleanup PASS. | `machine-evidence/m2d-manifest.json` |
| `pnpm verify:m2e:ramanam` | `20261218T095645Z-559b7afd`; accepted source | Exit 0; 1/1 billing browser flow, 7 viewport checks, exact payment/receipt proof, cleanup PASS. | `machine-evidence/m2e-manifest.json` |
| `pnpm verify:m2f:ramanam` | `20261218T095220Z-15528263`; accepted source | Exit 0; 4/4 exception/recovery/privacy browser tests, exact financial state proof, cleanup PASS. | `machine-evidence/m2f-manifest.json` |
| `node scripts/verification/run-int-tests-altorder.mjs` | `20261218T095829Z-770ad459`; accepted source | Exit 0; 9 files, 56/56 tests, DB ownership proof validated, cleanup PASS. | `machine-evidence/alternate-order-manifest.json`; output observed during the run |
| `node --test scripts/verification/harness-safety.test.mjs` | Final unique-run-ID correction | 13/13 PASS; all probes used unique run IDs and cleanup. | `harness-safety-unique-runs.log`; reproduced inside full M1 |
| M2G report-contract controls | M2G report/runner corrections | 7/7 PASS, including positive report, malformed/missing report, writer, diagnostic and cleanup failure controls. | `all-scenarios-after-sink.log` and saved source test output |
| `node --test scripts/verification/m2g/verify-m2g-ownership.test.mjs` | M2G ownership correction | 3/3 PASS, including a live forged-marker refusal and failure cleanup. The final master wrapper repeated 3/3. | `master-final-committed.log` |

The corrected isolated M2G scenarios T1–T8 passed with cleanup true: `4b0c21be`, `c2776bd5`, `edf2527f`, `a12b0786`, `00c2af2c`, `4002d25a`, `c9f3f764`, `403ac334` (full IDs in `REQUIREMENTS_COVERAGE.md`).

## Reused evidence with bounded impact

- M2F populated-database migration/upgrade run `20261217T153140Z-fe12082c` passed: two pre-existing M2E bills/revision/payment/receipt were preserved; both M2F migrations applied; cross-bill adjustment rejected; same-bill adjustment accepted; cleanup true. The M2G correction diff changes no migration or schema files, so this evidence remains applicable.
- The M2G focused auth 13/13 and M2C seed 5/5 runs remain in `focused-auth-after-rerun.log` and `focused-m2c-120s-diagnostic.log`. The accepted full M1 run then passed the complete integration inventory and all stages.
- Earlier focused realtime 10/10 is preserved in the independent M2G audit. The exact-source reversed integration run additionally passed its realtime file 10/10.

## Preserved failures and diagnostic invocations

- `20261217T201119Z-f3b37969` failed the full M1 gate at the 30-second M2C setup hook after Node 24.24.0 Alpine passed; cleanup true.
- `20261218T045138Z-334a654f` failed the full M1 gate at the M1A safety setup timeout; cleanup true.
- `20261218T053413Z-c2d67581` passed Stage 3 and failed a 25-second Stage 4 API readiness probe; cleanup true.
- The `592b66a` full attempt ended during the local environment reset and produced no final manifest; the read-only inventory found no run-owned database left behind.
- `20261218T081508Z-4fd2b1c7` failed harness safety because the old fixed M1A negative-control run ID collided with the intentionally retained `dineflow_verify_m1a_20261216t151000z_f05real1`. The tests were changed to use a unique `buildRunId()`; final safety 13/13 and the complete M1 gate then passed. The old database was preserved.
- M2G master `20261218T080707Z-5eab68b6` failed because the test selected an unrelated blocked card for the Rasam unblock assertion. The assertion was scoped to the Rasam card; the exact-source master passed.
- M2G master `20261218T080942Z-e514a621` reached CP09 but recorded one proxy 504. Controlled master `20261218T081235Z-c8ab328a` and exact-source master `20261218T083600Z-ae57ae37` passed. The transient 504's root cause remains unproven; the two later runs had no HTTP 5xx.
- First M2D attempt `20261218T095106Z-0e7b2f8e` was denied access to the Docker pipe before provisioning. Its manifest records zero owned resources and cleanup true. The authorized retry `20261218T095134Z-51cc592f` passed.
- A mistaken direct `pnpm --filter @dineflow/api test:int:raw` invocation had no database ownership context: 56 tests skipped, the setup guards rejected the run, and the command exited 1 without provisioning or writing a database. The reviewed `run-int-tests-altorder.mjs` wrapper then passed 56/56. This is retained as an invocation error, not a product pass or a test waiver.

No failed run was relabeled as a pass or removed from its historical evidence directory.
