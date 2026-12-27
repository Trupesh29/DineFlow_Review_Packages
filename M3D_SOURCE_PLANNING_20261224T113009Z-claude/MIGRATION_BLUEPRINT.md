# Migration blueprint (planning text; nothing was run)

## 1. Recommended migration

`apps/api/prisma/migrations/<timestamp>_m3d_order_display_number/migration.sql`

```sql
CREATE SEQUENCE "order_display_number_seq" AS BIGINT START WITH 1 INCREMENT BY 1 NO CYCLE CACHE 1;
```

- Same as M3A plus the PostgreSQL defaults written out. No table, row or index is touched. No Prisma model or client change.
- No `IF NOT EXISTS`: a sequence of that name from elsewhere must stop the migration, not be adopted.
- Not owned by a column, so no table change can drop or restart it.
- Pin the file to LF. The transition preflight compares checksums and already has to tolerate one historical line-ending difference (`claim-transition-preflight.mjs:33-45`).

Allocation (TypeScript, planning text):

```ts
const [row] = await tx.$queryRaw<Array<{ n: string }>>`SELECT nextval('order_display_number_seq')::text AS n`;
const displayNumber = `ORD-${row.n.padStart(6, '0')}`;
```

## 2. Transaction behaviour

Prisma states that on PostgreSQL it does not wrap a migration in a transaction by default ([Prisma blog](https://blog.prisma.io/blog/prisma-migrate-dx-primitives)). With one statement this does not matter: it takes full effect or none. If review adds a second statement, wrap both in `BEGIN; ... COMMIT;` and test a failure between them.

`CREATE SEQUENCE` locks no existing table, so it does not wait for orders in progress. Still run it with the application stopped, as in section 4.

## 3. Prisma drift: must be tested first in CP08

The installed 7.10.1 schema engine contains a query on `pg_sequences`, so it may look at sequences. Whether it reports this one as drift is **unknown**; no official statement was found. `migrate deploy` applies files and does not compare schemas, so deployment is not expected to be affected. Test in CP08 on a disposable database:

1. `migrate status` after `migrate deploy`.
2. `migrate diff` from the migrated database to `schema.prisma`, with an exit code.
3. If it proposes dropping the sequence: stop and report. Do not add a dummy model and do not hide the result.

## 4. Order of deployment

1. Stop every old application process (already required by the M3B cutover, CP03-F-03, which stays a separate owner action).
2. Read-only check: number of `^ORD-[0-9]{6,}$` values is 0, and no sequence of this name exists.
3. Backup, then `prisma migrate deploy`.
4. Read-only check: 11 migrations finished; sequence is BIGINT, increment 1, not cycling, unused.
5. Start the new application.

**Interaction with the claim-transition preflight.** It requires the database to hold exactly the migrations of its own version (`:69-78`). After CP08 it asks for 11. A database at 10 is refused until this migration is applied, and an M3C preflight refuses a database at 11. The cutover runbook must therefore migrate first and use the preflight of the version being deployed. Its unit test fixes the count at 10 (`claim-transition-preflight.test.mjs:91`) and must become 11.

## 5. Compatibility and recovery

| Situation | Expected behaviour |
|---|---|
| Old application, new schema (M3-MIG-02) | Works; it ignores the sequence and writes old-form numbers |
| New application, old schema | Every order is refused with 503 and nothing is stored. No fallback |
| Old and new application together | Numbers cannot collide, since the forms differ. Not a supported way to run |
| Rollback to the old application | Leave the sequence. It continues when the new version returns |
| Migration fails | Nothing is created. Find the cause, then `migrate resolve --rolled-back` and deploy again, with owner approval |
| Backup restored | Rows and sequence position return together |
| Data restored without the sequence position | Numbers would repeat; the unique index refuses them. An operator sets the position above the highest value, never lower |
| Sequence missing, forbidden or used up | 503 `ORDER_NUMBER_UNAVAILABLE`, nothing stored, error logged |
| Hosted database with a separate application role | The role needs `USAGE` on the sequence ([PostgreSQL 17](https://www.postgresql.org/docs/17/functions-sequence.html)). Today's roles own the database; no GRANT exists in the repository. Carry to hosting (G06) |

No automatic correction of the position at start-up: it could reuse numbers. Values are not returned on rollback, and a crash can skip some; both are documented by PostgreSQL and allowed by D-08.

The order number is a label. The fiscal receipt number belongs to M3F and is not touched.

## 6. Alternative C, if the owner amends D-08

```sql
BEGIN;
CREATE TABLE "order_number_counters" (
  "restaurant_id" TEXT PRIMARY KEY REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "last_value" BIGINT NOT NULL DEFAULT 0 CHECK ("last_value" >= 0)
);
INSERT INTO "order_number_counters" ("restaurant_id", "last_value") SELECT "id", 0 FROM "restaurants";
COMMIT;
```

| Topic | Consequence |
|---|---|
| Allocation | `INSERT ... ON CONFLICT ("restaurant_id") DO UPDATE SET "last_value" = "order_number_counters"."last_value" + 1 RETURNING "last_value"::text`. This also covers a restaurant added later |
| Starting value | Zero is right only if section 4 step 2 finds no sequential number. Otherwise use the highest canonical value and stop on ambiguous ones, with all writers stopped |
| Locks | The row stays locked until commit; M3-SYNC-06 must be fixed first |
| Restaurant deletion | `RESTRICT` blocks deletion until the counter is removed. `CASCADE` would allow reuse of numbers for a re-created ID |
| Overflow | BIGINT addition fails with an error; it does not wrap |
| Prisma | New model, back-relation on Restaurant, regenerated client |

## 7. Observed and inferred

| Observed, read-only | Inferred or unknown |
|---|---|
| `dineflow_ramanam`: PostgreSQL 17.12, 10 of 10 migrations finished, 0 orders, 0 sequences, 1 restaurant; connected role is superuser and owns `orders` | Drift result (section 3) |
| `dineflow_dev`, `dineflow_test`: no `orders` table | Roles and rights of any hosted database |
| Repository: 10 migrations, none creates a sequence | Content of databases not listed here |
