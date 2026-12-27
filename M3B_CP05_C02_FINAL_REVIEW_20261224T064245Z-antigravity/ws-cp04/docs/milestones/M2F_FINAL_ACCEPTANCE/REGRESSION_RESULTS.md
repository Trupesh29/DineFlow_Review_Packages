# Regression results

All fresh commands used application/test HEAD `775a525402915b85fab1b1454509f747c7dbfbf2`. The policy source change was committed at `ab48a81` and the final fixture adjustment at `775a525`. Audit probes and reports are separate from application source.

| Command | Result |
| --- | --- |
| `pnpm typecheck`, `pnpm lint`, `pnpm build` | PASS |
| `pnpm test` | PASS, 36/36 |
| `pnpm test:dev-config` | PASS, 7/7 |
| `node --test scripts/verification/harness-safety.test.mjs` | PASS, 11/11 with authorized Docker. First unprivileged attempt failed one Docker access test. |
| `pnpm test:int` | FAIL, 3/8 files passed, 16 passed, 1 failed, 28 skipped. Hook and test timeouts. The M2F file passed. |
| `node scripts/verification/run-int-tests-altorder.mjs` | FAIL, run `20261216T090241Z-8bd83260`. Actual execution reached M2F, M2E, M2D and M2C. M2C timed out with 4/5 passing. Later suites did not run. |
| `pnpm verify:m1` | FAIL, run `20261216T092051Z-50f3fde7`. Node 24.24.0 started. The clean install stalled at 514/517 during pnpm fetch. After several minutes without progress and inspection of waiting Windows filesystem RPC threads, the run-owned container was stopped. The harness recorded failure and cleanup. |
| `pnpm verify:m1 --skip-node24` | FAIL, run `20261216T100442Z-2df4ee1a`. Host typecheck, lint, build, unit tests and safety passed. Integration failed with 6/8 files failing, 12 passed, 1 failed, 32 skipped. This is not a full M1 pass. |
| `pnpm verify:m1 --stage 4` | PASS, `20261216T101901Z-e176766b`. Disposable migration, seed guard, restart, spoof rejection and 503 checks passed. |
| `pnpm verify:m1 --stage 5` | FAIL, `20261216T102131Z-39cb38b8`. Auth and responsive passed. Foundation browser navigation timed out with `net::ERR_ABORTED`. |
| `pnpm verify:m1 --stage 7` | PASS, `20261216T102530Z-c8fee6f9`. M1A 4/4 unit, 3/3 integration, realtime browser and restart persistence passed. See the resource safety qualification below. |

The supported stage runs are independent executions after the full command stopped. The stage-only manifests omit Git SHA because preflight was skipped. HEAD remained unchanged throughout.

## Earlier attributable evidence

The correction report records 45/45 in both orders and full M1 pass `20261216T075617Z-3d85ebd3` at the earlier corrected checkpoint. These results do not establish a full pass at the final source. The M2 browser manifest `20261216T081227Z-c7564385` failed on an operations login navigation with `net::ERR_ABORTED`. The subsequent `20261216T081529Z-06fe5a0e` passed. Neither manifest records a Git SHA, so attribution rests on the correction documentation and commit history.

## Resource safety qualification

Stage 7 calls the M1A integration test before provisioning its owned database. With no explicit `DATABASE_URL`, the test falls back to `dineflow_m1a_spike`. Its passing test creates a new record and deletes that record by its returned ID. This ran against the persistent target, producing a transient write. No historical record deletion is shown by the test source. The before inventory did not fingerprint `test_records`, so unchanged historical rows cannot be independently established from that snapshot. Stage 7 should provision and verify an owned database before running integration, and pass its URL explicitly to the test. No migration, reset, drop or reseed of the persistent database was performed.

The final inventory comparison is recorded with the resource evidence. Selected logs have the demo password redacted.

## Additional executions

- M1 stage 5 retry 20261216T104827Z-7623cc1b: all three HTTP browser tests passed. TLS certificate setup stalled in the run-owned nginx container during package installation. The container was stopped after the stall and the harness returned 1. HTTPS remains unverified.
- M2E Ramanam runs 20261216T103751Z-46e62897 and 20261216T104450Z-e6b636f9 both exited 1. The test expected two Verify & accept buttons after acceptance and observed three. The original three-table settlement scenario was not established by either run.
- M2F Ramanam run 20261216T084112Z-ca391420 exited 1 on a stale session version at closure. Supplemental workflow evidence is not a replacement for a passing committed command.
- The saved manifests are in evidence/manifests. The focused policy run 20261216T105731Z-b7e8bfc0 completed with successful owned-resource cleanup. It also confirmed historical settlement concurrent with the next family's order.
