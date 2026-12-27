# M2F Final Independent Acceptance Report

## Verdict

**M2F CONDITIONAL — SPECIFIC DEFECTS OR ESSENTIAL VERIFICATION GAPS REMAIN.**

The candidate changes that addressed F05 and F04 are independently supported: the M1A ownership guard rejects forged context before integration writes, and a real post-commit close response cannot overwrite either a subsequently AVAILABLE table or a newer Family B visit in the tested browser paths. The revised F03 test also obtains and holds a genuine in-flight orders GET. The M2F Ramanam workflow passes and its persisted financial aggregates match the intended outcomes.

M2F is not ready for a foundation freeze because the required standard integration order and complete M1 workflow did not pass, and material acceptance rows remain only partially evidenced. The failures below are real verification failures; they do not by themselves establish an application defect.

## Exact candidate and attribution

- Branch: `feat/m2f-exceptions-closure`
- Tested tracked source/test/harness checkpoint: `8dd3d9f237680d616bf07681e9dcc2dda494a7e2`
- Evidence checkpoint: `d67bb90e2873f83fab16e85ad02035431e10b286` (docs/evidence only after the source checkpoint)
- Review working tree: no tracked modifications; only untracked evidence and pre-existing user files were present.

The provenance mismatch is resolved in [SOURCE_ATTRIBUTION_AND_DIFF_AUDIT.md](SOURCE_ATTRIBUTION_AND_DIFF_AUDIT.md). In particular, two E2E changes did occur between `8e769c0` and `8dd3d9f`, and the reported `task-3566` resolves to commit `55af4524801f701eb997072fd955bccd89225ce4`, not a SHA.

## Material unresolved gates

1. `pnpm test:int` failed in run `20261216T174713Z-d042c949`: 45/46 tests passed; the M2D queued post-revocation delivery test timed out waiting for `staff.revoked` at `m2d.int.test.ts:1032`. The same M2D file passed 4/4 in the alternate order, so this is order-sensitive and unresolved.
2. `node scripts/verification/run-int-tests-altorder.mjs` failed in run `20261216T175457Z-d3961eaf`: M2F 5/5, M2E 5/5, M2D 4/4, M2C 5/5, and M2B 6/6 passed; M2A's Ramanam idempotent seed test timed out at 30 seconds (`m2a.int.test.ts:337`).
3. The complete `pnpm verify:m1` run `20261216T181202Z-578b6045` exited 1 in Stage 3. Its clean Node `v24.24.0-alpine` Stage 2 completed; Stage 3 then had three integration failures: M2A `beforeAll` 60-second timeout, M1C auth `beforeAll` 30-second timeout, and M2E concurrency test 45-second timeout. Cleanup was reported successful and the run-owned database was absent afterward.
4. F01's concurrent service-request/closure test is an uncontrolled `Promise.all` race and does not establish both requested transaction orderings or compare all scoped side-effect rows. F02 injects a real post-revision transaction fault and verifies core rollback rows, but does not compare the full table/session, credential, audit/outbox, payment/receipt, and event-delivery state.
5. A10's API tests cover important revocation, reconnect, promotion and Family B cases. Actual browser-side removal of private query/store/cart state after revocation, plus reload/back/reconnect behavior, was not independently executed.

`pnpm verify:m2d:ramanam` also failed twice before browser execution because the runner could not ready its HTTP stack at `127.0.0.1:8080` (runs `20261216T191623Z-22343134` and `20261216T192703Z-1b473249`). Its runner suppresses the API startup output, so the cause is not determined. M2D API integration coverage did pass in the alternate-order run.

## Prior findings and changed-path disposition

- **F05: independently closed** for the ownership guard, actual connection identity, fail-closed probes and ownership-aware cleanup; details in [OWNERSHIP_AND_RESOURCE_SAFETY.md](OWNERSHIP_AND_RESOURCE_SAFETY.md).
- **F04/V03: independently closed** for stale successful close responses over AVAILABLE and newer OCCUPIED visits, including the original stale-state class; the independent probe held the post-callback refetch and inspected the intermediate UI.
- **F03/V05: corrected-path scenario passes** on a real held pre-cancellation orders response. Broader kitchen-task-version projection and reconnection coverage remains partial.
- **F01/A04 and F02/A03/A09: partial**, for the transactional matrix gaps above; existing test cases passed when executed.
- **A01, A02, A05, A06, A07 and A08:** preserved as accepted only within the scopes recorded in the preceding independent closure report. No material regression was demonstrated.
- **A10:** partial; prior accepted boundaries are preserved, but browser cache-clearing proof is absent.
- **F03's previously accepted conditional deferral:** the newly corrected in-flight orders-read test now passes its defined V05 case. This does not broaden its result into untested projection/version cases.

## Financial and operational result

Fresh `pnpm verify:m2e:ramanam` run `20261216T180520Z-23247482` passed with three settled bills, current revisions, effective payments and receipts; zero closed sessions and three occupied tables. T1 is 74,550 paise (subtotal 71,000; CGST/SGST 1,775 each; cash tender 80,000; change 5,450). T2 UPI is 17,850 paise; the browser scenario also settles T3 CARD at 17,850 paise.

Fresh `pnpm verify:m2f:ramanam` run `20261216T180902Z-66df75a4` passed both Playwright tests and database assertions: T1 settled at 8,400 paise; T2 no-charge at zero; T3 historical unpaid exception settled at 13,650 paise; total effective collection 22,050 paise. The two no-charge closures are T2 and the distinct F04 T4 close. The extra count follows the real test action, not a substituted or weakened assertion.

## Resource safety

The full post-probe inventory at `2026-12-16T19:50:16.046Z` matched the pre-mutation inventory for all database lists and protected table fingerprints, volumes and networks. The same four container identities remained; only their displayed running-time strings advanced. Historical disposable databases were preserved. The F04 probe manifest records cleanup of its two processes, owned Nginx container, network and database. No unexplained resource or database difference was observed.

## Required next step

Stabilize the measured M1C/M2A/M2E integration timeouts and the M2D event wait/startup diagnostics, then rerun the standard and alternate integration orders and full `pnpm verify:m1`. Add deterministic transaction-order and full rollback-state assertions, and execute a browser revocation test that proves private client state is cleared. No application change was made in this acceptance pass.

No freeze, tag, push, hosted CI or M2G work was performed.
