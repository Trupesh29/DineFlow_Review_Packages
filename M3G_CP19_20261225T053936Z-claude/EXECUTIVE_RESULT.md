# M3G CP19

**M3G CONDITIONAL — TARGETED CORRECTIONS OR ESSENTIAL VERIFICATION REQUIRED — NON-DEPLOYABLE**

Commit `74c0753`, unchanged. No product fault was found.

## Two things stop CP19

| | What | What it needs |
|---|---|---|
| **M3G-N-09** | The M2 gate cannot pass on this commit. Its reverse-order run fails because of two test files that no longer fit together | Your approval of a one-line test correction |
| **Memory** | One step of the M1 gate needs about 4 GiB of free memory. The computer had 3.6 at best | Programs closed, or a fresh start of Windows |

## What passes

| Check | Result |
|---|---|
| Isolation from the protected servers | 314 decisions, 15 checks on real servers |
| M3 gate | 647 of 647 |
| All 55 frozen M3 requirements, each with named checks | 55 of 55 |
| M1 stages 1, 3, 4, 5, 7, one by one | pass; 322 integration tests in one database |
| M2 stages one by one: upgrade, T12, widths, m2d, m2e, m2f, T1 to T8 | pass |
| T12 money, worked out again | exact; one paisa is noticed |
| T3 under load | 20 of 20 |
| T3 on the old gateway | 9 of 10, and the tenth shows the old failure with its cause |

**These single stages do not replace the full gate.** M3-REG-01 stays open.

CP20 was not started: it needs CP19 to pass. Its load program is written, not tried (`prepared-cp20`).
