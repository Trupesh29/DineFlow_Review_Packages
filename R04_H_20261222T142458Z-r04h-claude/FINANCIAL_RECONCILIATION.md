# R04-H Financial Reconciliation

All amounts are in minor units (paise). The runtime evidence comes from the **owned** disposable
runtime `dineflow_verify_r04h_1424` (127.0.0.1:5446), seeded with Ramanam. No figure was taken from
or written to a protected database. Raw source: `evidence/browser/results.json` (sections `L01` and
`FIN-01`).

## 1. L01: guest BILL request, then checkout (runtime visit)

Order: Plain Dosa 13000 + Neer Mor 6000 = subtotal **19000**; CGST 475 + SGST 475; total **19950**.

| Step | HTTP | Session | Bill (status/sub/adj/cgst/sgst/total) | Revisions | Payments | Receipts | Requests |
|---|---|---|---|---|---|---|---|
| Guest BILL request acknowledged | — | CLOSING | DRAFT/19000/0/475/475/19950 | 0 | — | 0 | WATER:COMPLETED, BILL:ACKNOWLEDGED |
| Direct finalize (blocked) | **409 BILL_REQUEST_REQUIRES_CHECKOUT** | CLOSING v2 | unchanged (v2) | 0 | — | 0 | unchanged; audit 22→22, events 16→16 |
| Close while request active | **409 OPEN_OPERATIONS_REMAIN** (`ACTIVE_SERVICE_REQUESTS`, BILL:1) | unchanged | unchanged | 0 | — | 0 | unchanged |
| Cashier UI: Begin checkout, then Finalize | 201 / 201 | CLOSING | FINALIZED/19950 | 1 | — | 0 | BILL:COMPLETED |
| Settle cash 19950 | 201 | — | SETTLED | 1 | EFFECTIVE:CASH:19950 | 1 | — |
| Duplicate settle | 409 BILL_ALREADY_SETTLED | — | unchanged | 1 | 1 payment | 1 | — |
| Close SETTLED, then mark clean | 200 / 200 | CLOSED/SETTLED v3 | SETTLED/19000/0/475/475/19950 v4 | CURRENT:19950 | EFFECTIVE:CASH:19950 | 1 | WATER, BILL COMPLETED |

**Reconciliation:** revision total 19950 = sum of EFFECTIVE payments 19950 = one receipt. Duplicate
settlement was rejected, the blocked finalize changed nothing (before/after snapshot identical), the
table returned to AVAILABLE and the old guest credential got 401.

## 2. FIN-01: zero-value NO_CHARGE visit (runtime)

Subtotal 19000, adjustments 19000 (cancel 13000 + SERVED_WAIVER 6000), tax 0, total **0**.

| Step | Result |
|---|---|
| Finalize | 409 EMPTY_OR_ZERO_TOTAL_BILL |
| Payment | 409 BILL_NOT_FINALIZED |
| Close without departure confirmation | 400 |
| Close NO_CHARGE | 200; session CLOSED/NO_CHARGE; table AVAILABLE |
| Old guest | 401 |
| Final bill | DRAFT/19000/19000/0/0/0; 0 revisions, 0 payments, 0 receipts |

**Reconciliation:** no revenue, no payment, no receipt. The adjustments fully offset the subtotal,
and the zero bill is never finalized.

## 3. Integration-level proof (disposable `dineflow_verify_*` DBs on 5435)

`apps/api/src/modules/billing/tests/r04h.int.test.ts` (4 tests) asserts these with exact values:
- 19950 settle, idempotent replay, duplicate rejected.
- Zero-change snapshot on the blocked finalize.
- Rollback of an injected failure after finalize revision insert, with no partial revision.
- Concurrent begin-checkout/finalize race: no stranded active BILL request; revision count consistent.
- FIN-01 zero bill.

Results: red on HEAD code (3 failed, 1 passed, `l01-red-prefix`); green after the fix (4/4); full
suite 60/60 on the working tree; official gate (see IMPLEMENTATION_REPORT.md).

## 4. Original R04 audit visits (read only, port 5436)

These were **not modified**. The before/after fingerprints of `dineflow_r04_audit` match (see
RESOURCE_RECONCILIATION.md).

| Visit | State | Bill |
|---|---|---|
| T1 | CLOSING, BILL request ACKNOWLEDGED (stranded) | SETTLED 19000/475/475/**19950** |
| T2 | OPEN | DRAFT 19000/0/0/0 |
| T3 | CLOSED/UNPAID_EXCEPTION | SETTLED 6300 |
| T4 | OPEN | DRAFT 13650 |
| T5 | OPEN | DRAFT 0 |
| T6 | OPEN | DRAFT 6300 |
| T8 | CLOSED/SETTLED | SETTLED 6300 |

T1 stays stranded by design. The proposed repair has zero financial delta and is in
T1_RECOVERY_PROPOSAL.md (not executed; it needs an owner decision).
