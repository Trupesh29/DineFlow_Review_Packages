# Architecture decisions D-D01 to D-D10

Status of every row: **recommendation only; no schema authorized.** Line references are to commit b2ae031.

## The three ways to make a number

| | A. One native sequence (D-08) | B. One native sequence per restaurant | C. Counter row per restaurant |
|---|---|---|---|
| Follows D-08 / M3-MIG-01 | Yes | Partly: many sequences, created over time | No |
| Unique under concurrency and several processes | Yes | Yes | Yes |
| Orders wait for each other | No | No | Yes, from allocation until commit |
| Rolled-back order | Leaves a gap | Leaves a gap | No gap |
| New restaurant | Nothing to do | `CREATE SEQUENCE` at runtime, needs DDL rights | A row, created eagerly or on first order |
| Numbers per restaurant run 1, 2, 3 | Only while one restaurant is active | Yes, with gaps | Yes |
| New deadlock with today's lock order | No | No | **Yes**, see below |
| Prisma model | None; drift behaviour must be tested | None | Ordinary table |

**Deadlock in C, derived from source, not executed.** POS locks its dishes `FOR UPDATE` (`menu-quotation.service.ts:101-111`, called at `order-acceptance.service.ts:235`) and only then takes a number (`:243`). A guest order takes its number (`orders.service.ts:305`) and only then inserts its lines (`:315-338`), whose foreign key needs a share lock on the same dishes. With a counter row, POS holds the dish and waits for the counter while the guest holds the counter and waits for the dish. C would therefore need the M3-SYNC-06 fix first.

**Recommendation: A.** DineFlow has one active restaurant (AGENTS.md rule 16), so under A that restaurant already has the series to itself. If a second restaurant is ever active, both draw from one series and each sees larger gaps; uniqueness is unaffected.

## Decisions

| ID | Source evidence | Recommendation | Main alternative | Risk | Open question | Owner approval |
|---|---|---|---|---|---|---|
| D-D01 restaurant-scoped, no daily reset | Unique index is (restaurant_id, display_number): `schema.prisma:670`, M2C `migration.sql:146` | No reset: adopt. Scope: uniqueness stays per restaurant, the series is database-wide | B or C | A second restaurant sees gaps | Must each restaurant's numbers run 1, 2, 3? | **Yes, OD-1** |
| D-D02 atomic, database-backed | D-08; table above | A | C, after M3-SYNC-06 | Prisma drift report | See MIGRATION_BLUEPRINT.md section 3 | **Yes, OD-1** |
| D-D03 `ORD-` and at least six digits | Column is TEXT with no length limit (M2C `:21`); contract is `string` (`contracts/src/orders/index.ts:163`) | `nextval(...)::text`, then `padStart(6, '0')` on the string. Seven digits and more print in full. BIGINT, `NO CYCLE` | Format in SQL | SQL `lpad(x, 6, '0')` cuts longer numbers: do not use. `Number` loses precision above 2^53: do not use | None | With OD-1 |
| D-D04 keep historical identifiers | No code parses, sorts by or searches for a number (SOURCE_INVENTORY.csv) | No update of any existing row | None acceptable | None found | None | With OD-1 |
| D-D05 starting value | Ramanam holds 0 orders. Old form `ORD-HHMMSS-nnn` has a second hyphen and cannot equal the new form | Start at 1, plus a read-only check before deployment for `^ORD-[0-9]{6,}$`. Any match stops the deployment for an owner decision | Compute a start from existing data in the migration | A restored or foreign database could hold such a number; the unique index then refuses it | None for Ramanam | With OD-1 |
| D-D06 place of allocation | Guest `orders.service.ts:305`, POS `order-acceptance.service.ts:243`; both follow the idempotency lookup, visit check and quotation | Keep this place | Allocate first | Failures after allocation leave gaps | None | No |
| D-D07 uniqueness, idempotency, isolation | One shared function, two callers | Keep the index, the function boundary and the callers | None | A later writer that bypasses the function | None | No |
| D-D08 additive migration | 10 applied migrations, all immutable | One new file with one statement | None | See MIGRATION_BLUEPRINT.md | None | With CP08 authorization |
| D-D09 API and UI unchanged | String in contracts and every screen | No contract or screen change | None | Tests that expect the old form | None | No |
| D-D10 retire the old allocator | `order-number.ts:5-18`, `:33-43` | Remove the clock, random start, advisory claim and 1,800-step walk in CP09. No fallback | Keep as fallback | A fallback would hide a broken sequence | Keep the 503 code? Recommended: yes, for a missing, forbidden or exhausted sequence | No |

## Owner decisions needed

- **OD-1.** Approve D-08 formally as written (A), or choose per-restaurant numbering (B or C) and amend D-08.
- **OD-2.** Place the 12 registered M3D requirements that this order does not cover. Recommended: add M3-SYNC-06 to M3D CP09, since it is the same path and small; put guest workflow, notes and D-09 in later M3D checkpoints.
