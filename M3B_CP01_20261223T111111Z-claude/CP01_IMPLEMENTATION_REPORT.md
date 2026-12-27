# M3B CP01: POS financial safety correction

**Verdict: `M3B CP01 IMPLEMENTATION PASS — READY FOR INDEPENDENT POS SAFETY REVIEW`**

This is not M3B acceptance and not permission to commit. Changes are uncommitted on Trupesh2.

## Summary

| Question | Answer |
|---|---|
| Was F-NEW-01 real? | Yes. Reproduced on all three paths: ₹336 charged to the wrong visit each time ([proof](FAILING_REPRODUCTION.md)) |
| Is it corrected? | Yes, in the uncommitted candidate. The same tests write nothing to any wrong visit |
| What changed? | One application file, plus two new test files |
| API, schema, permissions, dependencies? | Unchanged |

## The correction

File: `apps/operations/src/features/waiter-pos/WaiterPosPanel.tsx`, 86 lines added, 23 removed.

1. **Pin.** The first dish ties the order to the visit id, not to the table number.
2. **No silent move.** While that visit has dishes, an open options window or an unanswered order, the screen stays on it.
3. **Blocked and explained.** If the visit is not open, Confirm is off and a warning says so. The dishes stay until staff press **Discard these dishes**.
4. **Checked again at sending.** The confirmed visit and dishes travel with the request. If either changed, or the visit is no longer open, nothing is sent.
5. **Late answers** change the order on screen only if it belongs to the same visit.
6. **Unanswered orders** keep their own key and visit. Discarding dishes does not remove that record and never resends.

The server stays the authority. It refuses orders for a visit in checkout, and the screen then refreshes.

## Tests on the final candidate

| Check | Result |
|---|---|
| M3-U-POS-07, component tests | 19 of 19 |
| M3-E-POS-06, browser, API and database | 9 of 9 |
| Existing lost-answer tests, unchanged | 7 of 7 |
| Operations types and lint | Clean |
| Repository lint (`apps`, `packages`) | Clean |
| API integration suite, with R04 reconciliation and idempotency | 69 of 69 |
| Existing M2 browser scenarios T1 to T8 on the corrected build | 8 of 8, same amounts as before |

**The nine browser tests:** four retarget paths; checkout before the screen hears of it (server 409, nothing written); a committed order whose answer was lost, then checkout; discard and a new order; widths 320, 390, 768, 1024 and 1440; and roles (anonymous 401, kitchen and cashier 403, waiter during checkout 409).

For blocked paths, every counted record is identical before and after: orders, lines, quantities, kitchen tasks, bill lines, totals, payments, receipts, audit, outbox and idempotency. For path 2, exactly one order of two Rasam at 33600 paise reaches the intended visit and none reaches the other.

## Runs that did not count

Both are preserved. No test limit was raised and no assertion was relaxed.

| What happened | Cause | Resolution |
|---|---|---|
| Three original-code runs stopped with `fetch failed` | My test gateway closed connections after 6 idle seconds. A sweep reproduced it in 25 of 150 attempts, always `ECONNRESET` | Longer idle limit in the gateway; then 0 of 150 |
| Four corrected runs and one original run hit the 30 s limit | The computer was at 100% CPU from other programs. Even a test without a browser took 13 s instead of 2 | Run one at a time, unchanged: about 3 s each |

**A lead for RAM-UPG-F01, not a resolution.** Its symptom was also `fetch failed`. There the gateway and test shared one process, and a sweep in that arrangement did not reproduce it. Its cause stays unknown and M3-G-REG-04 is still needed.

## What remains

| Item | Where |
|---|---|
| Switching tables or leaving the POS tab still drops an unsent order, as before | M3E |
| After leaving the POS tab, an unanswered order whose visit has closed is no longer shown there. The record is kept, and the order, if saved, is in the order list | M3E |
| R04I-C-01, the earlier-order warning can be off screen | M3E |
| R04I-C-04: the cart is no longer trimmed by another visit's answer. Its full acceptance is **not claimed** | M3E |
| Two tabs of one staff member sending at once (M3-S19) | M3E |
| **New, P3 proposed:** disabled buttons do not look dimmed anywhere in the operations app. The style exists in the shared button but is missing from the built CSS. It was there before this change | Owner decision |

**Not run:** the full M1 and M2 gates, phone checks and every other M3 test.

## Protected resources

| Resource | Result |
|---|---|
| 95 protected tables, 4 catalogs, 12 historical databases | Identical |
| 1118 earlier untracked files, 120 historical files | Identical |
| Git HEAD, index, 26 refs, 11 tags | Identical |
| Build output, containers, volumes, networks, ports, earlier packages | Identical |

The isolated container, volume and network were removed after an ownership check. The corrected build was made outside the repository, so `apps/operations/dist` is still the original.

## Next

Independent review with the [handoff](ANTIGRAVITY_REVIEW_HANDOFF.md). CP02 has not been started.
