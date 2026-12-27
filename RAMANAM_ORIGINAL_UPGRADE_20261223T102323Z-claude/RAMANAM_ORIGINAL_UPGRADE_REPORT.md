# Ramanam original database upgrade report

**Verdict: `RAMANAM UPGRADE PASS — ORIGINAL DATABASE CURRENT, DATA PRESERVED, NEW PROTECTED BASELINE ESTABLISHED`**

One test-tool failure is unexplained and disclosed below. It happened on an isolated copy after the upgrade and did not involve the original.

| Item | Value |
|---|---|
| Authorization | D-17, original `dineflow_ramanam` on 127.0.0.1:5434 only |
| Date | 2026-12-23. Started 10:23 UTC; migrations finished 10:25:31 UTC |
| Source | Trupesh2, `6f15076bfbf62ee243dd88793ddfbe07f1de7569`; migrations and seed identical to the commit |
| Basis | Accepted upgrade and rollback rehearsals of the same day |

## Safeguards

| # | Safeguard | Result |
|---|---|---|
| 1 | Branch and commit | PASS |
| 2 | No visits, orders, bills or other connections; application ports closed. Rechecked before migrations, before the seed and after | PASS |
| 3 | Fresh fingerprints of all protected resources | PASS, equal to the last accepted state |
| 4 | Fresh backup restored in isolation | PASS, equal to the original |
| 5 | Second copy on D:, restricted access | PASS, with a limit: see Backups |
| 6 | Exactly three migrations | PASS, exit 0 |
| 7 | Verified seed, this database only | PASS, exit 0 |
| 8 | 39 tables, 10 migrations, 19 permissions, 45 grants | PASS |
| 9 | Equal to the accepted rehearsal | PASS, except generated ids and timestamps in 3 tables |
| 10 | Existing data preserved | PASS |
| 11 | Read-only readiness on the original; transactions on copies only | PASS |
| 12 | Everything else unchanged | PASS |
| 13 | New baseline | PASS, 95 tables measured |
| 14 | R04 baseline kept | PASS, not modified |
| 15 | Application kept unavailable | PASS, not started for operational use |

## Before and after

| Check | Before | After migrations | After seed |
|---|---|---|---|
| Migrations | 7 | 10 | 10 |
| Tables | 33 | 39 | 39 |
| Columns | 347 | 421 | 421 |
| Indexes | 109 | 142 | 142 |
| Constraints | 106 | 140 | 140 |
| Enum values | 54 | 77 | 77 |
| Permissions | 9 | 9 | 19 |
| Role grants | 21 | 21 | 45 |

**Applied migrations**
1. `20261215000000_m2e_billing_revisions_payments_receipts`
2. `20261216000000_m2f_exceptions_and_adjustments`
3. `20261216120000_m2f_adjustment_bill_fk`

- All 10 recorded checksums match the files. The 7 older records are unchanged.
- The 6 new tables are empty: `bill_revisions`, `payments`, `receipts`, `bill_adjustments`, `exception_records`, `payment_method_corrections`.
- The seed changed only `permissions` and `role_permissions`. The 9 older permissions and 21 older grants are the same rows as before.
- Permissions and grants equal the lists in the code.

**Preserved, compared by hash before and after:** restaurant configuration, 106 menu entries with prices and availability, 16 categories, 8 tables with QR locators, 2 areas, 4 stations, 5 staff accounts with roles and password hashes, station assignments, 9 modifier groups and 25 options. **Already printed or saved QR links stay valid. Staff passwords did not change.**

## Readiness of the original

Every connection was forced read-only, so no write could succeed.
- Health, one existing QR, the public menu (106 entries, 16 categories) and both web pages answered 200.
- An unknown QR got 404. Staff, billing, administration, kitchen and guest bill addresses got 401 without sign-in.
- All 38 application data models could be read. `prisma migrate status` reports the schema up to date.
- Fingerprints before and after these checks are identical.

Signing in writes a session, so it was tested only on copies.

## Transactional tests on isolated copies

The post-upgrade backup of the original was restored into an isolated server and equalled it. Tests ran on clones of that copy.

