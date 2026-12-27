# m2a chose its table by position

**File:** `apps/api/src/modules/restaurant/tests/m2a.int.test.ts`, the test that replaces a table's QR code.
**Cause:** `cfg.tables[0]` is the first table in the owner's list, which is sorted by table number. It was called `t1`, and on a fresh database it is T1. Three other files create tables that sort before T1 (`CL…`, `QR…`, `RL…`) and leave visits open on them. The server rightly refuses to replace the code of a table with an open visit (409), and m2a expected 200.

**Correction (three lines):** the test picks the table whose number is `T1`. The tables it sees belong to the signed-in owner's restaurant, Ramanam. No assertion, expected value or time limit changed; 44 `expect` lines before and after.

## Red, on the untouched C01 candidate 0a858fc0
Fresh database per row, runner cache off, order enforced, no retry (`evidence/red/m2a/`).

| Order | Exit | m2a | Table it chose | Open visits there | T1 | Open visits in total |
|---|---:|---|---|---:|---|---:|
| m2a alone | 0 | 5 of 5 | T1 | 0 | free | 0 |
| guest-claim, m2a | 1 | 4 of 5, 409 | CL1 | 1 | free | 44 |
| release, m2a | 1 | 4 of 5, 409 | RL1 | 1 | free | 55 |
| QR, m2a | 1 | 4 of 5, 409 | QR1 | 1 | free | 10 |

T1 was free every time, so the intended fixture was never occupied and no wider change was needed. Table ids, versions and visit ids are in the `.state.json` files; stacks in the `.log` files.

## Green, corrected candidate
The same four runs, the three opposite orders, and one more check (`evidence/green/m2a/`). The last test of m2a deletes and seeds the restaurant again on purpose, so the state after the whole file says nothing about other visits. Therefore the state is also taken right after the rotation test: T1 has a new code and version + 1, while every visit, every other table, every order and every bill is identical, with 44, 10 and 55 other visits open.

Results per row: `CP05_C01_C02_ACCEPTANCE_MATRIX.csv`, C02-ISO-01 to 12.
