# Ramanam rollback rehearsal report

**Verdict: `ROLLBACK REHEARSAL PASS — ORIGINAL STATE RECOVERED EXACTLY, UPGRADED DATABASE RETAINED`**

The original `dineflow_ramanam` was not changed. This result does not authorize upgrading it.

| Item | Value |
|---|---|
| Date | 2026-12-23, 10:17 to 10:20 UTC |
| Source commit | `6f15076bfbf62ee243dd88793ddfbe07f1de7569`, unchanged |
| Backup used | `RAMANAM_REHEARSAL_20261223T100801Z-claude\backup\dineflow_ramanam.dump` |
| Backup SHA-256 | `21fd6fcaa488918e5d3857e81258373a5742958b43718d415057e6ded420bc74`, checked before use and at the end |
| Isolated server | Own container, volume, network and loopback port; same PostgreSQL 17.12 image |
| Database names | `dineflow_verify_rbk_cf9df382` ("live"), plus `_restored` and `_upgraded` |

## Results

| Requirement | Result |
|---|---|
| Backup restored, equal to the original | PASS: 33 tables, catalogs, 14 properties |
| Three migrations and seed applied | PASS: 39 tables, 19 permissions, 45 grants |
| Upgraded state equals the accepted rehearsal | PASS. Only generated ids and migration timestamps differ, in 3 tables |
| Recovered database equals the pre-upgrade state | PASS: **0 differences**, name and access settings included |
| Upgraded database kept through the swap | PASS: complete, including a row written after the upgrade |
| Known incompatibility returns | PASS, cause confirmed |
| Rollback can itself be undone | PASS |
| Protected resources | PASS: no drift |

All 22 checks in the rehearsal script passed on its only run.

## The procedure that worked

`LIVE` is the database being rolled back. Every statement runs while connected to the `postgres` database, not to `LIVE`.

**Before downtime**

1. Check the backup's SHA-256.
2. Create the recovery database and restore into it:

```sql
CREATE DATABASE "LIVE_restored" OWNER dineflow;
```
```bash
docker exec -i <container> pg_restore -U dineflow -d LIVE_restored --exit-on-error --single-transaction < dineflow_ramanam.dump
```

3. Compare its fingerprint with the original's. **Do not continue on any difference.**

**Downtime**

4. Stop the application.
5. Block new connections, then end what is left on this database only:

```sql
ALTER DATABASE "LIVE" ALLOW_CONNECTIONS false;
SELECT pg_terminate_backend(pid, 5000) FROM pg_stat_activity
 WHERE datname = 'LIVE' AND pid <> pg_backend_pid();
```

6. Swap both names in one transaction:

```sql
BEGIN;
ALTER DATABASE "LIVE" RENAME TO "LIVE_upgraded";
ALTER DATABASE "LIVE_restored" RENAME TO "LIVE";
COMMIT;
```

7. Fingerprint `LIVE`. Start only an application version that suits the older schema.

**Afterwards:** `LIVE_upgraded` still refuses connections, which protects it. Reopen it only to inspect it or undo the rollback:

```sql
ALTER DATABASE "LIVE_upgraded" ALLOW_CONNECTIONS true;
```

Nothing is dropped at any point. The exact statements that ran, with exit codes, are in `evidence/result.json`.

## Connections and downtime

- **Stopping the application is not enough.** One forgotten session survived it and would have blocked the swap.
- PostgreSQL refuses to rename a database that has any connection (error 55006).
- Blocking applies to administrators too, so an open tool such as pgAdmin must be closed or will be ended.
- The termination statement names one database. Other databases on the server, such as `dineflow_dev`, keep their connections.
- **Measured downtime:** 1.1 s from stopping the application to the completed swap, plus 3.6 s for the full fingerprint check. These are script times on a small, idle database. Restarting the application and doing it by hand take longer.

## What a rollback loses

Everything written after the backup leaves the live name: visits, orders, payments, password changes, new prices and rotated QR codes. The rehearsal wrote one row after the upgrade. It was missing from the live database and present in the retained one, as expected.

**So roll back soon after an upgrade, or not at all.** Once real payments exist, prefer fixing forward.

## Failure drills

| Drill | Result | Safe recovery |
|---|---|---|
| Damaged backup | Restore failed, exit 1. The recovery database stayed empty and the live one was untouched. The checksum also differs | Use a good backup. Nothing to undo |
| Swap while clients are connected | Refused, names unchanged | Block, terminate, try again |
| Second rename fails after the first | Both undone together | Fix the cause, run the swap again |
| Stopped after blocking connections | Live database refuses everyone | `ALTER DATABASE "LIVE" ALLOW_CONNECTIONS true;` |
| Rollback turns out to be wrong | Swapped back; upgraded state live again with the later row | Same swap in the other direction |
| Rolled back a second time | Same exact state, 0 differences | – |

