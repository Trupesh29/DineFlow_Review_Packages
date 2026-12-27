# M2F Final Independent Acceptance Report

## Verdict

**M2F CONDITIONAL — Specific reproducible material defects and essential verification gaps remain.**

F04 and F05 are not closed. The delayed close-response race is reproducible in the live Ramanam browser flow. The test-level M1A ownership guard accepts a forged proof. Fresh full M1 and full integration regressions also did not complete successfully on the current checkpoint.

## Checkpoint

- Application, tests and harness under review: `b51d657526fa02198cdfe194fee37638aba5ebcc`.
- Current evidence/documentation checkpoint at execution: `efed3255781a48756105a2f8714785ba6f578c63`.
- The `b51d657..efed325` diff contains the correction report package only. Application source, tests, harness, migrations and dependency manifests did not change across that interval.
- This review ran on `feat/m2f-exceptions-closure`. It did not modify application source, push remotely, invoke hosted CI or create a tag.

## Independently verified corrections

- **F01 / A04:** The current M2F integration file passed 5/5 in the alternative-order run. It exercises Manager closure rejection with OPEN and ACKNOWLEDGED WATER requests and a concurrent request/closure race. Source inspection confirms both closure and guest request creation lock the dining-session row, and the unpaid branch rejects unresolved requests with `OPEN_OPERATIONS_REMAIN`. The test asserts rejection and persisted session state. It does not record a transaction-commit trace or assert every requested audit, outbox, credential and financial snapshot, so that broader atomicity checklist remains partial.
- **F02 / A03 positive path:** The committed M2F Ramanam browser workflow passed. An independent browser probe also closed T3 as `UNPAID_EXCEPTION`, displayed the historical obligation in Manager Cashier UI, settled ₹136.50 and issued an effective receipt. The row-level evidence shows the bill, its current revision, the payment and receipt refer to the same bill; the payment refers to that current revision and the receipt refers to that payment. The dedicated historical UI capture is [here](screenshots/historical-unpaid-manager-ui-20261216T144804Z-f864f630.png).
- **M2E preservation:** Fresh M2E Ramanam browser verification passed with three settled bills, three effective payments and receipts, zero closed sessions and three OCCUPIED tables. T1 CASH and T2 UPI_EXTERNAL details are in the manifest. The committed scenario also exercised T3 CARD_EXTERNAL and seven viewport sizes.
- **M2F workflow:** Fresh Ramanam browser verification passed with one SETTLED closure at ₹84.00, one NO_CHARGE closure at ₹0, and one UNPAID_EXCEPTION historical settlement at ₹136.50. The manifest records two current revisions, two effective payments and receipts, one reversed payment/receipt and one failed payment.
- **M1A Stage 7:** The standalone command passed at the current SHA and cleaned its run-owned database and processes. The full M1 command did not pass.
- **Populated migration upgrade:** The M2E populated-database to M2F upgrade and composite-FK checks passed on a run-owned database.

## Material blockers

### F04 / V03 — stale close response overwrites a newer table state

Run `20261216T144804Z-f864f630` completed a real settled Ramanam visit on T1. The first close request correctly returned `409 STALE_VERSION`; after floor refresh, the safe retry succeeded with `expectedVersion: 2`, `sessionVersion: 3` and `tableVersion: 3`. A second Waiter workspace cleaned T1 and opened Family B. The database and a refreshed floor response showed Family B OPEN, T1 OCCUPIED at table version 5, with a new session at version 1.

The delayed Family A close response then changed the first Waiter's cached T1 to CLEANING, cleared its active session and reported zero occupied tables while keeping the newer table version 5. A held subsequent GET exposed that incorrect state before the next GET restored OCCUPIED. This violates entity-consistent monotonic reconciliation and can present a clean-table action while a new visit is active.

Source: [WaiterFloorPanel.tsx](../../../apps/operations/src/features/waiter-floor/WaiterFloorPanel.tsx), lines 163–165. The handler unconditionally writes CLEANING and `activeSession: null`, then combines that older response with `Math.max(t.version, res.tableVersion)`.

Required correction: apply the close state only when the cached table is not newer than the response and the response still refers to the same closing session. If the cache contains a newer table version or a different active-session identity, preserve the newer entity and refetch without applying the stale state.

### F05 / M1A — integration guard accepts forged ownership context

Run `20261216T150104Z-3499a43e` used one run-owned disposable M1A database and two negative cases. First, the marker had a foreign run ID and fabricated 64-hex proof while both `DINEFLOW_RUN_ID` and `DINEFLOW_M1A_OWNED_DB` were absent. The test passed 3/3. Second, the marker used the current run ID and correct database name but a fabricated proof, while both environment variables matched. The test again passed 3/3. The real proof was restored before registry cleanup; cleanup succeeded.

Source: [test-records.int.test.ts](../../../engineering/spikes/m1a/apps/api-test/src/test-records.int.test.ts), lines 20–52. The run/database variables are optional, and the marker proof is checked only for 64-hex format. It is not compared with the current run's proof.

Required correction: require the run ID and owned database name, verify the connected database and marker run/database values, and compare the marker proof against a current-run secret or expected proof delivered by the provisioning harness. Keep the secret out of evidence.

## Required verification gaps

- The fresh complete `pnpm verify:m1` command on `efed325` ended FAIL in Node 24.24.0 Stage 2 after the clean install stayed at 516/517 packages for over 30 minutes. It did not reach host regression, database, HTTP/HTTPS browser or Stage 7 in that run. Its manifest records successful cleanup. A prior full PASS exists at `b51d657`; current application/test/harness files are unchanged, but it does not replace the failed fresh run.
- `pnpm test:int` ended with an M2A 30-second `beforeAll` timeout. Seven of eight files passed; 41 tests passed and five were skipped. The alternative-order run ended with one M2B test timing out at five seconds after the M2F 5/5 file and M2E/M2D/M2C files passed. Preserve the prior M2B acceptance; no M2B application regression was demonstrated.
- F03's committed browser case captures an actual pre-cancellation GET body and replays it after reconciliation. It does not hold and later release the original in-flight browser request. `kitchenTaskVersion` progression was not independently recorded across every projection.
- The new M2F integration case observes `guest.revoked`, an old `/guest/bill` 401 and Family B isolation. Revoked reconnect, receipt/private route variants, old bootstrap/promotion credentials and frontend private-cache removal remain incomplete from the previous A10 scope.
- The requested injected failure after an unpaid revision insert but before session closure was not independently exercised at this checkpoint. Prior receipt, outbox and mandatory-audit rollback evidence remains applicable to its original scope.
- Representative 390px screenshots exist. This audit did not independently exercise every requested waiter, kitchen and historical-settlement action at 390px or interaction at 320px.

## Previously accepted findings

A01, A02, A05, A06, A07 and A08 remain accepted within their prior verified scope. The M2E baseline and historical findings remain preserved. A09 and A10 remain partial as documented above; no earlier evidence was removed or reinterpreted.

## Evidence and freeze status

Detailed run attribution, financial rows, guard behavior, cleanup and raw logs are linked from [README.md](README.md). No M2F foundation freeze or `m2f-verified` tag is authorized by this conditional verdict.
