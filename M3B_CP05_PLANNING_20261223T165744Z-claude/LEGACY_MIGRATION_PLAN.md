# Callers and test migration

Data: `LEGACY_CALLER_INVENTORY.csv` (every match) and `LEGACY_TEST_MIGRATION.csv` (every test). Method: `tools/inventory.mjs` reads Git objects at `d4c46dd` and uses the TypeScript parser, so calls through helpers are found too.

## Refreshed counts

| | Matches | Files |
|---|---|---|
| Active: code, tests, documents outside the milestone records | **419** (391 different lines) | 61 |
| Archived: milestone records and one migration | 769 | 76 |
| **Tests that use the old way in** | **63**, with 1,075 `expect` calls | 22 test files |

These cover verification, promotion and replacement as well, not only the retired route. One line can match twice.

## Against earlier counts

| Earlier | Now |
|---|---|
| 37 route matches in 11 files (review, CP03) | **Reproduced exactly** on `397f6091`. At `d4c46dd`: 38 in 12, because CP04 added one test |
| 21 service-name matches in 6 files (review) | **Reproduced**; still 21 in 6 |
| 97 indirect calls in 9 files (mine, CP03) | **Not reproducible.** I did not record how I counted. Six reasonable patterns give 66 to 160. Please stop using it; the CSV replaces it |

The first two leave out `packages/`, where the client method itself is: 40 in 13 and 22 in 7 with it. The numbers overlap and must not be added.

## The 63 tests

| Treatment | API | Component | Browser | Total |
|---|---|---|---|---|
| **Setup only**: claim instead of verify; every other assertion unchanged | 23 | – | 7 | 30 |
| **Historical fixture**: needs an unverified phone or a stored first order | 6 | – | 1 | 7 |
| **Admission assertion replaced** (see `G06_SUPERSESSION_PLAN.md`) | 3 | – | – | 3 |
| **Guest page port** | – | 15 | – | 15 |
| **Unchanged** | 3 | 4 | 1 | 8 |

## Sequence

Each step ends green before the next.

| Step | Files | Note |
|---|---|---|
| 1 | Red runs on `d4c46dd` | C5-RED |
| 2 | Menu restore and guard | First, so that later failures mean something |
| 3 | Fixture for historical first orders; shared claim helper for API tests | New test support files |
| 4 | API tests, one file at a time: r04h, m2d, m2f, m2e, reconciliation, idempotency, realtime, m2c | Route still open: old and new setup can be compared |
| 5 | Browser harness (2 helpers), then m2c, m2c-ramanam, m2d, m2e, m2f, m2g | The 44 substitutions used since CP03 |
| 6 | Close the route; service, client, types; guest page and its 15 tests | Only now can nothing depend on it |
| 7 | Staff texts, cutover check, G06, storyboard, M3 gate | |
| 8 | Full verification | |

## Parity rules

1. For each test: titles, number of `expect` calls, statuses and money before and after, compared by script (C5-MIG-01, 04).
2. A lower count needs a line naming the replacement.
3. No skip, no deletion, no looser matcher, no higher time limit.
4. Results are labelled: **edited in the repository** (after step 5) or **adapted copy** (all earlier M2 browser results). They are never mixed.

## False positives and things to leave

- `STATE_PROVISIONAL` in schema, migrations and upgrade scripts: the state stays in the database.
- 63 of the active matches are in documents; 52 of them in older documents that stay as they are (`v0.1`, `frontend-handoff`, `planning/M2`).
- Untracked diagnostic copies under `docs/` and the adapted specs inside sealed packages: evidence, untouched.