**If the recovered database fails its check after the swap:** keep the application stopped and swap back. Keep both databases until the cause is known.

## Application behaviour after rollback

The current application was run against clones of both databases.

| Action | Recovered | Retained upgraded |
|---|---|---|
| Sign in, all five staff roles | 200 | 200 |
| Public menu, staff floor, owner configuration | 200 | 200 |
| **Open a visit** | **500** | 201 |
| Visits saved | 0 | 1 |

- **Cause, now confirmed from the database log:** `column bills.current_revision_id does not exist`. The earlier report could only infer this.
- Rollback restores data and schema. It does **not** make the current application work on them.
- The failure is easy to miss: sign-in, the menu and the floor all look normal until someone opens a visit.

## Ownership and grants

| Item | Recovered | Retained upgraded |
|---|---|---|
| Database and object owner | `dineflow` | `dineflow` |
| Database access list, connection limit | Default, unlimited | Default, unlimited |
| Encoding and collation | UTF8, en_US.utf8 | Same |

- Object access, schema access and default privileges match the original by hash.
- The backup does **not** contain server logins or their passwords. They stay on the server, so a rollback on the same server needs nothing extra. Recovery on a new server must create `dineflow` first.
- Database-level settings are not in the backup either. The original server has none, checked read-only today. It also has no replication slots, subscriptions or prepared transactions.
- Only the owner with the right to create databases, or an administrator, can rename. `dineflow` is an administrator.

## Fingerprints before and after

"Before" is the restored original state. "Recovered" is the live database after the final rollback.

### Catalogs

| Catalog | Before | Recovered | Result |
|---|---|---|---|
| columns | `347:15a52d7c8e6f577d657b22e3a4863255` | `347:15a52d7c8e6f577d657b22e3a4863255` | Same |
| indexes | `109:cc41dc1c05c56b51e9a66228c1e5d91f` | `109:cc41dc1c05c56b51e9a66228c1e5d91f` | Same |
| constraints | `106:8222bf5493b2db2296f999842d91c376` | `106:8222bf5493b2db2296f999842d91c376` | Same |
| sequences | `0:a2e4822a98337283e39f7b60acf85ec9` | `0:a2e4822a98337283e39f7b60acf85ec9` | Same |
| relationAcl | `142:fbcb82c5fa4643c32b66034e49a71d81` | `142:fbcb82c5fa4643c32b66034e49a71d81` | Same |
| schemaAcl | `1:f9bef582f5ae8c2ef7206bacb75c6b09` | `1:f9bef582f5ae8c2ef7206bacb75c6b09` | Same |
| databaseAcl | `1:33544b92776b0a8dc3f79d9dbfacc9fd` | `1:33544b92776b0a8dc3f79d9dbfacc9fd` | Same |
| defaultAcl | `0:a2e4822a98337283e39f7b60acf85ec9` | `0:a2e4822a98337283e39f7b60acf85ec9` | Same |
| triggers | `0:a2e4822a98337283e39f7b60acf85ec9` | `0:a2e4822a98337283e39f7b60acf85ec9` | Same |
| functions | `0:a2e4822a98337283e39f7b60acf85ec9` | `0:a2e4822a98337283e39f7b60acf85ec9` | Same |
| enums | `54:788b867d15e9b3f2ca9db4b7dd5900e2` | `54:788b867d15e9b3f2ca9db4b7dd5900e2` | Same |

### Properties

