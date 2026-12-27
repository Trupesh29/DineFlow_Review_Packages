# Financial and Lifecycle Verification

## Preserved M2E result

Fresh `pnpm verify:m2e:ramanam` run `20261216T131659Z-860f6595` passed its real browser workflow at seven viewport sizes. Its manifest records three settled bills, three current revisions, three effective payments, three receipts, zero closed sessions and three OCCUPIED tables.

| Table | Method | Total | Additional proof |
|---|---|---:|---|
| T1 | CASH | ₹745.50 | ₹800 tender, ₹54.50 change, CLOSING session, OCCUPIED table |
| T2 | UPI_EXTERNAL | ₹178.50 | CLOSING session, OCCUPIED table |
| T3 | CARD_EXTERNAL | ₹178.50 | Scenario passed in the committed E2E workflow |

Combined effective collections remain ₹1,102.50. The earlier accepted evidence remains the authoritative row-level baseline for T3.

## M2F Ramanam workflow

Fresh `pnpm verify:m2f:ramanam` run `20261216T132117Z-a4895741` passed its committed UI workflow and its manifest assertions:

| Table | Outcome | Payable |
|---|---|---:|
| T1 | SETTLED closure | ₹84.00 |
| T2 | NO_CHARGE closure | ₹0.00 |
| T3 | UNPAID_EXCEPTION, then historical settlement | ₹136.50 |

Combined effective collection: ₹220.50. The run recorded one settled closure, one no-charge closure, one unpaid closure, two current revisions, two effective payments, two effective receipts, one reversed payment/receipt and one failed payment.

## Independent historical row-level proof

Focused run `20261216T144804Z-f864f630` used a fresh Ramanam disposable database. The Manager Cashier interface showed the closed T3 visit, `UNPAID_EXCEPTION`, revision 1 and ₹136.50 outstanding. The Manager settled it in the UI.

| Record | Observed value |
|---|---|
| Session | `ef1ae97f-78af-457f-929b-82eeaf77cc8f`, CLOSED, `UNPAID_EXCEPTION`, version 2 |
| Table | T3, CLEANING, version 3 |
| Bill | `43875e27-88e9-4a02-9ed1-1a4b5ab99e7a`, SETTLED, total 13,650 minor units |
| Current revision | `9aadd454-6c51-4584-99ae-f356f0a3b565`, revision 1, CURRENT, same bill, total 13,650 |
| Payment | `ad7ce70f-136e-4199-8b6f-5dd76753ab0f`, EFFECTIVE CASH 13,650, same bill and current revision |
| Receipt | `5962191a-4f2d-4af5-a631-9aba4fc62bd3`, EFFECTIVE, same bill and payment |

The unique keys and actual foreign-key relationships match the intended historical settlement. The browser capture shows the historical closed visit and authorized action: [historical unpaid settlement UI](screenshots/historical-unpaid-manager-ui-20261216T144804Z-f864f630.png). After settlement: [issued receipt state](screenshots/historical-settled-manager-ui-20261216T144804Z-f864f630.png).

## Remaining financial verification scope

The focused browser run proves the positive closed-unpaid settlement path and exact bill/revision/payment/receipt links. This review did not inject a failure after creation of the unpaid revision but before mandatory session closure persistence. It also did not independently reconstruct every reversal and re-settlement row from the historical M2E dataset; prior accepted evidence for those cases remains preserved.
