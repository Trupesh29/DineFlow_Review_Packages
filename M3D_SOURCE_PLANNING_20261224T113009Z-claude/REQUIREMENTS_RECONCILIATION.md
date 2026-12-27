# Requirements reconciliation

`M3A` below = `F:\DineFlow-Review-Packages\M3A_20261223T093930Z-claude`.

## 1. What the controlling texts say

| Source | Exact text |
|---|---|
| `M3A_DECISION_REGISTER.md:53` | "D-08 \| Order number format \| `ORD-000123` from a database sequence, never reset, gaps allowed \| M3D" |
| `M3A_DATABASE_MIGRATION_PLAN.md:7` | "M3 needs **one additive migration**, in M3D, for order display numbers." |
| same, `:22-26` | PostgreSQL sequence: blocking "None", gaps "After a rolled-back order", "**Recommended**". Counter row per restaurant: "Every order in the restaurant waits for the previous one to commit"; "Slower, and adds a lock to reason about" |
| same, `:31` | `CREATE SEQUENCE "order_display_number_seq" AS BIGINT START WITH 1;` |
| same, `:36` | "**Proposed format:** `ORD-000123`, at least six digits, never reset (D-08)." |
| same, `:39`, `:41` | "Gaps are normal. It is a label, not an accounting series." / "Historical numbers are not rewritten. The existing unique index stays." |
| `M3A_REQUIREMENTS_MATRIX.md:72` M3-SYNC-07 (P1) | "Order display numbers are allocated uniquely by the database; historical numbers are kept" |
| same, `:114` M3-MIG-01 (P1) | "One additive migration; applied migrations untouched; historical rows unchanged" |
| same, `:115` M3-MIG-02 (P1) | "The previous application still works on the new schema, so rollback is possible" |

| Question | Answer |
|---|---|
| Native sequence, or a logical counter? | Native `CREATE SEQUENCE` / `nextval`. The counter row was considered there and advised against |
| Scope | One sequence for the database, not one per restaurant. This follows from the single SQL statement; no text says "global" |
| Start | 1 |
| Gaps | Allowed |
| Width | At least six digits; no upper width stated |
| Reset | Never |
| Approved? | **No approval record was found.** D-08 stands under "Open, not blocking M3A" (`:49`), not in the "Approved" table (`:5-21`). The M3B and M3C freezes carry it forward as an obligation. Treat it as the controlling recommendation awaiting formal approval |

## 2. Conflict with the provisional directions

| Direction | D-08 / M3A | Conflict |
|---|---|---|
| D-D01 restaurant-scoped | One database-wide series | **Yes** |
| D-D02 counter, conditional on D-08 | Native sequence | **Yes**, if read as a counter row |
| D-D05 start above the highest existing sequential number | Start at 1 | Only where such numbers exist. None exist in the protected Ramanam database (0 orders) |
| D-D03, 04, 06, 07, 08, 09, 10 | Consistent | No |

The blueprint follows D-08 and describes the counter as the alternative. It does not choose against D-08. **Owner decision OD-1.**

## 3. M3D scope: this order covers 4 of 16 registered requirements

| Requirement | In CP08/CP09 as ordered |
|---|---|
| M3-SYNC-07, M3-MIG-01, M3-MIG-02 | Yes |
| M3-FIN-01 (P0) | Yes, as an unchanged-behaviour re-proof |
| M3-SYNC-06 (P2): "Concurrent orders for the same dishes cannot deadlock" | **Not placed.** It is on the same order path. See LOCK_AND_TRANSACTION_MAP.md |
| M3-GST-01 to 06 | **Not placed** |
| M3-GST-07 (P3), only if D-09 is approved | **Not placed**; D-09 is open |
| M3-NOTE-01, 03, 04, 05 | **Not placed** |

M3D cannot be declared complete on numbering alone. **Owner decision OD-2.**

## 4. Identifiers

- CP08 and CP09 are free in the M3 chain (CP01 to CP07 used). M2G already uses CP01 to CP09 for simulation checkpoints, so write "M3D CP08" and "M3D CP09".
- MD-01 to MD-24 are **proposed test IDs**, not registry requirements. ACCEPTANCE_LEDGER.csv maps each one.
- "D-D01 to D-D10" are the owner's provisional labels, not register entries.
