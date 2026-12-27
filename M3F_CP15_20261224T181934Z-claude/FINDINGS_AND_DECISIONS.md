# Findings and decisions

| Id | State |
|---|---|
| F-NEW-08 | Reproduced, corrected |
| M3F-N-04 | Test strengthened; the source was right |
| M3F-N-06, UTC day | Unchanged, backlog |

## The 41 controls

The sealed review counts 41 but lists only totals. The sealed ledger names 35; five rows have "-", and one is counted without a name. The 35 are taken word for word. The other six are mine and are marked so in `MUTATION_LEDGER.csv`.

## Attempts

The planning text said "at most five times" in one place and "5 retries" in another. Your order settles it: six attempts.

## My own mistakes, kept as evidence

- Two controls were badly built: one broke everything, one broke nothing. Corrected, the second twice.
- A browser test read the database before the refusal had arrived. It now waits for the message.
- The build comparison first compared the order of JSON fields, which PostgreSQL does not keep.
