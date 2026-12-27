# Architecture decision: order numbers without collisions

Written 2026-12-23T19:00:16Z, before any CP05-C01 edit.

## Observed facts
| Fact | Where (CP05 candidate) |
|---|---|
| Number = UTC time to the second plus a random 100 to 999 | `apps/api/src/modules/orders/order-acceptance.service.ts:35-41` |
| Unique per restaurant, forever; the same second on another day shares the 900 values | `migrations/20261213190000_m2c_ordering_engine/migration.sql:146`, `schema.prisma:670` |
| Two product paths create orders: guest and staff POS. The third (first order) was retired by CP05 | `orders.service.ts:304`, `order-acceptance.service.ts:280` |
| Test-only creators use their own `OLD-…` numbers | `src/testing/guest-admission.ts:66`, `tests/e2e/m3b/historical-order.ts`, `verify-m2f-upgrade.mjs:127` |
| Neither path handles a duplicate; the violation aborts the transaction: HTTP 500, nothing stored | same lines |
| No consumer parses the number; all only show it | guest: `GuestOrdersView.tsx:135`, `orderSubmission.ts:78`; operations: `WaiterFloorPanel.tsx:532`, `ReleasePhoneForm.tsx:134`, `UnverifiedOrderNotice.tsx:28`, `WaiterOrderInboxPanel.tsx`, `WaiterPosPanel.tsx:178,211`; API: kitchen, service and billing read it as a label |
| Lock order: idempotency (advisory), table, visit, credential or order, menu items, bill | `find-idempotency-record.ts`, `pending-order.ts` |
| The database has no sequence or counter usable for numbers | schema, 10 migrations |
| **Frozen M3D decision D-08:** `ORD-000123` from a new sequence, never reset; one additive migration (M3-SYNC-07, M3-MIG-01) | `M3A_DECISION_REGISTER.md:53`, `M3A_DATABASE_MIGRATION_PLAN.md` |

## Does the correction need a migration?
**The frozen end state does. Correcting the defect does not.** D-08 changes the format and adds a sequence; this order authorizes neither, so both stay in M3D. The required behaviour of M3-S12 (all unique, no 500, historical numbers unchanged) and the regression assertions of R04I-C-02 can be met with today's schema and today's format. If the owner reads the finding as "sequence or nothing", this correction must be rejected and M3D brought forward instead.

M3A rejected "random with retry" because a failed insert aborts the whole PostgreSQL transaction. That reason does not apply here: a taken number is skipped by `ON CONFLICT DO NOTHING`, which raises no error.

## Chosen design
One function, used by both paths, inside the order's own transaction:
1. Start with the number of today's rule.
2. Claim that number with `pg_try_advisory_xact_lock` (own lock space, two integers). It answers at once. If another open transaction holds it, go to the next number.
3. Insert with `ON CONFLICT DO NOTHING`. Stored: done. Already used, by anyone, on any day: go to the next number.
4. "Next" is the next of the 900 values, then the following second. After 1,800 numbers: refuse with 503 and store nothing.

## Invariants and why they hold
| Invariant | Reason |
|---|---|
| No two orders share a number | The unique index stays the only judge |
| No collision can fail an order | A taken number is skipped without an error; the walk is deterministic, so even a constant random source finds a free one |
| Works across processes and restarts | All state is in PostgreSQL |
| No new deadlock | The claim never waits. A claimed number cannot be in another open insert, so the insert does not wait for one either. The old plain insert **could** wait there while holding menu locks |
| Lock order unchanged | A lock that is never waited for has no place in the order (as M3A says of the sequence) |
| Rollback leaves nothing | Claim and insert end with the transaction; the number is free again |
| Idempotency unchanged | The key is checked before, stored after, in the same transaction |
| Format and history unchanged | Same `ORD-HHMMSS-nnn`; no stored number is touched |

The second in the number may be one later than the real one when 900 numbers are used up. It is a label.

## Rejected
| Alternative | Why not |
|---|---|
| Sequence, `ORD-000123` (D-08) | Best end state; needs a migration and a new format: M3D |
| Counter row per restaurant | Schema change; every order waits for the previous one |
| Blocking advisory lock per restaurant | Would wait while menu rows are held: a new deadlock |
| Savepoint and retry of the plain insert | Still waits for the other transaction; harder through Prisma |
| More random digits | Less likely, still possible; changes the format; excluded by the order |
| Repeating the whole order request | Excluded by the order; hides the fault |
| Number derived from the order's UUID | Too long to read aloud, or not unique when shortened |

## Still M3D
D-08 with its format and sequence, M3-SYNC-07 as frozen, M3-MIG-01 (M3-I-MIG-01 to 03), the Prisma drift check, M3-S12, M3-T02 and M3-T11 as M3D acceptance. Receipt numbers are not touched (F-NEW-08, M3F).
