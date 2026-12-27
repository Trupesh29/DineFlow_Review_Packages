# C2: your decision

Nothing of this is built.

| Option | Third probe | Size | Against |
|---|---|---|---|
| **C2-a. One phone may have at most 3 changes under way at a time; a further one is refused at once (429)** — recommended | Should pass: 3 connections at most, 7 stay free | Small: one check before the database is asked, one test file | Only phones. Signed-in staff are trusted |
| C2-b. At most 3 changes at a time for each visit, whoever sends them | Should pass, staff included | Larger: about 34 places lock a visit, and many requests do not name it | More risk in money and order paths |
| C2-c. Changes may use at most 6 of the 10 connections | Reads yes. **Changes at other tables would still fail** | Small | Does not solve it |
| C2-d. No C2: accept C1 as it is | Fails, as measured | None | A known limit: one manipulated phone can disturb staff for some seconds if a visit is held at the same time |

"Should pass" is my conclusion from the design. The same probe has to prove it.

## C2-a in detail

- Counted for each phone credential, in memory, before the first database question. The count falls when the answer is sent, also after an error.
- The page sends one order at a time, and at most a service request beside it. So guests never notice the limit.
- 429 is a clear "not accepted": the cart stays as it is, nothing is sent again by itself.
- **It does not replace** a general limit on requests for each address. That belongs to hosting.
- Files: a small new file beside the guest guard, the guard itself, one new test file, its name in `apps/api/package.json`.

## Time

| Step | My time |
|---|---|
| C2-a with tests and all three probes | 45 to 80 min |
| What was left when I stopped: browser test, load program check, bill history size | 40 to 70 min |
| W0 to W9 | 1 h 50 to 2 h 30 |
| Full gates (M2 with M1, M3, R04) | 55 to 80 min |
| Place the candidate, seal | 20 to 30 min |
