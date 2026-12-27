# M3C CP07 — Result

## CP07 AUTHOR VERIFIED — M3C READY FOR COMBINED INDEPENDENT ACCEPTANCE — NON-DEPLOYABLE

| | |
|---|---|
| Candidate | `58abe7c68d705419af661c24fe3941f3f2d9f1e112399e71ff2ab98d5b0adaf2` |
| Against HEAD `ca2027e` | 25 modified, 3 added, 0 deleted; uncommitted |
| Against accepted CP06 | 6 files: 2 product, 2 test lists, 2 new test files; 22 CP06 files untouched |
| Conditions | 32 of 32 AUTHOR_VERIFIED (`ACCEPTANCE_LEDGER.csv`) |

## What changed
- **Private text:** a release event stores `released`. What staff typed stays with the credential and the audit entry.
- **Live staff screens:** waiter, cashier, manager and owner of that restaurant are told about a release. Kitchen, phones and other restaurants are not.

Nothing else was needed: the strict eight fields on the wire, the direct notice to the phone, the release form and the cut between visits already held. They are now proven for this case.

## Evidence, all fresh
| | Result |
|---|---|
| New tests on CP06 | 9 of 16 fail; all 3 browser scenarios fail |
| Six broken variants | all noticed |
| Build, types, lint, lockfile | pass |
| Unit tests | 58 API, 92 guest, 64 operations, 128 script tests |
| All integration files on one database | 233 of 233 |
| Races | half-open connections 40 rounds in a run of their own, and 40 in each full run; realtime file 10 times |
| Three browser scenarios | in the gate, and 5 more times each |
| M3B gate | 377 of 377, 31 of 31 requirements |
| T1 to T8 | 256,726 paise, 9 receipts |
| M2 browser tests | 9 of 9 |

## Your decisions
G06: two sentences, old and new, word for word in `FINDINGS_AND_DECISIONS.md`. The floor label "Not yet verified".

## Not independently verified
All of it, and in particular the CP06 qualification: `replacement-request` no longer checks the bootstrap cookie (`INDEPENDENT_REVIEW_HANDOFF.md`).

## Not run, deferred
M3D: D-08, `ORD-000123`, M3-MIG-01. M3E: R04I-C-04. M3F: R04F-A13, F-NEW-08. M3G: RAM-UPG-F01 / M3-G-REG-04, full M1 and M2 gates, load, response times, real phones and codes (M3-PH12), and whether the check of old first orders can go. M4: G05-REQ-11. CP03-F-03: real cutover.

## For the protocol evaluation
About 45 minutes from start to seal. One verification cycle, no failed step, no repeat, no product correction after the first implementation. Three faults in my own new tests during development (`evidence/failed/attempts.txt`). No evidence reused.
