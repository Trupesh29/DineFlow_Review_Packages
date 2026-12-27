# M3A database migration plan (A09)

**No migration was generated or applied.** Databases were later opened read-only for fingerprints. This is based on `apps/api/prisma/schema.prisma` and the 10 existing migration files.

## Result

M3 needs **one additive migration**, in M3D, for order display numbers. Direct claim, release, notes, POS carts, menu events and themes need none.

| Area | Existing structure that is enough |
|---|---|
| One claimed device per visit | `one_approved_credential_per_session` |
| One active visit per table | `one_active_visit_per_table` |
| Claim and release history | `guest_credentials` columns `approved_at`, `revoked_at`, `revoked_by_user_id`, `revoke_reason`, and `audit_logs` |
| Notes | `order_items.instructions`, nullable text, stored per line. The blueprint asked to check this: no migration is needed |
| Void barrier | `idempotency_records` |
| One payment and one receipt | `payments_one_effective_per_bill`, unique receipt number |

## Display numbers

**Today:** `ORD-HHMMSS-` plus a random number from 100 to 999 (`api:orders/order-acceptance.service.ts:32-38`), protected by a unique index on restaurant and number. Two orders in the same UTC second collide with probability 1 in 900. For ten orders in the same second the chance of any collision is about 5%. The same clock time on another day can also collide. The database refuses the duplicate, so no duplicate is stored, but the order fails.

| Option | Unique | Blocking | Gaps | Verdict |
|---|---|---|---|---|
| PostgreSQL sequence | Yes | None | After a rolled-back order | **Recommended** |
| Counter row per restaurant | Yes | Every order in the restaurant waits for the previous one to commit | None | Slower, and adds a lock to reason about |
| Random with retry | Only by retrying | None | – | A failed insert aborts the whole PostgreSQL transaction, so the retry is not simple |

**Proposed migration (sketch, not a file):**

```sql
CREATE SEQUENCE "order_display_number_seq" AS BIGINT START WITH 1;
```

**Allocation:** `nextval` inside the order transaction, just before the insert, at all three create sites.

**Proposed format:** `ORD-000123`, at least six digits, never reset (D-08).
- It cannot match a historical number, because those have a second hyphen.
- It is short enough to read aloud.
- Gaps are normal. It is a label, not an accounting series. Receipts keep their own numbers.

**Historical numbers are not rewritten.** The existing unique index stays.

**Check first in M3D:** that Prisma 7.10.1 does not report the unmanaged sequence as drift. The project already keeps partial indexes in plain SQL, so the pattern is known, but this case was not tested.

## M3B transition to direct claim (D-13)

M3B has no migration, but it changes how access works. Order of steps:

1. Stop the application, so no visit can open.
2. Run the preflight in a read-only session: zero visits in OPEN or CLOSING.
3. Deploy only on exit 0. A visit, an error, a timeout or an unexpected answer all stop the deployment.
4. Start the new version.

The preflight never closes a visit or changes data. If it refuses, staff finish the visits normally. Going back to the old version is possible at any time, but only with zero open visits again.

## Deployment order for M3D

1. Confirm no visit is open.
2. Back up, and record table fingerprints.
3. Apply the migration.
4. Deploy the application.
5. Compare fingerprints. Only the migration history table may differ.

Applying anything to the protected Ramanam database needs separate owner authorization.

### The protected Ramanam database (updated after D-17)

**Now current: 10 of 10 migrations, 39 tables.** M3 therefore needs one further migration there, in M3D, with its own authorization. The text below describes the state before the upgrade and is kept as history.

`dineflow_ramanam` has 7 of the 10 migrations. Their checksums match the files. Missing: `20261215000000_m2e_billing_revisions_payments_receipts`, `20261216000000_m2f_exceptions_and_adjustments` and `20261216120000_m2f_adjustment_bill_fk`. It holds no visits or orders.

So using that database with M3 means applying **four** migrations, not one. That changes a protected resource, so it needs its own authorization, a backup and new fingerprints. The steps are in the [upgrade plan](RAMANAM_DATABASE_UPGRADE_PLAN.md). Migrations alone are not enough: the seed must add missing permissions. The M3 upgrade test should also start from this M2D level, not only from R04.

## Rollback and recovery

| Situation | Action |
|---|---|
| Migration fails | It is a single statement and leaves nothing behind. Fix and apply again |
| New application must be withdrawn | Deploy the previous build. It ignores the sequence and writes old-format numbers, which stay valid |
| Moving forward again | The sequence continues from its last value |
| Removing the sequence | Not needed. If wanted, use a later forward migration, never an edit to an applied one |

## Tests (all NOT_RUN)

| Test | Method | Expected |
|---|---|---|
| M3-I-MIG-01 Fresh install | Owned disposable database, all migrations, seed | 8 tables, 2 areas, 16 categories, 106 entries, 104 fixed, 2 price required, 4 stations |
| M3-I-MIG-02 R04 upgrade | Migrate to `20261216120000_m2f_adjustment_bill_fk`, seed, create orders, bills, payments and receipts in the old format, fingerprint, apply M3, compare | Historical rows identical; new orders get new numbers |
| M3-I-MIG-03 Old build on the new schema | Run the R04 build against the upgraded database | Orders still work |
| M3-S12 Contention | Many orders in one second, with a barrier | All unique, no 500 |

`scripts/verification/verify-m2f-upgrade.mjs` is the existing pattern to extend.

## Database facts not verified

- That each live schema equals the migration files in every detail
- Whether any historical row would break a stricter credential index. This is why that index is not proposed
