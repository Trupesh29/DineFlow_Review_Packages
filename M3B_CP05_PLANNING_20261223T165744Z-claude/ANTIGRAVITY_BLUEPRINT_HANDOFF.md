# Blueprint review handoff

Review only. No code, test, database or Git change, and no approval on the owner's behalf. Use your own package.

**Base:** `d4c46dd31eadd984859d4cf5938c61ce4b09edf3`, tree `0fe43f00b7d94b92fa05879f87a01b89659bd9c2`.

## Reproduce

- `node tools/inventory.mjs`, `node tools/tests.mjs`, `node tools/build-tables.mjs` from a **copy** of this package. They read Git objects and write only into that copy.
- `node tools/cite.mjs <copy>` checks quotations and code citations.

## Please check

| WS | Question |
|---|---|
| 1 | Is there any other public request that creates an unverified **order**? Is `410` without replay acceptable given M3-I-ACC-06 and G06? |
| 2 | Is there a state in the matrix without a staff outcome? Can a visit close with a waiting order? Is "reject first, then POS" enough against double food? |
| 3 | Pick ten rows of `LEGACY_TEST_MIGRATION.csv`. Is the treatment right, and would any assertion be lost? Did the search miss a caller? |
| 4 | Is the cache and file-size explanation right for your run and mine? Are the two predictions sound? Are there other leftovers: tables, staff assignments, availability? |
| 5 | Is the G06 mapping complete? How should the two meanings of G06 be separated? |
| 6 | Is `M3-RES-02` really unmet? Is the small gate enough? Which M3B test has weaker evidence than the table says? |
| Resources | Baseline and 11 package indexes |

## Known weak points

- Nothing here was run. Predictions are marked.
- The parser follows helpers inside one file. The two shared browser helpers were added by name.
- `expect` counts are counts, not quality. Parity must be read, not only counted.
- Exact assertion lines for `m2c.int.test.ts:313` are listed during implementation, before that test is edited.
- Estimates come from two earlier checkpoints.

## Undecided

D5-1 to D5-12. The first to settle: **D5-1, D5-7, D5-9**.
