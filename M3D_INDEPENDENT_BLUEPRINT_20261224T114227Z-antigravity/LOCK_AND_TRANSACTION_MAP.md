# M3D Lock Graph & Transaction Map (Static Source Trace)

Isolation: PostgreSQL default (`read committed` observed on `dineflow_ramanam`); Prisma tx wait `10s`, timeout `15s`. No server-side retry on order transactions.

## Wait-For Graph 1: Counter-Row Deadlock (If Option C Were Chosen)
- **T1 (POS `createAndAcceptPosOrderInTx`, `order-acceptance.service.ts:235,243`):** Locks `menu_items` `FOR UPDATE` in sorted `id` order (`menu-quotation.service.ts:101-111`) → then requests `UPDATE order_number_counters` row lock.
- **T2 (Guest `submitGuestOrder`, `orders.service.ts:305,315-338`):** Requests `UPDATE order_number_counters` row lock → then inserts `order_items` whose FK takes `FOR KEY SHARE` on the same `menu_items`.
- **Cycle:** `T1` holds dish, waits for counter ← `T2` holds counter, waits for dish. **Source-confirmed cycle (`NOT_RUN`).** Option A (native sequence) eliminates this cycle completely.

## Wait-For Graph 2: Preexisting Shared-Dish Deadlock (`M3-SYNC-06`, `F-NEW-04`)
- **T1 (POS/accept, Visit A):** Takes `FOR UPDATE` on `menu_items` in sorted `id` order (`menu-quotation.service.ts:101-111`).
- **T2 (Guest submit, Visit B):** Inserts `order_items` in cart order, acquiring `FOR KEY SHARE` on `menu_items`.
- Across two distinct visits sharing ≥2 dishes in opposite order, `FOR UPDATE` conflicts with `FOR KEY SHARE`, producing a deadlock independent of numbering.
- **Smallest consistent fix (proposed for M3D CP09):** Change `FOR UPDATE` to `FOR NO KEY UPDATE` in `menu-quotation.service.ts:110` (does not conflict with FK `FOR KEY SHARE`, still serializes availability/price mutations). **Verify with deterministic barrier tests across both orderings before acceptance (`NOT_RUN`).**

## Existing Allocator Locks Retired by Option A
- `order-number.ts:9,36-38` acquires non-blocking `pg_try_advisory_xact_lock(0x0d1f_0001, hashtext(...))` up to 1,800 attempts. Replacing with `nextval` removes only this allocator lock; all business locks (idempotency advisory lock, `dining_sessions FOR UPDATE`, `bills FOR UPDATE`) MUST remain unchanged.
