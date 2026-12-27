# CP05-C01 result

## CP05-C01 IMPLEMENTATION READY — INDEPENDENT ACCEPTANCE REQUIRED — NON-DEPLOYABLE

**Orders no longer fail over their number.** PostgreSQL now hands out each number: a taken one is passed over without an error and without waiting. Format, stored orders, schema and dependencies are unchanged.

| | Before | After |
|---|---|---|
| Forced collision, 13 checks | 12 fail | 13 pass |
| 576 orders through two processes | 9 lost | 0 lost |
| Full integration, three runs | 1 of 3 failed in CP05 | 199 of 199, three times |

| | |
|---|---|
| Final candidate | `0a858fc0b6904e2e8d9b4166b1b40a87c15973b34fb333dc5b01e7cf5e9738c5`; 40 modified, 17 added, 0 deleted |
| Changed by this correction | 4 files changed, 2 added |
| CP05 checks | 57 of 57; C5-IND-01 and 02 pending independent acceptance |
| Checks of this correction | 32 of 32 |
| M3B gate | 339 of 339, 31 of 31 |
| Money | 256,726 paise, 9 receipts, unchanged |
| Protected resources, 14 packages | Identical |

**One reading to confirm.** The frozen M3D plan wants a database sequence and shorter numbers like `ORD-000123`. That needs a migration, which this order forbids. This correction removes the defect without it and leaves the M3D decision fully open (`ARCHITECTURE_DECISION.md`).

**Two cycles failed first**, both through faults in my new test file, not in the correction. Each time I fixed the cause and started the whole cycle again (`FAILED_ATTEMPTS.md`).

**Not done:** no staging, commit, tag, push, deployment, migration or real cutover; nothing else of M3D, nothing of M3C. No freeze or release is implied.
