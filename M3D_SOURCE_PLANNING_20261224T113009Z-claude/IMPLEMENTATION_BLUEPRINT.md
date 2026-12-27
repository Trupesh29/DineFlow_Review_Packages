# Implementation blueprint: M3D CP08 and CP09

Assumes OD-1 = D-08 as written. Nothing here is authorized. Neither checkpoint may be deployed alone.

## CP08: database foundation

The running application does not change. Orders still use the old allocator.

| File | Need | Purpose | Risk |
|---|---|---|---|
| `apps/api/prisma/migrations/<timestamp>_m3d_order_display_number/migration.sql` | Required | The sequence | Low |
| `apps/api/src/modules/orders/order-number.ts` | Required | Add `nextOrderNumber(tx)`: allocate, format, map failure to 503. No caller yet | Low |
| `apps/api/src/modules/orders/tests/order-sequence.int.test.ts` | Required, new | Format, width, exhaustion, missing sequence, concurrency, gaps | Low |
| `scripts/verification/m3/verify-m3d-upgrade.mjs` | Required, new | Fresh install, upgrade from M3C with history, old build on new schema, drift, failure and recovery. Pattern: `verify-m2f-upgrade.mjs` | Medium |
| `scripts/verification/m3/claim-transition-preflight.test.mjs` | Required | Count 10 becomes 11 (`:91`) | Low |
| `apps/api/package.json` | Required | `test:int:raw` names every file; the new suite is otherwise never run | Low |
| `scripts/verification/m3/m3b-registry.mjs` | Required | Register the new suite and its count | Low |
| `.gitattributes` | Conditional | None exists. Only if review wants the LF rule enforced for the new file; no effect on old migrations may result | Medium |
| `apps/api/prisma/schema.prisma` | Not expected | Only if OD-1 selects the counter | - |

**First step of CP08: the drift test** (MIGRATION_BLUEPRINT.md section 3). Stop there if it fails.

## CP09: switch every writer, retire the old allocator

| File | Need | Purpose | Risk |
|---|---|---|---|
| `apps/api/src/modules/orders/order-number.ts` | Required | `createNumberedOrder` uses the sequence; remove clock, random start, advisory claim and walk | **High**: every order passes here |
| `apps/api/src/modules/orders/orders.service.ts` (`:305`) | Required | Drop the unused time argument; same position | Medium |
| `apps/api/src/modules/orders/order-acceptance.service.ts` (`:243`) | Required | Same | Medium |
| `apps/api/src/modules/orders/tests/order-number.int.test.ts` | Required | Replace checks of the old form and walk. Keep uniqueness, replay, relationships, restart, duplicate refusal and nothing-stored | Medium |
| `scripts/verification/m3/m3b-registry.mjs` | Required | New count, with a written reason for each removed check | Low |
| `apps/api/src/modules/menu/menu-quotation.service.ts` (`:110`) and a two-visit test | Conditional on OD-2 | M3-SYNC-06 | Medium |
| Contracts, guest and operations screens | Not expected | String stays a string | - |
| Release-package two-process tool | Outside the repository | Expects the old form; needs a new-form copy | Low |

Test fixtures that insert their own numbers (`OLD-…`, `DF-M2E-…`) stay as they are; they stand for history.

## Order of work and size

| Step | Size | Depends on |
|---|---|---|
| 1. Drift test | Small | OD-1 |
| 2. Migration and `nextOrderNumber` with tests | Small | 1 |
| 3. Upgrade harness | Largest part of CP08 | 2 |
| 4. Switch and test rewrite | Medium | CP08 reviewed |
| 5. Mutation checks | Medium | 4 |
| 6. Final author run | Longest wait: the M2 gate alone took about 23 minutes before | 5 |

Critical path: OD-1, drift, harness, switch, final run. The code is small; the proof is the work.

## Final author run (CP09)

Clean copy of the exact candidate: install from the lockfile, generate, typecheck, lint, build; affected units; **full** API integration; M3 gate; browser suites m3b and m3c; T1 to T8 unadapted; upgrade harness; two-process run. Preflight: at least 2 GiB free memory, processor below 70 %, C/D/F at least 8/5/10 GiB free.

## Acceptance

Antigravity accepts CP08 and CP09 together, independently. Then owner freeze, then one local commit by Antigravity under the Trupesh29 identity without AI trailers. Any P0 or P1 blocks. A P2 needs a fix or a written owner deferral. A P3 is recorded.
