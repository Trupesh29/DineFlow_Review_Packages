# Receipt numbers (F-NEW-08)

## What the number is

**A display number, unique within a restaurant.** Every receipt carries a "demonstration, not fiscal" notice, and the product requirements say that a demo receipt is not a legal invoice (`PRD.md` B04). Nothing asks for a sequence without gaps. No claim about tax law is made here.

## The defect

16.7 million values a day. With 100 receipts a day the chance of two equal ones is about 0.03 % for that day. The database refuses the second, the whole payment rolls back, and the cashier sees "An unexpected error occurred." No money record is lost; repeating works.

## Choices

| | Change | For | Against |
|---|---|---|---|
| **1. Try again (recommended)** | Two callers use one helper | Exactly what M3A approved; old numbers and both builds fit; no migration | Numbers stay without order |
| 2. More random characters | One line | Smallest | Rarer, not impossible; the required test cannot pass |
| 3. Database sequence | Migration, rights, start-up checks | Readable, ordered | Repeats the open Q01 duty and a second cutover step, for no requirement |
| 4. Counter for each restaurant | New row and lock | Ordered for each restaurant | Every payment waits for every other; new deadlock order |

The order-number sequence of M3D is not reused: it numbers orders, and sharing it would make gaps in both.

## Design of choice 1

1. New file `billing/receipt-number.ts`: makes a number and stores the receipt.
2. The insert says "do nothing if this number exists in this restaurant" and reports whether it was stored. **A plain retry after an error is not possible:** PostgreSQL ends the whole transaction at the first failed statement.
3. Not stored: new number, new snapshot, again. At most five times.
4. Five times taken: `503 RECEIPT_NUMBER_UNAVAILABLE`, everything rolls back, the same key may be used again.
5. Audit entry, snapshot and answer use the number that was really stored.

The insert must name the pair restaurant and number as the only accepted conflict. A second receipt for the same payment must stay an error.

## Why it holds

- **At the same moment:** the second insert waits for the first transaction. After a commit it tries another number; after a rollback it keeps its own. The first never waits for the second, because the receipt is the last thing two different bills can share. So no cycle.
- **Repeat with the same key:** the key lock comes first; the stored answer returns the first receipt.
- **Restart, several processes:** nothing is kept in memory.
- **Old and new version side by side:** same format, same rule in the database. Going back needs nothing.
- **Length:** 19 characters, as today. No overflow.
- **Gaps and order:** no meaning, as today.

Money arithmetic, tax rounding, tender, change, status and events do not change. Because the paying code changes, **T1 to T8 are mandatory** for author and independent review.

## Seen, not proposed

The date in the number is the UTC date (M3F-N-06). Changing it is not required and would need your decision on the business day.
