# M3D CP09 result

**M3D CP09 AUTHOR VERIFIED — READY FOR CP10 UNDER COMBINED AUTHORIZATION — NON-DEPLOYABLE**

Candidate `67b733509100b915530fd712efe6a34ec4d03c1d726ebb1204005f8a07bd5507` (9 changed, 5 new files), on b2ae031.

| Requirement | Status | Proof |
|---|---|---|
| M3-SYNC-07 numbers | AUTHOR_VERIFIED | 18 checks; 576 orders through two processes, 576 different numbers |
| M3-SYNC-06 shared dishes | AUTHOR_VERIFIED | Deadlock reproduced, then fixed; 8 checks, 20 of 20 repeats |
| M3-FIN-01 money | AUTHOR_VERIFIED | T1 to T8 exact, and recomputed from the databases: 256726 paise, 9 receipts, 0 open |
| M3-MIG-01 | AUTHOR_VERIFIED | CP08 |
| M3-MIG-02 | AUTHOR_VERIFIED | M3C build on a database with new numbers, and back |

| Run | Result |
|---|---|
| Full API integration | 246 of 246, 20 files, no timeout |
| Deliberate breaks | 8 of 8 noticed |
| Browser: one number on phone, waiter, kitchen and cashier screens | Passed |
| Build, types, lint | Passed |

These are repeated on the final candidate after CP11.
