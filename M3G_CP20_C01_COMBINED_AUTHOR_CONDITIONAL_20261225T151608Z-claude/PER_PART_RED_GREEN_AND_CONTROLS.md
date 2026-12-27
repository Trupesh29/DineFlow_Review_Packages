# Each part: red first, then green

| Part | Old version | Corrected version | Planted faults |
|---|---|---|---|
| A | 3 of 15 tests fail | 15 of 15; all 192 page tests | 7 caught |
| B, server | 32 of 34 fail | 34 of 34, also between other test files | 4 caught |
| B, page | tests need the new calls | 7 of 7 | 3 caught |
| C1 | 5 of 5 fail; the application gets stuck | 5 of 5 | 1 caught |
| D | 14 of 21 fail | 21 of 21 | 4 caught |

- **A, on the old version:** during 30 s of steady events the bill list never changed once. New finding: an event during the first load of a list was lost for good. Corrected too.
- **A, beyond the plan:** a request that hangs for more than 10 s no longer blocks newer ones, and a reconnect always starts afresh.
- **C1:** the lock time-out always arrives as PostgreSQL code 55P03, the full pool with one fixed message (`evidence/C/error-shapes.json`). Only these two become a named 503.
- The limit is set for the whole pool, not for each transaction. Every connection of the application has it from the start, so nothing can leak, and other programs are not affected. There are about 40 transactions in the code; one setting is safer than 40.
- 12 of the 15 tests of A and 7 of 21 of D also pass on the old version. They guard what must stay.
