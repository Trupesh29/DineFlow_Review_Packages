# Lock Timeout Scope Review (R04)

## Current Implementation (Conditional Patch)
- File: `apps/api/src/database/prisma.service.ts`
- Change:
  ```ts
  const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 3000, lock_timeout: 2000 });
  ```
- Existing Prisma transaction options (unchanged): `maxWait: 10_000`, `timeout: 15_000`.

## Source & Infrastructure Analysis
1. **Propagation:** `pg.Pool` sends `lock_timeout: 2000` as a startup parameter on every connection opened by the API process. It does **not** alter database-level, role-level, or external session defaults. Verified in `visit-lock.int.test.ts`: 30 concurrent queries across >5 backend PIDs all observed `current_setting('lock_timeout') = '2s'`, while the separate `h.watcher` connection observed `'0'`.
2. **Comparison with `SET LOCAL lock_timeout = '2s'`:**
   - **Scale of touchpoints:** Our read-only scan found **56 `FOR UPDATE` sites across 10 production files** (`billing.service.ts`: 16, `sessions.service.ts`: 9, `kitchen.service.ts`: 6, `orders.service.ts`: 6, `service.service.ts`: 6, `menu.service.ts`: 5, `order-acceptance.service.ts`: 3, `restaurant.service.ts`: 3, `pending-order.ts`: 1, `outbox.dispatcher.ts`: 1).
   - **Leakage risk:** `SET LOCAL` only scopes to the current transaction, whereas pool-level `lock_timeout: 2000` cannot accidentally be omitted from one of 56 lock sites or leak from a mis-scoped `SET` command.
   - **Timing distinction:** `lock_timeout` bounds **only lock acquisition wait**, NOT total statement or transaction duration (`statement_timeout` and Prisma `timeout: 15_000` govern those). Under normal contention (<100 ms), `2000 ms` never fires.
   - **Error mapping:** Verified in `evidence/C/error-shapes.json`: PostgreSQL emits `55P03` (`canceling statement due to lock timeout`) inside `meta.driverAdapterError.cause.originalCode`. PostgreSQL automatically aborts the transaction; `GlobalHttpExceptionFilter` maps `55P03` → `503 VISIT_BUSY` and `timeout exceeded when trying to connect` → `503 SERVICE_BUSY`, leaving deadlocks (`40P01`), statement timeouts (`57014`), and transaction timeouts (`P2028`) as `500 INTERNAL_ERROR` with exact structured reason logs.
   - **DDL / Migrations:** Prisma migrations (`prisma migrate deploy` / CLI) use a separate direct connection, **not** `PrismaService`'s `pg.Pool`, so migrations are unaffected.
   - **Background Outbox:** `outbox.dispatcher.ts` shares `PrismaService`. If a row lock in outbox dispatch ever waited >2 s, `55P03` would abort that batch cleanly and retry on the next tick — desirable behavior rather than pinning a pool connection.
3. **Residual Risk on Slow Hosts:** Under severe CPU starvation, a legitimate lock wait *could* theoretically approach `2 s` and return `503 VISIT_BUSY` (safe, zero partial writes, idempotent replay).

## Recommendation
**RATIFY pool-level `lock_timeout: 2000` explicitly** as the cleaner, safer, lower-blast-radius design compared to manually wrapping 56 `FOR UPDATE` sites in `SET LOCAL`. Update `prisma.service.ts` comment (optional, or keep as-is) and document in `API_CONTRACTS.md` (already done in patch). Keep `C1`'s error filter intact.
