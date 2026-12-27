# Migration verification

| Area | Result | Evidence |
|---|---|---|
| Upgrade with real history: T6 played with the M3C build, two restaurants, old numbers, 2 receipts | 24 of 24 | `evidence/migration/upgrade.json` |
| The sequence: 10,000 numbers from 4 processes, rollback, restart, limits, rights, backup | 15 of 15 | `evidence/migration/sequence.json` |
| M3C build on the new schema: T1 and T3 | 8 of 8 | `evidence/migration/old-app.json` |
| Fresh installation and seed | 4 of 4 | `evidence/migration/fresh-seed.json` |

## The check before the migration

`apps/api/prisma.config.ts` runs `order-sequence-preflight.mjs` before every `migrate deploy` and `migrate dev`. Any refusal stops the command before its first statement; tests show that data and migration history stay the same.

- **Mandatory for:** every use of the project's Prisma configuration.
- **Not covered:** raw SQL, or Prisma with another configuration file. Then PostgreSQL still refuses a taken name (42P07), and the unique index refuses a repeated number.
- **Between check and statement:** no DineFlow version before CP09 can write a number of the new form, and the approved procedure stops every process first.

## What Prisma does when the statement fails

Nothing is created. An unfinished history entry remains, and later deploys stop with P3009. After the cause is removed: `migrate resolve --rolled-back 20261224130000_m3d_order_display_number`, then deploy. Tested.

## Order of a future real migration (separate authorization, CP03-F-03)

1. Stop every DineFlow process. 2. Full backup. 3. `migrate deploy`, which checks first. 4. Claim-transition preflight of the new version. 5. Start the new version.

The claim-transition preflight accepts only the exact migration list of its own version: the M3C one refuses 11, the new one refuses 10. That is its purpose and was not changed. It does not mean the M3C application cannot use the data; it can.

## Backup and recovery

A full backup restores rows and position together. A restore **without the position** begins at 1 again and is unsafe. An operator then sets the position to the highest number of the new form, after checking it is below the BIGINT maximum. The application never does this itself.

A separate application role needs `GRANT USAGE ON SEQUENCE public.order_display_number_seq` and nothing more (hosting item G06).
