# Failing first, on d4c46dd

Isolated copy with frozen install, runner cache off, one process per file, order enforced and recorded, own database removed each time.

| Check | Result on the old version | Evidence (`evidence/red/`) |
|---|---|---|
| Full suite, largest file first | **157 of 166**: 9 failures, 22,050 instead of 16,800 | `full-largest-first` |
| Full suite, smallest file first | **165 of 166**: guest-claim 44,100 instead of 33,600. The leak shows in both orders | `full-smallest-first` |
| m2c, then release | 10 failures: the 9 above and one HTTP 500 | `r01-m2c-first` |
| release, then m2c | 58 of 58 | `r01-release-first` |
| m2c, then guest-claim | 1 failure, as predicted | `r01-claim` |
| m2a, then r04h | **Prediction wrong:** all pass. A later m2a test deletes and re-seeds the restaurant, which wipes the leftover | `r01-m2a` |
| m2e price change (D5-12) | Refused with 400; price still 17,000. The old test never noticed | `r05-targeted` |
| Retired route | 4 of 4 new checks fail; the hand-made order gets 201 | `r05-targeted` |
| Staff guidance, component | 6 of 7 fail; the seventh checks that ordinary refusals stay as they are | `r04-staff-guidance.log` |
| Staff guidance, browser | Fails: no guidance on the real screen | `browser-recovery` |
| Preflight extension, G06 record, M3B gate | Source-confirmed gaps: the files or checks did not exist | `TRACEABILITY_LEDGER.md` |

**The extra HTTP 500.** PostgreSQL logged a violation of `orders_restaurant_id_display_number_key` at that moment (`display-number-collision-postgres.txt`). It is the known finding R04I-C-02, not the price leak.

The browser run on the old version was made after the first edits, on the untouched copy of d4c46dd. All other rows were made before.