| Property | Before | Recovered | Result |
|---|---|---|---|
| passwordHashes | `5:ff9835382ac4d4e7c148c94434861137` | `5:ff9835382ac4d4e7c148c94434861137` | Same |
| staffAccounts | `5:8fe1a15f5799827c0bf7c08db8bd9cf5` | `5:8fe1a15f5799827c0bf7c08db8bd9cf5` | Same |
| staffRoles | `5:92387f9518634903b9bd194b6ff5d55b` | `5:92387f9518634903b9bd194b6ff5d55b` | Same |
| stationAssignments | `4:d265873c313dcbf5be2c78e92b029028` | `4:d265873c313dcbf5be2c78e92b029028` | Same |
| qrLocators | `8:fc25ab2a34e084a6c3f0d4aa834b137d` | `8:fc25ab2a34e084a6c3f0d4aa834b137d` | Same |
| tableConfiguration | `8:420367241cae5624ed8f9ca7eeab1d07` | `8:420367241cae5624ed8f9ca7eeab1d07` | Same |
| menuPrices | `106:3e7ecd4d0fbda642e33e0bb37daeca15` | `106:3e7ecd4d0fbda642e33e0bb37daeca15` | Same |
| menuAvailability | `106:5f7b3033e285430de5f2b498f9abcb86` | `106:5f7b3033e285430de5f2b498f9abcb86` | Same |
| modifierPrices | `25:96d6124f459bde67ec3337625db58aec` | `25:96d6124f459bde67ec3337625db58aec` | Same |
| modifierGroups | `9:725bc668a27147d915f8904a8edeb1d5` | `9:725bc668a27147d915f8904a8edeb1d5` | Same |
| categories | `16:5cdd4935d5074234e6073dd6a47033b9` | `16:5cdd4935d5074234e6073dd6a47033b9` | Same |
| areas | `2:4add2aa0b8ddcfaf4f0230b3abcb4a33` | `2:4add2aa0b8ddcfaf4f0230b3abcb4a33` | Same |
| stations | `4:eb9b3e72a83311bd5f57577b3bf445cd` | `4:eb9b3e72a83311bd5f57577b3bf445cd` | Same |
| restaurantConfiguration | `1:1524f9940c36b1611b4ce5a26887dc0d` | `1:1524f9940c36b1611b4ce5a26887dc0d` | Same |

### All 33 tables

Format: rows, then hash. The second independent hash per table also matches; see the evidence files. The last column is the retained upgraded database.

| Table | Before | Recovered | Result | Rows in upgraded |
|---|---|---|---|---|
| _prisma_migrations | `7 dccea3b5fb2da96904d7d580efe16657` | `7 dccea3b5fb2da96904d7d580efe16657` | Same | 10 |
| audit_logs | `3 74bf23848cac092a41768d5d05724041` | `3 74bf23848cac092a41768d5d05724041` | Same | 4 |
| bill_items | `0 a2e4822a98337283e39f7b60acf85ec9` | `0 a2e4822a98337283e39f7b60acf85ec9` | Same | 0 |
| bills | `0 a2e4822a98337283e39f7b60acf85ec9` | `0 a2e4822a98337283e39f7b60acf85ec9` | Same | 0 |
| dining_areas | `2 853f3d11dd52c73537d22f4c2a35bd67` | `2 853f3d11dd52c73537d22f4c2a35bd67` | Same | 2 |
| dining_sessions | `0 a2e4822a98337283e39f7b60acf85ec9` | `0 a2e4822a98337283e39f7b60acf85ec9` | Same | 0 |
| event_outbox | `0 a2e4822a98337283e39f7b60acf85ec9` | `0 a2e4822a98337283e39f7b60acf85ec9` | Same | 0 |
| foundation_baselines | `0 a2e4822a98337283e39f7b60acf85ec9` | `0 a2e4822a98337283e39f7b60acf85ec9` | Same | 0 |
| guest_bootstraps | `0 a2e4822a98337283e39f7b60acf85ec9` | `0 a2e4822a98337283e39f7b60acf85ec9` | Same | 0 |
| guest_credentials | `0 a2e4822a98337283e39f7b60acf85ec9` | `0 a2e4822a98337283e39f7b60acf85ec9` | Same | 0 |
| idempotency_records | `0 a2e4822a98337283e39f7b60acf85ec9` | `0 a2e4822a98337283e39f7b60acf85ec9` | Same | 0 |
| kitchen_staff_assignments | `4 b8e5fb8adb0b46ca74e7938021d0731d` | `4 b8e5fb8adb0b46ca74e7938021d0731d` | Same | 4 |
| kitchen_stations | `4 9343ef0d3a51ad98606bd040431144fa` | `4 9343ef0d3a51ad98606bd040431144fa` | Same | 4 |
| kitchen_tasks | `0 a2e4822a98337283e39f7b60acf85ec9` | `0 a2e4822a98337283e39f7b60acf85ec9` | Same | 0 |
| menu_categories | `16 bb1ad169a5720399c96024aa65308a96` | `16 bb1ad169a5720399c96024aa65308a96` | Same | 16 |
| menu_items | `106 d87225b21bd43eb5cf49d332a23aa737` | `106 d87225b21bd43eb5cf49d332a23aa737` | Same | 106 |
| menu_variants | `0 a2e4822a98337283e39f7b60acf85ec9` | `0 a2e4822a98337283e39f7b60acf85ec9` | Same | 0 |
| modifier_groups | `9 940201ab23ec8893a4c6b63e76e42bef` | `9 940201ab23ec8893a4c6b63e76e42bef` | Same | 9 |
| modifier_options | `25 506fa172caf948836814d0e6c0b7e8f2` | `25 506fa172caf948836814d0e6c0b7e8f2` | Same | 25 |
| operational_events | `0 a2e4822a98337283e39f7b60acf85ec9` | `0 a2e4822a98337283e39f7b60acf85ec9` | Same | 0 |
| order_item_modifiers | `0 a2e4822a98337283e39f7b60acf85ec9` | `0 a2e4822a98337283e39f7b60acf85ec9` | Same | 0 |
| order_items | `0 a2e4822a98337283e39f7b60acf85ec9` | `0 a2e4822a98337283e39f7b60acf85ec9` | Same | 0 |
| orders | `0 a2e4822a98337283e39f7b60acf85ec9` | `0 a2e4822a98337283e39f7b60acf85ec9` | Same | 0 |
| permissions | `9 3db48b13ecd56ec107488ebd7c8866f4` | `9 3db48b13ecd56ec107488ebd7c8866f4` | Same | 19 |
| restaurant_tables | `8 1e2a0990861040e48bf99daf49f053e6` | `8 1e2a0990861040e48bf99daf49f053e6` | Same | 8 |
| restaurants | `1 1524f9940c36b1611b4ce5a26887dc0d` | `1 1524f9940c36b1611b4ce5a26887dc0d` | Same | 1 |
| role_permissions | `21 7502eff19a02eb9fb7d51440157db548` | `21 7502eff19a02eb9fb7d51440157db548` | Same | 45 |
| roles | `5 4a04f53fe4d6a271cebda6e4ed36f0f1` | `5 4a04f53fe4d6a271cebda6e4ed36f0f1` | Same | 5 |
| service_requests | `0 a2e4822a98337283e39f7b60acf85ec9` | `0 a2e4822a98337283e39f7b60acf85ec9` | Same | 0 |
| staff_sessions | `3 2d97023e63ce7dfa4b8bb75a84019099` | `3 2d97023e63ce7dfa4b8bb75a84019099` | Same | 3 |
| user_roles | `5 1383b739efd63119547143b0e1867dee` | `5 1383b739efd63119547143b0e1867dee` | Same | 5 |
| users | `5 6ef116c90ea1d40c337dd26781a1ae8b` | `5 6ef116c90ea1d40c337dd26781a1ae8b` | Same | 5 |
| waiter_assignments | `0 a2e4822a98337283e39f7b60acf85ec9` | `0 a2e4822a98337283e39f7b60acf85ec9` | Same | 0 |