| Test | Result |
|---|---|
| Permissions, 60 staff routes and 5 roles | 300 of 300 correct; 60 of 60 anonymous requests refused |
| Financial flow: checkout, reopen, cash, correction, reversal, card, closure, NO_CHARGE | 39 of 39 steps |
| Browser scenarios T1, T2, T4, T5, T6, T7, T8 | PASS |
| Browser scenario T3 | **Failed once, then passed 9 of 9 repeats** |

### Unexplained: one T3 failure

- **What happened:** one request in the test ended with `fetch failed`, a connection error. T3 stopped there.
- **What is known:** the request does not appear in the API log. The API logged no error and no 5xx, and the scenario's data was correct up to that point.
- **What I tried:** I suspected an idle-connection limit in my own test gateway. Two probes did not reproduce it, so that explanation is **rejected**.
- **Repeats:** 9 of 9 passed, 6 of them under the load of the failed run. T3 also passed in the first rehearsal.
- **Conclusion:** cause unknown. The evidence points to the local test connection, not to the database or the upgrade, but this is not proven. The failed output is kept as `evidence/workflows/T3-first-run-failed.json`.

## Backups

| Backup | SHA-256 | Proven by |
|---|---|---|
| Before upgrade | `52fdf3caf4922fbca7cf6cec1b2f8af88af59be8731a76e475a2bf223032abfb` | The D: copy was restored and equalled the original |
| After upgrade | See `BACKUP_MANIFEST.json` | Restored and equalled the upgraded original |

- Each exists twice: in this package's `backup` folder and in `D:\DineFlow-Private-Backups`.
- Both folders are open only to your Windows account.
- **C:, D: and F: are all on one physical disk.** The second copy protects against mistakes, not disk failure. Copy one to a USB drive or another machine.
- The files contain password hashes. Do not share them.

## Everything else

| Resource | Result |
|---|---|
| `dineflow_dev`, `dineflow_test`, `dineflow_m1a_spike` | Identical |
| 12 historical verification databases, server logins | Identical |
| 1,957 tracked and 1,118 untracked files, 120 historical files | Identical |
| Git HEAD, branch, index, all 26 refs | Identical |
| Containers, volumes, networks, ports, build output, earlier packages | Identical |

The isolated container, volume and network were removed after an ownership check.

## New protected baseline

| Database | Tables |
|---|---|
| `dineflow_ramanam` | 39 |
| `dineflow_dev` | 27 |
| `dineflow_test` | 27 |
| `dineflow_m1a_spike` | 2 |
| **Total** | **95** |

`POST_UPGRADE_BASELINE.json` is the reference for later comparisons. The R04 baseline stays as history; its hash is recorded in that file. **Comparing Ramanam with the R04 baseline will now show differences by design.**

## Commands

| Step | Exit |
|---|---|
| Baselines before | 0 |
| `a-backup-dryrun.mjs`: backups, restore proof, dry run | 0 |
| `b-upgrade-original.mjs`: `prisma migrate deploy`, checks, seed, checks | 0 |
| `c-readiness.mjs` | 0 |
| Permission and financial tests | 0, 0 |
| Scenarios | T3 1 on the first run, then 0; all others 0 |
| `d-cleanup.mjs` | 0 |
| Fingerprint after | 3, meaning "differences found": only the authorized Ramanam changes |
| `e-reconcile.mjs` | 0, 36 of 36 comparisons as expected |

Inner commands and exit codes are in `evidence/commands.jsonl`.

## Current state and limits

- **The application is not running.** Nothing technical blocks it: `pnpm dev:local` would now start against this database and write to it. Please do not run it until you accept the upgrade.
- **Rollback** is rehearsed and loses nothing while no one writes to the database. It needs your separate authorization.
- No full M1 or M2 gate, phone or HTTPS check was run.
- The Prisma connection used the password already configured in the project's `.env`. It was not displayed or stored.
- No source, migration, seed, commit, tag or branch was changed, and nothing was pushed. M3B has not been started.
- The M3A documents still describe the old 7-migration state. They were left as they are, as evidence.
