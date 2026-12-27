# Concurrency and rollback ledger

Run `races-20261216T093339Z-0bc91fb2` used a cryptographically owned disposable database. It exited 1 because the closure/service-request race violated the required invariant. Its cleanup succeeded.

| Case | Observed HTTP results and persisted state |
| --- | --- |
| Cancel / prepare | 403, 201, no adjustment |
| Cancel / serve | 200, 409, one adjustment |
| Duplicate cancellation | 409, 200, one adjustment |
| Adjustment / finalize | 201, 409, one adjustment |
| Confirm / fail uncertainty | 201, 409, one effective payment and receipt |
| Reopen / settle | 409, 201 |
| Method corrections | 201, 409, one correction |
| Reverse / re-settle | 201, 409, then duplicate re-settlements 201, 409. One effective and one reversed payment. |
| Clean / activate | 200, 201, one open visit and OCCUPIED table |
| Mandatory audit failure | Cancellation and closure each returned 500. Snapshots remained unchanged, including the approved credential. |
| Closure / promotion | 200, 200, zero active credentials after closure |
| Closure / guest order | 201, 409, one pending order |
| Closure / service request | Both succeeded. CLOSED retained one open request. |

Cross-restaurant adjustment also failed on the intended composite foreign key. The first race run `races-20261216T092353Z-9ab609d9` was incomplete after a transport reset. The rerun used connection-close requests.

Run `rollback-20261216T102731Z-1413953e` injected receipt insertion and update failures. Confirmation and reversal each returned 500 with unchanged bill, payment, receipt, exception, audit and event snapshots. The reversal control succeeded with 201.

The second rollback run `20261216T103402Z-b899c522` also injected an outbox insertion failure during re-settlement. It returned 500 with unchanged financial, audit, event and outbox counts and snapshots.

Run 20261216T105731Z-b7e8bfc0 concurrently settled the historical obligation and created the subsequent-family order. Settlement returned 201, the order succeeded and the table remained unchanged. Mandatory audit failure covered cancellation and closure, including adjustment and credential rollback.
