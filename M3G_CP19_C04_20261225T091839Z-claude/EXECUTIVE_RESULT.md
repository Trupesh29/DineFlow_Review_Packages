# M3G CP19 C04: the full M2 gate passes

**All CP19 gates are AUTHOR_VERIFIED on the scratch commit. CP19 is complete only when the one-line test correction is reviewed and committed. NON-DEPLOYABLE.**

Commit `6795f6fa6ed4837d9c455ed21f38303cc2e14b8a`, tree `689a3a2b7f87a32e811038a1ea355d4be40ea32a`, only in the throw-away copy: frozen `74c0753` plus one changed line in one test.

| Stage of the full M2 gate | Result | Seconds |
|---|---|---|
| preflight | PASS | 3 |
| m2_unit_and_negative_controls | PASS | 3 |
| m1_foundation_complete | PASS | 928 |
| altorder_integration | PASS | 88 |
| m2g_concurrent_master | PASS | 250 |
| m2g_responsive_and_a11y | PASS | 67 |
| m2f_upgrade | PASS | 24 |
| m2d_browser | PASS | 23 |
| m2e_browser | PASS | 28 |
| m2f_browser | PASS | 34 |
| m2g_isolated_scenarios | PASS | 212 |
| post_run_reconciliation | PASS | 0 |

- Exit 0 after 28 minutes. Nothing reused. 0 blocking gaps. The gate itself calls the run acceptable.
- **M1 inside it:** stages 1, 2, 3, 4, 5 and 7 pass.
- Tests: 1,081 Vitest, 137 Node, 21 browser; 0 failed, 0 skipped, 0 flaky.
- **Money of T12,** worked out again: exact. Gross 301500, adjustments 57000, net 244500, CGST 6113, SGST 6113, payable and paid 256726, nine receipts, change 14750. One paisa is noticed.
- Isolation: 498 noted Docker requests, 0 refused.
- M3 gate on the same commit: 647 of 647 (`M3G_CP19_C02_20261225T080731Z-claude`).

## Two things to know

1. **Rule 12, approved by the owner:** the container of M1 stage 2 saw 4 of 12 cores. Used exactly once. Gate files, command, tests, expectations and time limits are unchanged. The same unit tests also ran with all cores in stage 3.
2. **Memory:** one look of 331 was under 0.7 GiB (0.17), at one moment only.

## The first start in this package failed

M1 stage 7 stopped because of a leftover lock file of Vite from my single run in the morning. After the restart of Windows its process number belonged to a system service. Four such files were checked and removed in the copy (`evidence/stale-locks.json`). The passing run is a complete new one.
