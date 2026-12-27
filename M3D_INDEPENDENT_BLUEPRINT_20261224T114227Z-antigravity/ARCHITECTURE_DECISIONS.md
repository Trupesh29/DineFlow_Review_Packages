# M3D Architecture Decisions (Independent Assessment)

Status: **REVIEW ONLY — awaiting owner decisions; NO schema or implementation authorized.**

## Mechanism Comparison
| Criterion | A. Single Native Sequence (D-08) | B. Per-Restaurant Native Sequence | C. Per-Restaurant Counter Row |
|---|---|---|---|
| Follows D-08 / M3-MIG-01 | Yes | Partially (runtime DDL) | No |
| Multi-process uniqueness | Yes | Yes | Yes |
| Cross-order blocking | None | None | Yes (holds row lock until commit) |
| New deadlock risk | None | None | **Yes** (POS dish lock vs guest counter lock) |
| Rolled-back order | Gap (allowed by D-08) | Gap | No gap |
| Multi-restaurant gaps | Shared series (larger gaps if >1 active) | Per-restaurant | Per-restaurant |
| Runtime DDL required | No | Yes (`CREATE SEQUENCE` per restaurant) | No |
| Prisma model impact | None (drift must be tested in CP08) | None | New table + relation + client regen |

**Recommendation: Option A** (single native PostgreSQL `BIGINT` sequence `"public"."order_display_number_seq"`, `START WITH 1`, `INCREMENT BY 1`, `NO CYCLE`, `CACHE 1`). Under `AGENTS.md` Rule 16 (Ramanam single active restaurant), Option A yields clean sequential numbers with zero blocking and zero new deadlock surface.

## D-D01 through D-D10 Reconciliation
- **D-D01 (Namespace):** Conflict if interpreted as per-restaurant series. Uniqueness stays `(restaurant_id, display_number)`; sequence series is database-wide (**Owner decision OD-1**).
- **D-D02 (Mechanism):** Native `nextval` (Option A), NOT transactional counter row (**Owner decision OD-1**).
- **D-D03 (Format):** `ORD-` + `row.n.padStart(6, '0')` on string returned by `nextval(...)::text`. Minimum 6 digits (no cap above 999999); never JS `Number` (loses precision > `2^53`), never SQL `lpad` (truncates > 6 digits).
- **D-D04 (Historical IDs):** Immutable; zero rewrite of old `ORD-HHMMSS-nnn` rows.
- **D-D05 (Start value):** `START WITH 1` plus fail-closed read-only preflight rejecting any existing `^ORD-[0-9]{6,}$` row (**Owner decision OD-1**). Ramanam verified `orders=0`, `sequences=0`.
- **D-D06 (Allocation point):** Keep at order insertion step (after idempotency, visit lock, and quotation); sequence consumption is non-transactional (gaps allowed).
- **D-D07 (Uniqueness & idempotency):** Keep existing unique index `(restaurant_id, display_number)` and idempotency advisory lock.
- **D-D08 (Additive migration):** Single new migration file, single `CREATE SEQUENCE` statement, LF line endings, no modification to the 10 historical migrations.
- **D-D09 (Contracts & UI):** Unchanged (`displayNumber: string`).
- **D-D10 (Retire old allocator):** Remove clock/random/advisory-lock/1800-step loop from `order-number.ts` in CP09 with **no fallback**; retain `503 ORDER_NUMBER_UNAVAILABLE` for missing/forbidden/exhausted sequence.
