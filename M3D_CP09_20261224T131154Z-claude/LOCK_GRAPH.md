# Locks around an order after CP09

| Step | Guest order | POS order | Accepting a guest order |
|---|---|---|---|
| 1 | Idempotency key | Idempotency key | Idempotency key |
| 2 | Visit row, FOR UPDATE | Visit row, FOR UPDATE | Visit row, then order row, FOR UPDATE |
| 3 | - | Dishes in id order, **FOR NO KEY UPDATE** | Dishes in id order, **FOR NO KEY UPDATE** |
| 4 | Number: no lock anyone waits for | Number: same | Keeps its number |
| 5 | Order lines: share lock on each dish, cart order | Same | Bill row, FOR UPDATE |

**Before (F-NEW-04):** the full lock of step 3 blocks the share lock of step 5. Guest holds dish B and wants A; staff hold A and want B. PostgreSQL ends one of them with 40P01.

**Now:** the lock of step 3 and the share lock do not block each other, so the circle cannot close.

**Still protected:** every change of a dish (`menu.service.ts:316`, `:423`, `:488`, `:545`, `:622`) takes FOR UPDATE on one dish, which conflicts with NO KEY UPDATE. Price, availability, station, variants and options therefore wait until the order is written. No production path deletes a dish or changes its key. Those paths hold one dish and no order lock, so they cannot form a circle either.

A guest order takes no dish lock when it is sent. That was so before; its price is checked again when staff accept it.
