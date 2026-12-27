# The gates, stage by stage

| Stage | Result | Seconds |
|---|---|---|
| m2-dry | pass | 4 |
| m2f-upgrade | pass | 26 |
| m1-stage1 | pass | 1 |
| m1-stage7 | fail | 4 |
| m1-stage5 | pass | 107 |
| m1-stage7-b | pass | 42 |
| m2-full | stopped for memory | 91 |
| m3 | pass | 1212 |
| m2-full | stopped for memory | 241 |
| t3-1 | pass | 409 |
| t3-2 | pass | 376 |
| m2-full | stopped for memory | 341 |
| m2-full | stopped for memory | 301 |
| m1-stage4 | pass | 42 |
| m2d | fail | 7 |
| m2e | fail | 6 |
| m2f | fail | 7 |
| altorder | fail | 77 |
| m2g-master | pass | 219 |
| m2g-responsive | pass | 68 |
| scenarios | pass | 199 |
| m1-stage3 | fail | 34 |
| m2d | pass | 21 |
| m2e | pass | 26 |
| m2f | pass | 32 |
| m1-stage3 | pass | 401 |
| altorder | fail | 75 |

- m2d, m2e, m2f and m1-stage3 failed first because of my own preparation: a name rule that was too strict, and a missing empty database in the stand-in server. Both corrected outside the repository; the gates stayed as they are. First runs: `evidence/failed/first-pass`.
- m1-stage7 failed first for M3G-N-10.
- The dry run and the upgrade ran before any long run, as planned.
- **M2 with M1 inside has no complete run.**

**Committed code:** the copy is a clone at `74c0753` without changes; the runner refuses anything else (NG-05). The 120 history files were copied and match (`evidence/history-files.json`).

**Downloads:** the gates fetched pnpm and packages from the npm registry into the copy, as they always did.
