# M3C CP06 — Result

## CP06 AUTHOR VERIFIED — READY FOR OWNER ACCEPTANCE AND CP07 AUTHORIZATION — NON-DEPLOYABLE

| | |
|---|---|
| Candidate | `5197153642230535d848379a069cd644f37e4de2b00154b47f31163e1c593cda` |
| Files | 24 modified, 1 added, 0 deleted; uncommitted on Trupesh2 |
| Base | `ca2027e5718f7b664b32426f5fcdae943bf48c8e` |
| Conditions | 24 of 24 (`ACCEPTANCE_LEDGER.csv`) |

## What changed
- The four old admission routes answer 410 with a fixed code. Their handlers ask the database nothing, and their guards are unchanged.
- **A fifth way in is closed.** Accepting an old order from a never-approved phone still ran the old approval (C06-F-01).
- Verification buttons, automatic promotion and the matching client methods are gone, and so is the code only they used.
- Kept: the check of an unanswered first order, recovery, the notice for unverified orders, the release form.

## Evidence, all fresh author runs
| | Result |
|---|---|
| New and changed tests on the frozen version | 17 of 18, 4 of 20, 1 of 18 and 8 of 8 fail, as they should |
| Build, types, lint, lockfile | pass |
| Unit tests | 58 API, 92 guest, 64 operations, 128 script tests |
| All integration files on one database, largest first | 217 of 217 |
| Races | 60 for old orders; realtime file 10 times |
| M3B gate, with 38 browser tests | 358 of 358, 31 of 31 requirements |
| T1 to T8 | 256,726 paise, 9 receipts, equal to CP03 and CP04 |
| M2 browser tests | 9 of 9 |

Nothing independent was reused as proof. The M3B packages served as the baseline only.

## Your decisions
1. Agree with the added scope: order acceptance, one sentence on the waiter screen, two test lists (`RISK_AND_SCOPE.md`).
2. Update two sentences of G06 (C06-F-02, wording proposed).
3. The floor label "Not yet verified" (C06-F-06).

## Not run, deferred
Independent acceptance. The full M1 and M2 gates, load, real phones (M3G). CP07: not started. No deployment, cutover, commit or tag.

## For the protocol evaluation
- About 65 minutes from start to seal.
- Two verification cycles. The first stopped at the gate, 333 of 340: one real leftover text, one test count, one timeout on an overloaded computer.
- The second passed every test at its first run. It paused once for a fault in my script, before any scenario had started.
- No evidence reused, no test repeated until green, no time limit changed. Everything is in `evidence/failed/attempts.txt`.
