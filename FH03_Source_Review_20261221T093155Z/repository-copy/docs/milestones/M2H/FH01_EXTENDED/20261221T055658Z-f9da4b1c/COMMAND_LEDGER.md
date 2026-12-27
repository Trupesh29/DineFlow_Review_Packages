# Extended F-H01 command and exit ledger

All commands ran in `F:\DineFlow`, branch `feat/m2f-exceptions-closure`. Docker actions used authorized local access. Run-specific details and exact timestamps are in the JSON files named below.

| Command or action | Exit / result | Evidence |
|---|---|---|
| Git/source/preflight and protected baseline | HEAD `f20c5e9`; candidate ancestor; F-H02 source hashes unchanged; C/D/F storage above 8/5/10 GB; 89 protected tables, four catalogs, 120 historical files, eight tags; all three PostgreSQL containers healthy and zero restarts. Initial unprivileged Docker snapshot was denied, then authorized capture PASS. | `source-provenance.json`, `preflight-evidence-integrity.json`, `resource-before.json`, `schema-before.json`, `disk-before.json`, `docker-health-before.txt` |
| `pnpm --filter @dineflow/api build` and `pnpm typecheck` before load | Both exit 0. | Command output; final retained static logs below |
| Disposable Nginx observability probe `node probe-observability.mjs` | Exit 0, control 200/304, premature close, controlled upstream-unavailable 502; proxy/backend request IDs matched; cleanup PASS. | `proxy-probes/20261221T060351Z-8713a088/` |
| `node probe-env.mjs` | Exit 0, owned Ramanam API/proxy 200, real lifecycle and health logs, cleanup PASS. | `environment-probe.json`, child `20261221T060457Z-569913bf` |
| `node run-experiment.mjs A` first launch | Exit 1 before browser load due quoted Playwright output path; owned cleanup PASS. Preserved, then launcher corrected. | `experiment-A-launch-failure.json`, child `20261221T060909Z-5878a9a7/reliability-playwright.log` |
| `node run-experiment.mjs A` corrected | Exit 0; `20261221T061039Z-9343f5dd`; 06:10:39–06:21:42Z; full T1 and 40 sustained polling intervals; zero 5xx, cleanup PASS. | `experiment-A-summary.json`, `analysis-20261221T061039Z-9343f5dd.json` |
| `node run-experiment.mjs B` | Exit 0; sequential `20261221T062201Z-bc3e7699`, `20261221T062558Z-ca99aae2`, `20261221T063004Z-6a9bbbeb`; 06:22:01–06:33:21Z; reused ports, final T1 PASS, zero post-listener 5xx, all three cleanups PASS. | `experiment-B-summary.json`, three `analysis-*.json` files |
| `node run-experiment.mjs C` | Exit 0; `20261221T063343Z-204ddbf9`; 06:33:43–06:45:11Z; full T1, idle/reload/resume, zero 5xx, cleanup PASS. | `experiment-C-summary.json`, `analysis-20261221T063343Z-204ddbf9.json`, `slowest-correlated-observation.json` |
| `pnpm build`; final API build; `pnpm typecheck`; `pnpm lint`; focused actor/proxy/coverage controls | All exit 0; focused 8/8 PASS. The final API build, typecheck and lint followed the last lifecycle observation change. | `build.log` and exit; `api-build-final2.log` and exit; `typecheck-final2.log` and exit; `lint-final2.log` and exit; `focused-tests-final.log` and exit |
| Local verification lifecycle control and direct redaction control | Both exit 0; three server/middleware arrivals, 200/304 finishes, one premature close, no sensitive path retained. | `lifecycle-control.json`, `lifecycle-control.log`, `redaction-control.log` |
| New-window log redaction and Docker event filtering | Exit 0; original and retained bytes/SHA recorded; raw sensitive URL markers absent from new run logs. | `window-log-sanitization.json`, `docker-event-sanitization.json` |
| Final protected resource and schema capture/reconciliation | Exit 0, `passed=true`, `diffs=[]`; no newly owned resource remains. | `resource-after.json`, `schema-after.json`, `resource-reconciliation.json`, `docker-health-after.txt` |
| Prior index revalidation | Exit 0: independent 111/111 matches; prior correction index 80 unchanged live paths, four expected authorized source deltas, zero unexpected evidence changes. | `prior-index-revalidation.json` |
| One full committed default `pnpm verify:m2` | **NOT RUN.** F-H01 had no demonstrated cause or justified correction; no corrected commit was made. | `FINAL_EXTENDED_REPORT.md`, `FINDINGS_MATRIX.md` |

The load window was 36 minutes 10 seconds, under the authorized 60-minute limit. There was no fourth diagnostic block or repeated full acceptance run.
