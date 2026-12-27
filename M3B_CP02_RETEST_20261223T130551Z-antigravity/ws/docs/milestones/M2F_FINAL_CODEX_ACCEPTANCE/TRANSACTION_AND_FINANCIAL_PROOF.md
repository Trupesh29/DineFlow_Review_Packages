# Transaction and Financial Proof

## F01: open service requests and closure

The final M2F integration file includes the named F01 test in `apps/api/src/modules/billing/tests/m2f.int.test.ts`. It creates an OPEN WATER request and verifies an unpaid-exception close is rejected; it repeats with ACKNOWLEDGED WATER. The assertions verify the session remains OPEN, the bill remains DRAFT with no current revision and there are no closure audit rows. The M2F integration file passed 5/5 in alternate-order run `20261216T175457Z-d3961eaf` and ran as part of the attempted full M1 suite.

The NAPKINS creation and unpaid closure use `Promise.all` and inspect the resulting state. If the request wins, the test resolves the request and performs a clean retry; it asserts no unresolved request survives on a CLOSED session. This is useful race coverage, but it does not deterministically force and prove both lock/commit orderings. The snapshots omit table/session version, guest/bootstrap credential, payment/receipt, adjustment, outbox and private-delivery rows. F01/A04 remains partial until both orderings and the requested row set are asserted.

## F02 / A09: late injected transaction failure

The F02 integration test installs a PostgreSQL `BEFORE INSERT ON exception_records` trigger that raises an exception. Source ordering places the immutable payable revision creation earlier in the same unpaid-close transaction and the exception insert before transaction completion. This is the intended late fault point, not an unrelated request validation error. The actual injected failure is observed; the trigger is removed in `finally`.

The test then confirms bill DRAFT, null current revision, zero revisions and OPEN session; after removing the trigger, retry produces one current revision and the expected unpaid closure. The test ran in the passing M2F 5/5 file. It does not snapshot the full table/session versions/status/outcome, guest credential/bootstrap revocation, existing payment/receipt/adjustment, closure audit/outbox rows or queued private-event delivery. F02/A09 is therefore partial even though its core rollback/retry passes.

## Historical recovery and prior accepted scope

The passing M2F test covers a Manager-authorized historical settlement, denies Cashier settlement, and leaves the old physical session closed. The fresh M2F Ramanam workflow asserts one unpaid closed session, two current payable revisions overall, one failed payment, one reversed payment/receipt and two effective payments/receipts. The prior independent historical UI run also verified the bill→current revision→effective payment→receipt links for a ₹136.50 recovery; that focused row-level proof is retained at its original scope and its identifiers are deliberately not duplicated here.

The reviewed code preserves the G05 policy: historical financial recovery does not reopen the physical visit. The targeted changes were in waiter close reconciliation and M1A ownership, not billing settlement policy. No later Family B physical visit was changed by the F04 stale-response probe. Full pending/completed BILL behavior is preserved under earlier accepted findings; no regression was demonstrated.

## Persisted Ramanam financial results

All amounts below are persisted integer minor units (paise) from disposable run databases.

| Boundary/scenario | Persisted evidence |
|---|---|
| M2E T1 | Bill settled; subtotal `71000`; CGST `1775`; SGST `1775`; total/payment `74550`; CASH tender `80000`; change `5450`. |
| M2E T2 | UPI external payment `17850`; bill settled. |
| M2E T3 | CARD external payment `17850`; bill settled in the committed browser flow. |
| M2E aggregate | 3 settled bills, 3 current revisions, 3 effective payments, 3 receipts; 0 closed sessions and 3 occupied tables; total effective collection `110250`. |
| M2F T1 | Settled close, final total `8400`. |
| M2F T2 | NO_CHARGE close, final total `0`. |
| M2F T3 | CLOSED/UNPAID_EXCEPTION, historical settlement `13650`. |
| M2F aggregate | Effective collection `22050`; 1 settled close, 2 no-charge closes (T2 plus the real F04 T4 closure), 1 unpaid close, 2 current revisions, 2 effective payments/receipts, 1 failed payment, 1 reversed payment/receipt, 4 resolved exceptions. |

M2E manifest: [20261216T180520Z-23247482](../../evidence/verification-runs/M2E_RAMANAM/20261216T180520Z-23247482/manifest.json). M2F manifest: [20261216T180902Z-66df75a4](../../evidence/verification-runs/M2F_RAMANAM/20261216T180902Z-66df75a4/manifest.json). Both complete runs passed and their owned DB/process/container cleanup reported success.

## Closure needed for full acceptance

Add deterministic request-wins and closure-wins integration cases, capture before/after snapshots of all scoped lifecycle and financial rows for both F01 rejection and F02 injected failure, assert no outbox/private event from rollback, and prove retry creates exactly one obligation/revision/receipt chain. Run the cases against unique cryptographically owned databases only.
