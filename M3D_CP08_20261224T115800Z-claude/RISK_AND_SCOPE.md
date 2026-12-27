# Risk and scope (R1)

| File | Why |
|---|---|
| `apps/api/prisma/migrations/20261224130000_m3d_order_display_number/migration.sql` | The approved statement, one line, LF |
| `scripts/verification/m3/order-sequence-preflight.mjs` | The check for taken numbers and names |
| `scripts/verification/m3/order-sequence-preflight.test.mjs` | 6 tests |
| `apps/api/prisma.config.ts` | Makes the check unavoidable for `migrate deploy` and `migrate dev` |
| `scripts/verification/m3/claim-transition-preflight.test.mjs` | Expected migration count 10 to 11 |
| `scripts/verification/m3/m3b-registry.mjs` | Registers the new tests |

No order code, contract, screen, schema.prisma or dependency changed. The running application still uses the old numbers: **not deployable by itself.**

| Risk left | Level |
|---|---|
| Prisma does not notice a missing sequence | Low; CP09 answers 503 and stores nothing |
| Prisma used with another configuration file skips the check | Low; two database rules remain |
