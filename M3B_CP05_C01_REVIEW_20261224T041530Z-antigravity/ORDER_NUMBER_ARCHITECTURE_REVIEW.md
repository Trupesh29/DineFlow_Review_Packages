# M3B CP05 + CP05-C01 — Order-Number Architecture Review (`R04I-C-02`)

## Review of `apps/api/src/modules/orders/order-number.ts`
- **Mechanism:** Inside the order's existing transaction, starts from a random offset in `[0, 899]`, walks deterministically across up to `2 × 900 = 1,800` consecutive `ORD-HHMMSS-nnn` values (UTC), claims each candidate via **non-blocking** `pg_try_advisory_xact_lock(0x0d1f_0001, hashtext(restaurantId + ':' + displayNumber))`, and inserts via `tx.order.createMany({ data: { ...data, id, displayNumber }, skipDuplicates: true })`. If `count === 1`, returns `{ id, displayNumber }`. Exhaustion throws `503 ORDER_NUMBER_UNAVAILABLE` with nothing persisted.
- **Migration-free / Format / Constraints:** Zero schema change, zero dependency change, exact existing `ORD-HHMMSS-nnn` format, unique index `(restaurant_id, display_number)` remains authoritative.
- **Deadlock / Lock Safety:** Lock space `0x0d1f_0001` is disjoint from idempotency locks. `pg_try_advisory_xact_lock` never blocks and auto-releases at commit/rollback; cannot join a deadlock cycle.
- **Honest Caveats / Residuals:**
  1. `skipDuplicates: true` (`ON CONFLICT DO NOTHING`) suppresses any unique violation; safe here because every other unique index on `orders` includes the fresh `randomUUID()` primary key `id`.
  2. Two different numbers hashing to the same 32-bit `hashtext` key simply cause one free number to be skipped.
  3. Rolling-deploy mixing old and new API versions is excluded by the stop-all-first cutover contract.
  4. **D-08** (dedicated DB sequence + `ORD-000123` format + `M3-MIG-01`) **remains open in M3D**.
- **Recommendation:** **Accept the migration-free collision fix** (symptom of `R04I-C-02` verified closed independently by `3×199`, `260/260` repeats, and `576/576` 2-process test with `0` violations and `0` deadlocks), keeping `D-08` strictly in M3D.
