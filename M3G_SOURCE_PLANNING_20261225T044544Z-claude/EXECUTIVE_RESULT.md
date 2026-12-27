# M3G: analysis and blueprint

**M3G SOURCE ANALYSIS, REQUIREMENTS RECONCILIATION AND VERIFICATION BLUEPRINT COMPLETE — READY FOR INDEPENDENT BLUEPRINT REVIEW — NO IMPLEMENTATION AUTHORIZED**

Baseline `74c0753`. Everything at run time is NOT_RUN.

## Scope

**Three registered requirements:**

| Id | Priority | What |
|---|---|---|
| M3-REG-01 | P0 | M1, M2 and R04 suites pass |
| M3-REG-03 | P2 | The unexplained T3 failure is tested again, at least 20 times |
| M3-MAN-01 | P1 | 16 checks on real phones |

**Corrections to the freeze notes:**

- `M3-G-REG-04` is the T3 repeat. It is not a load test and not the M1/M2 gates.
- `M3-PH12` is one of 16 phone checks, not all of them.
- **Load has no M3 requirement.** Targets exist in the TRD as proposals. You decide.
- `M3-T12`, eight tables at once, also belongs here.

## Main results

1. **No product change is needed for M3G,** as far as the source shows.
2. **The old gates may not run as they are.** They write to shared servers. An adapter outside the repository solves it; no gate changes.
3. **M2 would fail in a clean copy** and would test old code on uncommitted changes. Both are planned for.
4. **One M2 run contains the whole M1 gate, T12 and T1 to T8.**
5. **T3 has a lead:** an idle connection closed by the old test gateway. Not proven.
6. **Events make the load, not polling.** One exception: the order inbox asks every 4 seconds without need.
7. **D-C02 and C06-F-03:** keep now, remove after the real cutover.

## Plan

| | What | Checks |
|---|---|---|
| CP19 | Gates, isolation, T3 | MG-01 to 07, 24, 25, 41 to 44 |
| CP20 | Load | MG-28 to 38 |
| CP21 | Phones, two decisions | MG-08 to 23, 39, 40 |
| Combined | Widths, finance, everything together | MG-26, 27 |

44 checks, 18 negative controls, 14 decisions. Author 6 to 10 hours, you 60 to 90 minutes with phones, reviewer about 3 hours.

## Limits of this analysis

Docker was off, so containers and databases were not read. All statements come from source and earlier evidence. The Software Engineering Intelligence Skill is not installed.
