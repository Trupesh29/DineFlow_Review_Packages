# Ramanam upgrade rehearsal report

**Verdict: `REHEARSAL PASS — UPGRADE BEHAVED EXACTLY AS PLANNED ON THE COPY`**

The original `dineflow_ramanam` was **not** upgraded. This result does not authorize upgrading it.

| Item | Value |
|---|---|
| Date | 2026-12-23, 10:08 to 10:14 UTC |
| Source commit | `6f15076bfbf62ee243dd88793ddfbe07f1de7569`, branch Trupesh2 |
| Authorization | D-17 option A: isolated disposable copy only |
| Isolated server | Own container, volume, network and loopback port; same PostgreSQL 17.12 image as the original |
| Copy | `dineflow_verify_rmn_90ca267e` |

## Result in short

| Requirement | Result |
|---|---|
| Verified backup | PASS: SHA-256 recorded, readable, restored |
| Copy equals original before upgrade | PASS: 33 tables, catalogs and 14 property checks. Only the database name differs |
| Only the three pending migrations applied | PASS, with `prisma migrate deploy`, exit 0 |
| 39 tables, 19 permissions, 45 grants | PASS, and both lists equal the code's own lists |
| Existing data preserved | PASS: no existing row changed or removed |
| Seed repeatable | PASS: the second run changed nothing |
| Six role workflows | PASS: 8 of 8 browser scenarios |
| Permission boundaries | PASS: 300 of 300 role checks, 60 of 60 anonymous refusals |
| Billing, payments, receipts, closure, cleaning | PASS |
| Protected resources | PASS: no drift |

## Inspection before running

- **Migrations:** all three were read in full. They only add structures, except that the third replaces a foreign key the second creates.
- **Seed:** read in full, with its launcher. It upserts with empty updates and skips known menu entries. This was treated as a claim to test, not a fact.
- **Build:** the built API, seed included, was compared with a fresh compile of the source. All 102 files are identical. `dist` also holds 11 old leftover files the source no longer produces.

## Backup

| Item | Value |
|---|---|
| File | `backup/dineflow_ramanam.dump` (custom format, 120,124 bytes, 236 entries) |
| SHA-256 | `21fd6fcaa488918e5d3857e81258373a5742958b43718d415057e6ded420bc74` |
| Taken with | `pg_dump` in a session forced read-only; the original was identical before and after |

**Keep this file private.** It contains staff password hashes and the table QR codes.

## Before and after

| Check | Original and copy | After migrations | After seed 1 | After seed 2 |
|---|---|---|---|---|
| Migrations | 7 | 10 | 10 | 10 |
| Tables | 33 | 39 | 39 | 39 |
| Columns | 347 | 421 | 421 | 421 |
| Indexes | 109 | 142 | 142 | 142 |
| Constraints | 106 | 140 | 140 | 140 |
| Enum values | 54 | 77 | 77 | 77 |
| Permissions | 9 | 9 | 19 | 19 |
| Role grants | 21 | 21 | 45 | 45 |

- After migrating, the column, index, constraint and enum hashes equal those of the historical fully migrated database, as predicted.
- All 10 recorded migration checksums match the files. The 7 older records are unchanged.
- The migrations added 6 empty tables: `bill_revisions`, `payments`, `receipts`, `bill_adjustments`, `exception_records`, `payment_method_corrections`.
- The first seed run changed only `permissions` and `role_permissions`. It added 10 and 24 rows and removed none.
- A second `migrate deploy` reported nothing pending.

### Preservation

| Data | Count | Unchanged after both seed runs |
|---|---|---|
| Menu entries, prices, availability | 106 | Yes |
| Categories | 16 | Yes |
| Tables, configuration, QR locators | 8 | Yes |
| Areas and stations | 2 and 4 | Yes |
| Staff accounts, roles, password hashes | 5 | Yes |
| Station assignments | 4 | Yes |
| Modifier groups and options | 9 and 25 | Yes |
| Restaurant configuration | 1 | Yes |

The seed was run with a **different, random** staff password. The stored hashes still did not change.

## Role workflows

The repository's own eight browser scenarios ran unmodified, each on a fresh clone of the upgraded copy, in a real Chromium browser. Owner, Manager, Waiter, Cashier and Kitchen signed in every time.

