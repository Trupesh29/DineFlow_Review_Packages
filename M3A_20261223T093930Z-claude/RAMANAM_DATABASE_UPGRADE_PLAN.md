# Ramanam database upgrade plan

> **Completed and accepted on 2026-12-23** under D-17. This plan is kept as history. See the [closure record](D17_CLOSURE_RECORD.md).

**Paper plan only. Nothing was applied, and no database was opened to write it.** It uses the migration files, Git history and the fingerprints in `evidence/databases.json`.

Target: `dineflow_ramanam` on `127.0.0.1:5434`, a protected database. Changing it needs separate owner authorization (D-17).

## Conclusion

- The three migrations are **safe for this data**. They only add structures, and every table they touch is empty.
- **Migrating alone is not enough.** Staff permissions are stored in the database, and no migration adds them. The existing seed must run afterwards.
- The result can be checked exactly, because four historical test databases already have the target schema.

## Where it stands

| Item | Now | Needed |
|---|---|---|
| Migrations | 7, checksums match the files | 10 |
| Tables | 33 | 39 |
| Permissions | 9 | 19 |
| Role grants | 21 | 45 |
| Visits, orders, bills | 0 | 0 |

Its columns, indexes, constraints and enums are identical to two historical databases built from the same 7 migrations, so there is no sign of manual schema change.

**Effect today, by reading the code:**
- Opening a visit writes a bill, and the current code expects a bill column this database lacks. So a full dining flow should fail, not only billing.
- `pnpm dev:local` accepts only this database (`repo:scripts/dev/start-local.mjs:31-32`), so local running is affected.
- `pnpm demo:ramanam:start` and the verification gates build their own databases and are not affected.

## The three migrations

| Migration | What it does | Risk here |
|---|---|---|
| `20261215000000_m2e_billing_revisions_payments_receipts` | 4 enums; tables `bill_revisions`, `payments`, `receipts`; one nullable column on `bills` | None found: `bills` is empty |
| `20261216000000_m2f_exceptions_and_adjustments` | 3 enums; tables `bill_adjustments`, `exception_records`, `payment_method_corrections`; nullable columns on `kitchen_tasks` and `payments`; a unique key on `bill_items` | None found: those tables are empty |
| `20261216120000_m2f_adjustment_bill_fk` | Checks existing adjustments, then replaces one foreign key with a stricter one | None found: there are no adjustments |

The only thing removed is one foreign key that the second migration creates and the third replaces. No row is rewritten or deleted.

## Why the seed is also needed

The API reads grants from the database (`repo:apps/api/src/modules/auth/auth.service.ts:281-283`). The recorded counts, 9 and 21, equal the role map used until M2F.

| Role | Grants missing |
|---|---|
| Waiter | Close visit, mark table clean, cancel queued item |
| Kitchen | None |
| Cashier | Reopen checkout |
| Manager, Owner | The above, plus close unpaid, resolve preparation exceptions, reopen finalized, adjust, reverse settlement, settle historical |

The seed only adds what is missing (`repo:apps/api/src/database/seed.ts:25-64`). By reading it:
- It should add 10 permissions and 24 grants, and nothing else.
- Existing passwords, QR codes, prices, availability and table settings are kept.
- If the owner had renamed a station, area, category or table, the seed would create the original again. The rehearsal will show whether that happens.
- It writes no audit record, so the run's evidence is the record.

## Steps, when authorized

**0. Preconditions**
- A clean checkout with exactly these 10 migrations and a matching API build. Do this **before** the M3D migration exists, because the deploy command applies every pending migration.
- No API connected to the database.
- Fingerprint again. It must equal `evidence/databases.json`.

**1. Back up**
- `pg_dump` in custom format, with its SHA-256, in an owner-only folder. It contains password hashes, so keep it out of review packages.
- Write it from Git Bash or with `docker cp`. Windows PowerShell redirection corrupts binary output.

**2. Rehearse on a copy**
- Restore the backup into a new owned disposable database on port 5435, without owner information.
- Run the migrations, then the seed, then the checks below.
- Remove only that database afterwards.
- Stop here if anything differs from the expected result.

**3. Apply**
- Set `DATABASE_URL` explicitly for the one command and confirm host, port and database name first.
- Run `prisma migrate deploy`, check, then run the seed, then check again.
- **Never use `pnpm db:migrate` here.** It runs `prisma migrate dev`, which can ask to reset the database.

**4. Confirm**
- Compare fingerprints with the table below.
- Save them as the new protected baseline and record the change in the milestone documents.

## Expected result

| Check | Before | After migrations | After seed |
|---|---|---|---|
| Migrations recorded | 7 | 10 | 10 |
| Tables | 33 | 39 | 39 |
| Columns | 347 | 421, hash `ac9153be…` | Same |
| Indexes | 109 | 142, hash `6ee13a04…` | Same |
| Constraints | 106 | 140, hash `6265bee4…` | Same |
| Enum values | 54 | 77, hash `141a2b4c…` | Same |
| Permissions and grants | 9 and 21 | 9 and 21 | 19 and 45 |
| Other 30 tables | – | Unchanged | Unchanged |

The full hashes are those of `dineflow_verify_int_20261216t072147z_5e7b54d7` in `evidence/databases.json`. Any other difference is a failure. Ownership and access hashes are compared separately, because the new tables add entries there.

After that, run a short check on the **rehearsal copy**, not the protected database: sign in as each role, open a visit, order, settle, close and clean.

## If something goes wrong

| Situation | Action |
|---|---|
| A migration fails | That file should roll back as a whole. Prisma records it as failed and blocks later ones. Stop, keep the output, and do not mark it resolved without review |
| Migrations pass, seed fails | The seed is not one transaction, so it can stop part-way. It is safe to repeat after the cause is fixed |
| The result differs from the table | Stop. Do not start the application on it |
| The old state is needed | Restore the backup into a **new** database, check its fingerprint, then swap names. Nothing is dropped |

## Timing and scope

- M3B can proceed without this, because its gates build their own databases. It is needed before anyone uses `pnpm dev:local` for a real dining flow.
- Best time: before M3D adds a fourth migration.
- **Recommendation:** authorize the rehearsal first, and decide on the real database after seeing its result.
- `dineflow_dev` and `dineflow_test` are older still, with 27 tables. They are preserved history and are not part of this plan.

## Not verified

- No step has been run. The failure behaviour is from how PostgreSQL and Prisma normally work, not a test.
- The names of the 9 stored permissions were not read. They are inferred from matching counts and Git history.
- Whether the running application fails as described above.
