# Recovery acceptance stage timings

Run 20261221T042529Z-8e58b14d started 2026-12-21T04:25:29.732Z, finished 2026-12-21T04:43:32.054Z, status **FAIL**, command exit 1.

| Stage | Status | Seconds | Child run |
|---|---|---:|---|
| preflight | PASS | 3.0 | — |
| m2_unit_and_negative_controls | PASS | 2.8 | — |
| m1_foundation_complete | PASS | 693.0 | 20261221T042536Z-1b5ad52b |
| altorder_integration | PASS | 111.8 | 20261221T043708Z-4d4ec3b8 |
| m2g_concurrent_master | PASS | 106.0 | 20261221T043902Z-9fa27860 |
| m2g_responsive_and_a11y | PASS | 22.2 | 20261221T044047Z-385d8a55 |
| m2f_upgrade | REUSED_VALID | — | 20261217T153140Z-fe12082c |
| m2d_browser | PASS | 29.8 | 20261221T044109Z-11bfc01a |
| m2e_browser | PASS | 37.6 | 20261221T044139Z-6ed020a7 |
| m2f_browser | PASS | 44.7 | 20261221T044216Z-60cba02b |
| m2g_isolated_scenarios | FAIL | 28.1 | — |
| post_run_reconciliation | PASS | — | — |

The reused M2F populated-upgrade stage has no fresh duration. The isolated scenarios stage stopped at T1 after its mandatory zero-5xx assertion failed; T2–T8 did not run.
