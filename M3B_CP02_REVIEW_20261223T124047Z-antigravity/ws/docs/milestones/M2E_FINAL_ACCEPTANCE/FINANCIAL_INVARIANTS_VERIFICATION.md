# Financial Invariants Verification

## Empty zero-total BILL request — reproduced blocker

Run `20261215T105741Z-c56ccb9a` used a uniquely named isolated disposable database and the actual API route sequence:

1. Waiter opened Ramanam T1 with zero accepted food orders: HTTP 201.
2. Guest submitted a first QR order; it remained `PENDING`: HTTP 201.
3. Waiter used the product's separate browser verification flow: HTTP 200; credential became `APPROVED` without accepting the order.
4. Waiter rejected that pending order: HTTP 200; order became `REJECTED`, credential remained approved.
5. Guest requested BILL: HTTP 201, request `OPEN`.
6. Cashier attempted begin-checkout: HTTP 409 `EMPTY_OR_ZERO_TOTAL_BILL`.

Database inspection after step 5 showed: session `CLOSING`, checkout started, bill `DRAFT`, total 0 minor units, zero bill items, credential `APPROVED`, BILL request `OPEN`, zero revisions/payments/receipts, one session-closing outbox event, and no finalized-bill outbox event. This is a dead-end state reachable by normal roles and APIs. Full machine-readable state: [probe result](evidence/zero-total-bill-probe.json). Original run evidence: `docs/evidence/verification-runs/M2E_ZERO_TOTAL/20261215T105741Z-c56ccb9a/`.

The run's owned process and database were cleaned. Its post-cleanup database query confirmed the disposable database absent. The source-level correction should reject the BILL request before any durable side effect; do not relax cashier zero-total guards.

## Final targeted correction and closure — verified

The approved guest lifecycle was permanently re-exercised in `M2E-F01: rejects empty guest BILL requests without side effects and safely continues through positive checkout` on application/test checkpoint `cd5ba1a3816d53c452b88ef05b960cc1f9656fdb`. A guest placed a real initial Ramanam order, was separately verified and promoted, then the waiter rejected the pending order. The guest remained APPROVED while the session had no accepted bill charge. A BILL request returned HTTP 409 `EMPTY_OR_ZERO_TOTAL_BILL` with `Your bill has no accepted items yet. You can continue ordering.`

The permanent integration assertion queried persisted state after each rejection, including after reusing the failed idempotency key:

| Invariant | Persisted result |
|---|---|
| Dining session / checkout timestamp / version | `OPEN`; timestamp and version unchanged |
| Bill / accepted bill items | `DRAFT`, total `0` minor units, current revision `NULL`, version unchanged, zero nonvoided bill items |
| Service requests / revisions / payments / receipts | Zero new rows |
| Audit, operational event, outbox | No session-closing or bill-finalized write; no guest service-request audit/event/outbox write |
| Guest authorization / table | Credential remains `APPROVED`; table remains `OCCUPIED` |
| Guest session API | Continues to report `APPROVED` and session `OPEN` |

The same visit then completed an ordinary WATER request and a new Ramanam order. Waiter acceptance created a positive bill of 17,850 minor units (₹178.50). The guest BILL request succeeded, legitimate replay returned the same request, changed-payload replay returned `409 IDEMPOTENCY_CONFLICT`, and a new duplicate request after transition returned `409 SESSION_NOT_OPEN`. The cashier completed fulfillment and settled CASH 17,850 minor units against 20,000 tendered, with 2,150 change; exactly one effective payment and one receipt were persisted. The race between order acceptance and BILL initiation also passed under the shared session lock.

Run `dineflow_verify_int_20261215t185555z_ecfed272` passed all 41 integration tests. The post-run read-only database inventory returned no row for this database. The latest command results and M1/M2D/M2E manifests are in [the final evidence bundle](evidence/final-20261215T185859Z-1a52c3fb/).

## Positive-value settlement invariants — passed

Independent `pnpm verify:m2e:ramanam` passed in runs `20261215T105826Z-fba31bf9` and `20261215T113830Z-0b38f8fd`. The second unchanged run was observed with a separate read-only SQL query while its run-owned DB still contained the completed scenario. It captured exactly three distinct visits, bills, current revisions, effective payments, and receipts. Persisted rows show:

| Table | Subtotal | CGST | SGST | Bill/payment | Method | Visit / table state |
|---|---:|---:|---:|---:|---|---|
| T1 | ₹710.00 | ₹17.75 | ₹17.75 | ₹745.50 | CASH; ₹800.00 tender, ₹54.50 change | CLOSING / OCCUPIED |
| T2 | ₹170.00 | ₹4.25 | ₹4.25 | ₹178.50 | UPI_EXTERNAL | CLOSING / OCCUPIED |
| T3 | ₹170.00 | ₹4.25 | ₹4.25 | ₹178.50 | CARD_EXTERNAL | CLOSING / OCCUPIED |

The independently queried payment aggregate is ₹1,102.50 (110250 paise). Visit, bill, revision, payment, and receipt IDs are individually recorded and each class has cardinality three; all receipts and payments are `EFFECTIVE`, each bill is `SETTLED`, and each revision is `CURRENT` revision 1. Full row-level evidence, including identifiers and receipt numbers, is [m2e-persisted-identities-20261215T113830Z-0b38f8fd.json](evidence/m2e-persisted-identities-20261215T113830Z-0b38f8fd.json), SHA-256 `11FDE0DB8D44BA735131243F0F2BC8576C48A1A58863FBACC54FBBB700FEE41A`.

During the browser workflow, after T1 settlement the cashier view showed T2 and T3 still `DRAFT`, outstanding ₹357.00, and collected ₹745.50. After T2 settlement it showed T3 payable ₹178.50 and collected ₹924.00. The E2E then settled T3 using `CARD_EXTERNAL`, reloaded the cashier, and asserted `Collected (3)`. The final database snapshot independently confirms all three separate settled records and the ₹1,102.50 aggregate. Screenshots: [after T1](screenshots/m2e-two-table-isolation-after-t1-1440.png) and [after T2, before T3 settlement](screenshots/m2e-card-payment-after-t2-1440.png).

The second runner manifest reports cleanup success; a separate post-run Docker/PostgreSQL inventory confirmed the run-owned database and Nginx container absent. See [cleanup evidence](evidence/m2e-cleanup-20261215T113830Z-0b38f8fd.json), SHA-256 `E077C90D58023D8F1FD4130A86DBC7E2CE49A86EF193D5833F420A942AA4C664`.

Other previously accepted boundaries remain: idempotent settlement, immutable bill revisions, one effective payment/receipt, integer minor-unit totals and the approved `CLOSING`/occupied table state. They were not invalidated by the guest BILL-route finding.
