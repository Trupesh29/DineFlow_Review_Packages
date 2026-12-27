# Locks and transactions

**No server lock or transaction changes.** Default isolation is READ COMMITTED.

| Operation | Order of locks |
|---|---|
| POS order | Idempotency key; visit FOR UPDATE, must be OPEN; dishes by id FOR NO KEY UPDATE; number from the sequence (no waiting); order, lines, tasks, bill, audit, event, key record |
| Guest order | Idempotency key; visit FOR UPDATE; no dish lock; number; order and lines |
| Accept a guest order | Visit; order; dishes FOR NO KEY UPDATE; bill |
| Begin checkout | Idempotency key; visit FOR UPDATE; bill FOR UPDATE |
| Close visit | Idempotency key; table; visit; bill |
| Settle | Visit; bill |
| Sold out, price | One dish FOR UPDATE |
| Check an earlier POS order | Idempotency key; may also expire waiting guest orders of the visit |

- POS, checkout and close all meet at the visit row. Whoever comes first wins; the other sees the new state.
- Dishes come after the visit in every order path, so M3E adds no new circle.
- Nothing in M3E may change `menu-quotation.service.ts:101-115` or `order-number.ts`.

## In the browser

| Today | Proposed |
|---|---|
| No lock between tabs; two tabs can both find no attempt record and make two keys (`Panel:153-163`) | Web Lock `dineflow-pos:<visit>`, taken without waiting, around read, record and send, and around the check |
| One "sending" state for the whole panel (`Panel:598`) | One for each visit |

Order inside the lock: read the cart again; compare staff, visit and lines with what was confirmed; read the attempt record; write it; send; on success remove the sent quantities and the record together.
