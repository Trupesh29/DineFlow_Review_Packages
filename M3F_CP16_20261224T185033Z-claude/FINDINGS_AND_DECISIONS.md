# Findings and decisions

| Id | State |
|---|---|
| CP14-F-01, F-NEW-06 | Corrected |
| Waiting phone (gap of M3-SYNC-03) | Corrected |

A change that alters nothing but is stored with a new version also tells, because the menu really has a new version.

## My own mistakes, kept as evidence

- My test left dishes in the seeded menu, and the neighbouring file refused to start. It now cleans up.
- It looked for "987" anywhere, which also occurs in random ids.
- My first two ways to cut a connection were not like a real one.
- Too many turnovers in a minute met the limit on claims. That limit is right; the test now does four a run.
- Two lanes once got the same port. The tool now picks from its own range.

An API start failed once for that last reason; it is in the run list.
