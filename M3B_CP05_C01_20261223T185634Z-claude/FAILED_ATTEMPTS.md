# Failed attempts of CP05-C01, all kept

| Attempt | Result | Diagnosis | Then |
|---|---|---|---|
| First version of the correction (`evidence/failed/dev-order-number.*`) | 10 of 13 | Two failures: my walk left a second before its 900 numbers were tried. One: my test used the same dish twice and so met the menu lock | Code and test corrected; red runs repeated with the same file (`failed/superseded-red/`) |
| **Cycle 1**, candidate `af447ddd…`, smallest file first (`failed/cycle-1/`) | **198 of 199**, exit 1 | m2a got 409 for the QR code of table ON1. My new test file had left its visit open there | Test file cleans up. New candidate, **whole cycle started again**; nothing of cycle 1 is counted |
| Rest of cycle 1 | Stopped by me | Obsolete after the change. Its one left database was identified by its ownership marker and removed | – |
| **Cycle 2**, candidate `517eca82…` (`failed/cycle-2/`) | Three full runs 199 of 199, pairs, planted faults and races green; then the 20 × repeats: **12 of 13 checks**, exit 1 | "Nest can't resolve dependencies": my restart check started an application while the random source was held still, and NestJS names its modules with it. A test fault; no order insert failed in the whole cycle | Test starts the application with real randomness. New candidate, **whole cycle started again**; nothing of cycle 2 is counted |
| Red run on the CP05 copy (`failed/red-setup-error/`) | No test ran | One file of the copy still had the new code. A setup error is no red evidence | Copy proven equal to the CP05 candidate in all 319 tracked files, then repeated |
| Three pairs with m2a (`failed/cycle-2/before-m2a.txt`) | 1 failure each | Older weakness in CP02 to CP04 test files, see `FINDINGS_AND_DEFERRED_GATES.md` | Reported, not edited |
| Static script, first call | No output folder | Called with a relative path | Called with the full path |

No run was repeated without a diagnosis and a change. No time limit or assertion was relaxed.