| Scenario | Exit | Covers |
|---|---|---|
| T1 | 0 | Guest QR order, confirmation, kitchen, service request, cash, receipt, closure, cleaning |
| T2 | 0 | Guest and POS orders on one bill, UPI |
| T3 | 0 | Blocked dish, cancellations, waiver, closure refused while work is open |
| T4 | 0 | Uncertain payment, unpaid departure, later recovery by Manager |
| T5 | 0 | All four stations, station isolation, card |
| T6 | 0 | Table turnover and guest privacy |
| T7 | 0 | Lost connection and recovery |
| T8 | 0 | Browse only, Owner disables and restores a table |

No page error and no HTTP 5xx occurred. All visits closed and all tables returned to available.

**Financial exceptions**, 39 of 39 steps, exit 0: cashier reopens checkout, Manager reopens a finalized bill, cash with change, duplicate settlement refused, Manager corrects the method, Manager reverses, second settlement, closure, NO_CHARGE closure without a payment. Expected amounts were worked out in the test: 2 × 16000 plus tax is 33600.

**Permissions:** all 60 staff routes were tried by all five roles, using the permissions the compiled controllers declare.

## Two predictions confirmed

- **Migrating without the seed is not enough.** On that clone, 18 role checks were wrongly refused. For example, no role could close a visit or mark a table clean.
- **The un-upgraded database cannot open a visit with the current code.** It returned HTTP 500 and saved nothing. The server did not log the cause, so the missing bill column is still an inference.

## Failures during the rehearsal

Both were mistakes in my test scripts. Neither was in DineFlow, and no product, migration or seed file was changed.

| Failure | Cause | Correction |
|---|---|---|
| First permission run, exit 1, 5 mismatches | My script paired a permission with the wrong route | Read the controllers' real metadata instead. Rerun: exit 0 |
| First financial run, exit 1 | I expected 200; the route returns 201 | Accept any 2xx for success; refusals stay exact. Rerun on a new clone: exit 0 |

The first outputs are kept in `evidence/` with `first-run` in their names.

## Commands

| Step | Exit |
|---|---|
| Fingerprint protected databases, before | 0 |
| Back up, start isolated server, restore, compare | 0 |
| `prisma migrate deploy` | 0 |
| Existing seed, runs 1 and 2 | 0, 0 |
| Permission checks: first run, corrected run | 1, 0 |
| Scenarios T1 to T8 | 0 each |
| Financial flow: first run, corrected run | 1, 0 |
| Second `prisma migrate deploy` | 0 |
| Cleanup | 0 |
| Fingerprint protected databases, after | 0 |
| Reconciliation | 0 |

The 56 individual Docker, Prisma, seed and clone commands are in `evidence/commands.jsonl`; all exited 0. `migrate dev`, `migrate reset` and `db push` were never used.

## Protected resources

| Resource | Before and after |
|---|---|
| 89 tables and 4 catalogs in four protected databases | Identical |
| 12 historical verification databases | Identical |
| 1,957 tracked and 1,118 untracked repository files | Identical |
| Git HEAD, branch, index and all 26 refs | Identical |
| 120 historical files, build output, earlier review packages | Identical |
| Containers, volumes, networks, ports | Identical |

**Cleanup:** one container, one volume and one network were removed, after checking that each carried this run's label and that nothing else did. None remain.

## Limits

- The untouched copy was never used for sign-in. Sign-in tests ran on clones with throwaway passwords, so your real staff password was not needed or tested. Its stored hashes are unchanged.
- The clones had a second kitchen user, as in the repository's own harness.
- The scenarios read the database through a command that names your protected test server. A guard redirected exactly those reads to the isolated server and blocked every other command.
- A small local gateway replaced nginx. Phones and HTTPS were not tested.
- The full M1 and M2 gates were not run.
- Rolling the original back by swapping databases was not rehearsed. Restoring the backup was.

## If you later upgrade the original

This needs a separate, explicit authorization. The same steps apply:
1. Confirm its fingerprint still equals `evidence/01-original.json`, and that no API is connected.
2. Take a fresh backup.
3. Run `prisma migrate deploy`, check, run the seed, check.
4. Compare with `evidence/07-after-seed-2.json`. Migration timestamps and the ids of new permission rows will differ.
5. Record the new state as the protected baseline.

Do this before M3D adds a fourth migration.
