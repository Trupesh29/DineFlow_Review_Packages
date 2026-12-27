# IR05 — Server Authority, Permissions & Checkout Races Review

## Assessment: ACCEPTED
Independently ran `apps/api/src/modules/orders/tests/pos-orders.int.test.ts` (**21/21 PASS**, `19s`), `idempotency.int.test.ts` (**3/3 PASS**, `8s`), and `reconciliation.int.test.ts` (**6/6 PASS**, `7s`) on an owned disposable PostgreSQL 17 database via `isolate.cjs`.
- Role & tenant denial: waiter/manager/owner succeed; kitchen (403), cashier (403), guest (401), unauthenticated (401), other restaurant (404), missing CSRF (403) all write zero rows.
- Visit state enforcement: CLOSING, PAID, CLOSED refused with `409 SESSION_NOT_OPEN`; unknown visit `404 SESSION_NOT_FOUND`.
- Concurrency: checkout vs POS and close vs POS (10+10 both orderings) serialize cleanly on `dining_sessions` row lock.
- Guest accept vs POS race (10 rounds both orderings): bill equals exact sum (`50,400` paise).
- Server pricing authority: tampered price/lineAmount/total/tax/tableNumber refused `400 VALIDATION_ERROR`.
- Idempotency: 20-way concurrent same-key produces 1 order; mismatched payload returns `409 IDEMPOTENCY_CONFLICT`; expired key still resolves; post-`NOT_COMMITTED` late send returns `409`.
