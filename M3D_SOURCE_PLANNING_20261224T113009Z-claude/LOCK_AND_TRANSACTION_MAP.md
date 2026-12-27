# Lock and transaction map (commit b2ae031)

Isolation: no transaction sets a level, so the server default applies; Ramanam reports `read committed`. Prisma limits: wait 10 s, run 15 s (`prisma.service.ts:20-21`). No order transaction is retried by the server.

## Creation routes

| Step | Guest `POST guest/orders` (`orders.controller.ts:118`) | POS `POST staff/sessions/:id/pos-orders` (`:231`, permission ORDERS_CONFIRM `:230`) |
|---|---|---|
| Transaction opens | `orders.service.ts:235` | `orders.service.ts`, `createStaffPosOrder` |
| 1. Idempotency | Advisory lock until commit, then replay or refuse `:237` | Same `:846` |
| 2. Visit row `FOR UPDATE` | `:245-249` | `order-acceptance.service.ts:202-206` |
| 3. Refusals: access, wrong or closed visit, too many waiting | `:251-289` | `:213-227` |
| 4. Quotation | No dish lock `:297-303` | Dishes `FOR UPDATE` in id order `:235-241` |
| 5. **Number and order row** | `:305` | `:243` |
| 6. Lines (foreign key takes a share lock on each dish) | `:315-338`, cart order | `:258-285` |
| 7. Kitchen tasks and bill | None; the order waits for staff | `:287-302` |
| 8. Audit, outbox, idempotency record | `:344` onward | Same transaction |
| Realtime | Outbox dispatcher after commit | Same |

Accepting a guest order reuses its number; it never allocates one (`order-acceptance.service.ts:173`, `:186`). `POST guest/orders/initial` creates no order. The seed creates no orders. There is no import route and no restaurant creation or deletion route; only `seed.ts:231` creates a restaurant.

## What changes with the sequence

| Topic | Today | With `nextval` |
|---|---|---|
| Lock at step 5 | Two-number advisory claim per candidate, held until commit | None that another transaction waits for |
| Attempts | Up to 1,800 | One |
| Same-number wait on the unique index | Avoided by the claim | Cannot arise between two orders using the sequence |
| Repeated request | Replayed at step 1 before allocation | Unchanged; uses no number |
| Refusal at steps 1 to 4 | No number used | Unchanged |
| Rollback after step 5 | Number becomes free | Number is lost: a gap |
| Lost answer | Reconcile route returns the stored order or voids the key | Unchanged |

## Existing deadlock, not caused by numbering (M3-SYNC-06)

Guest lines take share locks in cart order. POS and acceptance take `FOR UPDATE` in id order. Two visits with the same dishes can each hold one and wait for the other. The sequence neither fixes nor worsens this. The recorded remedy is `FOR NO KEY UPDATE` in `menu-quotation.service.ts:110`, which does not conflict with a foreign-key share lock. It needs its own authorization (OD-2). Until then a contention test may meet this deadlock; that must be reported under M3-SYNC-06, not retried away.