## Commands

| Step | Exit |
|---|---|
| `sha256sum -c` on the backup | 0 |
| Fingerprints, file and resource baselines, before | 0 |
| `node tools/rollback.mjs` (restore, upgrade, rollback, drills) | 0 |
| `prisma migrate deploy` and the existing seed, inside it | 0, 0 |
| `node tools/compat.mjs` | 0 |
| `node tools/cleanup.mjs` | 0 |
| Fingerprints, file and resource baselines, after | 0 |
| `node tools/reconcile.mjs` | 0 |

Of the 47 logged inner commands, 43 exited 0. The other four are drills that had to fail: damaged restore (1), swap while connected (3), connection while blocked (2), interrupted swap (3).

## Protected resources

| Resource | Before and after |
|---|---|
| 89 protected tables, 4 catalogs | Identical |
| 12 historical verification databases | Identical |
| Repository files, Git HEAD, branch, index, all 26 refs | Identical |
| 120 historical files, build output, earlier packages | Identical |
| Containers, volumes, networks, ports | Identical |

One container, one volume and one network were removed after checking their ownership label. None remain. The backup and both rehearsals' evidence are kept.

## Limits

- The server was isolated and held no other busy databases. On the real server the same statements run beside `dineflow_dev`.
- The rehearsal used the backup taken this morning. A real upgrade needs a **fresh** backup and its own check.
- Rollback was tested with one later row, not with real trading data.
- The recovered database has no planner statistics at first. Running `ANALYZE` afterwards is sensible; it was not tested.
- Losing the whole server or its volume was not rehearsed.
- Sign-in used throwaway passwords on clones. The real password hashes were only compared.

## Before you authorize the original

1. Take and verify a fresh backup, and copy it to a second disk.
2. Agree that nobody uses the database until the upgrade is checked. That keeps the rollback free of data loss.
3. Keep the pre-upgrade backup until you accept the upgrade.
4. The permanent names would be `dineflow_ramanam`, `dineflow_ramanam_restored` and `dineflow_ramanam_upgraded`. The last two exist only if a rollback is needed.
