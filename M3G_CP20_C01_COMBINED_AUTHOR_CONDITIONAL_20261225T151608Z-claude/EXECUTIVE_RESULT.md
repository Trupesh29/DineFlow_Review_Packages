# M3G CP20-C01: stopped at the gate for part C1

**M3G CP20-C01 CONDITIONAL — C2 ARCHITECTURE DECISION REQUIRED**

A, B, C1 and D are built and tested in the throw-away copy. The gate for C1 stopped the work as you ordered.

| Probe | Rounds | Others that failed | Slowest answer to others |
|---|---|---|---|
| W8: 12 changes on a visit locked for 5 s | 5 | **none** (CP20: 8, 17, 11, 14, 14) | 1.7 s |
| 60 orders at once from one phone | 5 | **none** of 800 | 2.4 s |
| The same 60 orders, and the visit is held for 5 s | 5 | **31, 34, 36, 34, 34** of 160 each | 4.8 s |

| Part | State |
|---|---|
| A, one reload at a time | Works in tests. W2 not run |
| B, bills in pages | Works in tests; totals equal to the paisa. Large history not measured |
| C1, lock limit | W8 clean, no longer stuck. **Not enough for the hardest probe** |
| D, error log | Works, and explained the failure at once |

Of 40 planned checks: 21 AUTHOR_VERIFIED, 6 PARTIAL, 12 NOT_RUN, 1 FAILED: STOP.

**Not run:** W0 to W6, W9, polling, the full gates, T1 to T8, real browser. Nothing was placed in the repository; it is unchanged at `beb3b47`. NON-DEPLOYABLE. CP21 has not begun.
