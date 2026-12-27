# Proposed correction CP20-C01

A working name; not used before. **Nothing here is authorized.** Base: `beb3b47`. No database change, no new package, no new pool size, no redesign.

| Part | Finding | Kind of correction | Risk |
|---|---|---|---|
| D | M3G-N-04 | One log line | Low |
| B | M3G-N-14 | Open bills and history apart | Medium: figures at the top, old bills |
| A | M3G-N-13 | One reload at a time | Medium: every staff screen |
| C | M3G-N-15 | Limit for waiting on a lock, named answer | High: touches money and order changes when they fail |

## Order

| Step | Work | Go on when |
|---|---|---|
| 0 | Check the base; new throw-away copy; tools ready | Everything as recorded here |
| 1 | **D** first, because it names the causes in all later tests | Red, then green; no secret in the log |
| 2 | **B** server and contract, then the page | Every old bill reachable exactly once; summary equal to the paisa |
| 3 | **A** | All cases red, then green, with a real browser |
| 4 | **C**, if you include it | W8 clean; same key gives one order or payment |
| 5 | Load, books and gates on the finished candidate | See VERIFICATION_REUSE_AND_RERUN_PLAN.md |
| 6 | Seal and stop | Independent review, your approval, freeze. Then CP21 |

**Stop and come back to you** if: a database index is needed; W2 still misses 10 s; one phone can fill the pool in spite of C; any money figure differs; the laptop lacks memory; a file outside the list is needed.

If W2 still misses after A and B, the next step I would propose is to ask the blocker questions for all open bills together and not one bill after another. That is not part of this plan.

## Files that may change

| Part | File | Change |
|---|---|---|
| D, C | `apps/api/src/common/filters/http-exception.filter.ts` | Log line; two named 503 |
| D | `apps/api/src/common/filters/http-exception.filter.test.ts` | new |
| B | `packages/contracts/src/billing/index.ts` | Query and answer of the two views; additions only |
| B | `packages/api-client/src/client/api-client.ts` | Two calls |
| B | `apps/api/src/modules/billing/billing.controller.ts` | Query check |
| B | `apps/api/src/modules/billing/billing.service.ts` | `getBills` only |
| B | `apps/api/src/modules/billing/tests/bill-history.int.test.ts` | new |
| B | `apps/operations/src/features/cashier-billing/CashierBillingFeature.tsx` | Two sources, "Load older bills", summary from the server |
| B | `apps/operations/src/features/cashier-billing/CashierBillingFeature.test.tsx` | new |
| A | `apps/operations/src/lib/coalescedRefresh.ts` and its test | new |
| A | `apps/operations/src/lib/realtime.ts` | Uses it |
| C | `apps/api/src/database/prisma.service.ts` | One setting |
| C | `apps/api/src/modules/orders/tests/visit-lock.int.test.ts` | new |
| A, B | `tests/e2e/m3g/billing-live.spec.ts` | new, real browser |
| all | `docs/blueprint/v0.2/API_CONTRACTS.md` | Lines for the two views and the two 503, if you agree |

16 paths: 9 changed, 7 new. Unchanged: schema, migrations, lockfile, guest app, existing tests, gate scripts.

## Going back

Each part can be undone alone, except that the page of B needs the server of B. No data changes, so going back needs no repair.

## Time

My own time on this laptop, if memory allows. Not included: waiting for memory, repeats, the independent review and your decisions.

| Step | Range | Basis |
|---|---|---|
| 0 and 1, D | 20 to 40 min | small |
| 2, B | 45 to 90 min | most files; browser tests |
| 3, A | 40 to 75 min | many timing cases |
| 4, C | 40 to 90 min | open question on the error form |
| 5, targeted load | 1 h 50 to 2 h 30 | CP20 run lengths |
| 5, gates | 55 to 80 min | M2 gate 28 min, M3 gate 19 to 20 min in CP19 |
| 6 | 20 to 30 min | |
| **Total** | **about 5 h 30 to 9 h 15** | without C 40 to 90 min less |
