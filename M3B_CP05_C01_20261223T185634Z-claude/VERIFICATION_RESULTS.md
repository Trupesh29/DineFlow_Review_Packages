# Verification results

Final candidate `0a858fc0b6904e2e8d9b4166b1b40a87c15973b34fb333dc5b01e7cf5e9738c5`. One complete cycle (the third), each step once, in sequence: `evidence/green/cycle.txt`. Author results.

| Suite | Result |
|---|---|
| Frozen install, build, types, lint, lockfile | pass |
| API unit, guest, operations | 58, 91, 63: all pass |
| Harness, configuration, preflight, gate controls | 109, 7, 9, 10: all pass |
| Full integration, fresh copy, repository runner | **199 of 199** |
| Largest file first, enforced | **199 of 199** |
| Smallest file first, enforced | **199 of 199** |
| Six pairs, six files alone, four planted faults | as specified |
| Races: 23 × 20, 3 × 20 | 460 of 460, 60 of 60 |
| All 13 new checks × 20 | 260 of 260 (run on this same candidate just before the cycle) |
| Two processes, 576 orders | none lost |
| M2 browser specs, T1 to T8, stale page, two tabs × 20 | 7 of 7, 8 of 8, 1 of 1, 20 of 20 |
| Money | 256,726 paise, 9 receipts, equal to CP03 and CP04 |
| Preflight on disposable databases | 19 of 19 |
| M3B gate, run 20261223T201459Z-03f31c9c | **339 of 339, 31 of 31** |
| Failed order inserts in the test server's log during the cycle | **0**; deadlocks 0 |
| 57 checks of CP05 | 57 pass; C5-IND-01 and 02 pending independent acceptance |
| 32 checks of this correction | 32 pass |

**Counts:** integration 186 + 13 = 199. Gate 326 + 13 = 339. Everything else is unchanged from CP05.

**One wrong number in the log.** In `cycle.txt` the line for `ind01` says "exit 0". That is the exit code of the `date` command in the same line, a slip in my script. The run's own report says NOT OK, 26 of 28 failed, as this control must (`ind01-a30c4a6.json`).

Two earlier cycles failed because of faults in my new test file and are not counted: `FAILED_ATTEMPTS.md`.
