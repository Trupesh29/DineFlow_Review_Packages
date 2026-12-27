# Risk and scope

| ID | Risk | Level | Control |
|---|---|---|---|
| R1 | An order reaches the wrong table's bill | R1 | Cart belongs to one visit; compared again before sending; server checks the visit; browser proof with row counts |
| R2 | Two tabs make two orders | R1 | Lock and shared cart; 20 repeats |
| R3 | No lock on plain HTTP | R1 for hosting | Stated openly; no claim; hosting items G03, G06 |
| R4 | A repeat of an order sent before the update is refused | R1 | Lines without a note leave the field out; tested with records of M3C and M3D |
| R5 | Staff note reaches a guest or another station | R1 | Existing server rule tested again with notes typed in POS |
| R6 | Notes stay on a shared device | R2 | Cleared at sign-out and at another sign-in; removed once sent |
| R7 | Carts live longer, so prices and stock change under them | R2 | PF-01 and PF-05 belong in the same milestone |
| R8 | Accepted M2 and M3B tests change meaning | R2 | OD-E2 B and OD-E3 keep them |
| R9 | Text typed as a note, then Confirm at once | R2 | Taken over when the field is left; tested by mouse and keyboard |

## In scope
The seven requirements, two findings and, if approved, PF-01 to PF-06.

## Not in scope
Server drafts, moving visits between tables, order-level notes, notes on the cashier's bill, other layout or colours, sign-out polish (M3F), receipts, menu price events (M3F), load (M3G), anything that touches the number sequence or the dish lock.
