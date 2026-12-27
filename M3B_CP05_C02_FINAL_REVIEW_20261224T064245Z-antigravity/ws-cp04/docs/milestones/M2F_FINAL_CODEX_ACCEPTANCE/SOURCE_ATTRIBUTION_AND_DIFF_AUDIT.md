# Source Attribution and Diff Audit

## Checkpoint resolution

| Item | Verified value |
|---|---|
| Branch | `feat/m2f-exceptions-closure` |
| Tested source/test/harness checkpoint | `8dd3d9f237680d616bf07681e9dcc2dda494a7e2` |
| Evidence commit / HEAD | `d67bb90e2873f83fab16e85ad02035431e10b286` |
| Parent of evidence commit | `8dd3d9f237680d616bf07681e9dcc2dda494a7e2` |
| Current worktree | No tracked changes; unrelated user PDF and older run folders remain untracked and untouched |
| M2F final tag | None created by this review |

Existing annotated tag targets were read and left unchanged: `m1-foundation-verified` → `6fea9d5e71eb1c3b348e765544a32836a7f35d9e`; `m2b-verified` → `4814721a135a618fd0ff2e1e2066804fd9c5f3fc`; `m2c-verified` → `b5f3fd73618dd7c5d27e1aee6d29f6cd6d02597c`; `m2d-verified` → `ca21679b778e5d7c023dc20e9fc489c93efd31b9`; `m2e-verified` → `cd5ba1a3816d53c452b88ef05b960cc1f9656fdb`; `r03-verified` → `df56bec5a9f49ccd086b772e6ed2e4e7fff35577`. No `m2f-verified` tag exists.

The source checkpoint is an ancestor of the evidence HEAD. `git diff --name-status 8dd3d9f..d67bb90` consists only of new `docs/milestones/M2F_F04_F05_CORRECTION/` reports/screenshots; no tracked app, test, migration or harness path changed after the source checkpoint.

The full IDs resolve to the supplied abbreviated references. The baseline `ba48084077f5f9466081cfc3d208e333bae0ed62` is the prior Codex evidence; `8e769c0eac454c4da53d42b1bc7f9574a8aaa012` is the reported regression-update checkpoint. The evidence commit after `8dd3d9f` adds correction reports, screenshots and workflow evidence only; the source checkpoint remains exactly attributable.

## Correction history and ledger discrepancy

The implementation ledger described `8dd3d9f` as only a runner expectation change and said the E2E file was unchanged from `8e769c0`. The actual path diff is two modified files:

| Commit | Full SHA | Actual change |
|---|---|---|
| F05 guard | `245ddbd77191e82b7ba7a00e3d1239a2efb39ced` | Requires current-run expected ownership proof and identity before M1A integration writes. |
| F04 UI | `8d00eac0c581fbd27ad767f1693ea9b38c7c75aa` | Reconciles close and mark-clean responses against current table version and active-session identity. |
| Regression tests | `8e769c0eac454c4da53d42b1bc7f9574a8aaa012` | Adds F04 two-workspace E2E, F02 rollback fault injection, A10 reconnect cases and bounded M2A/M2B timeouts. |
| Browser fix 1 | `9bfd89c232909493ef15f5b4fd654cf2249e3f13` | E2E clicks Live floor/T1 before capturing a genuine in-flight orders read. |
| Browser fix 2 | `55af4524801f701eb997072fd955bccd89225ce4` | T2→T1 reselection triggers the actual background `GET /staff/orders*` required by the route barrier. This resolves the non-SHA `task-3566` reference. |
| Final harness expectation | `8dd3d9f237680d616bf07681e9dcc2dda494a7e2` | Changes expected `no_charge_closed_sessions` from 1 to 2 because committed F04 test now closes T4 as a second real NO_CHARGE session. |

`git diff 8e769c0..8dd3d9f` confirms the E2E file and `verify-m2f-ramanam.mjs` both changed. The E2E diff adds the T2→T1 reselection before waiting on the background request and makes the route wait for a real GET. The runner diff only changes the no-charge count. No evidence supports the previous claim that only the runner changed.

The passing final M2F run `20261216T180902Z-66df75a4` executed both browser tests on this source. Its second no-charge closure is real T4 activity from the two-workspace test; the independent probe separately used T4/T5 in its own disposable DB. Both are distinct from T2 and are cleaned with their run database.

## Wider path-level diff from prior Codex finding

`git diff --stat ba480840..8dd3d9f` reports nine paths: billing M2F integration tests, M2A/M2B timeout changes, F04 waiter-floor UI, M1A ownership test, M1 harness safety tests and runner, M2F Ramanam runner, and the M2F E2E test. Historical migrations, business policies and dependency versions were not changed by this correction set. The fresh build/typecheck/lint/unit checks passed on the final evidence checkpoint.

The earlier M1A forged-context run `20261216T150104Z-3499a43e` remains preserved as a demonstrated failure of the old guard; it is not reclassified. The original F04 independent T1 run `20261216T144804Z-f864f630` remains evidence of the old stale-state defect and is not overwritten. Current F04 evidence is separately attributed to `20261216T194353Z-7480b5dc`.

The supplied correction package exists at `docs/milestones/M2F_F04_F05_CORRECTION/`. No `M2F_F04_F05_FINAL_CORRECTION_V2` package was found; no missing package was inferred as a pass.

## Test-strength review

The final 1→2 no-charge expected-count change is consistent with the independently observed T4 `NO_CHARGE` close and existing T2 no-charge close. The test still asserts T1 `8400`, T2 `0`, T3 `13650`, two current revisions, two effective payments/receipts and reversal/failure history. I found no changed assertion in this correction sequence that turns a required check into a skip or removes an assertion. The E2E trigger fix increases realism: it navigates to the live floor and performs a selection transition that actually launches the target request.

The permanent safety suite ran as `node --test scripts/verification/harness-safety.test.mjs`, reporting 13/13 top-level tests passed, zero skipped. The correction ledger's phrase “test 15” refers to a nested TAP label/subcase name in the output, not the number of top-level tests. It is not 15 tests; the run summary is 13/13.

## Attribution limits

Every new audit command in this package ran with tracked source at the exact HEAD `d67bb90e2873f83fab16e85ad02035431e10b286`, whose parent is the source checkpoint above. No `git diff` of tracked files appeared during the run sequence. Audit-only probe scripts are under this package's `probes/` directory and are not counted as candidate tests. Detailed statuses and run IDs are in [REGRESSION_LEDGER.md](REGRESSION_LEDGER.md).
