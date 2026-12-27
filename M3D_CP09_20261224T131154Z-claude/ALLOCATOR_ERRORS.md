# What happens when no number can be given

Seen with Prisma 7.10.1 and PostgreSQL 17 (`evidence/error-surfaces.json`).

| Cause | PostgreSQL | Answer |
|---|---|---|
| Sequence missing | 42P01 | 503 ORDER_NUMBER_UNAVAILABLE |
| No right to use it | 42501 | 503 ORDER_NUMBER_UNAVAILABLE |
| No number left | 2200H | 503 ORDER_NUMBER_UNAVAILABLE |
| Number already used in this restaurant | 23505 on `orders_restaurant_id_display_number_key` | 503 ORDER_NUMBER_UNAVAILABLE |
| Anything else, for example something that is not a sequence (42809) | - | 500, not disguised |

In every case the whole transaction is undone: no order, line, task, charge, event, audit entry or key. There is no second try, no other source of numbers and no automatic repositioning. The server log names the cause; the guest does not see it.
