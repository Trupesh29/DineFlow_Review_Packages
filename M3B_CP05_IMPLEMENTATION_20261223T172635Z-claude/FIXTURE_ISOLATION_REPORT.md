# Fixture isolation (D5-6, D5-12)

**Cause.** The seed never resets a dish that already exists. `m2c` raised the price of Rasam by 5,000 paise and left it there; `m2a` left a dearer, unavailable dish and a priced Bottled Water. Files share one database, so the next money test counted with the wrong price.

**Correction, test code only** (`apps/api/src/testing/menu-fixture.ts`, not part of the build):
- **Restore.** `m2a`, `m2c` and `m2e` remember the seeded menu and put it back in `afterAll`, also after a failed test: price, status, availability, versions; dishes they added are removed. If the result is not exactly the seed, the file fails.
- **Guard.** Eleven files that check money or change dishes compare all 106 dishes with the seed data at the start and stop at once, naming the dish.
- No expected total was changed: 16,800, 33,600, 13,000 and 6,000 stay fixed.

**m2e.** The price change now sends the version, must answer 200, and the stored price must be 25,000 before the bill is checked. The bill must still be 745.50. T2 is also settled at 178.50 while the price is changed; then the menu is restored.

| Proof on the candidate | Result |
|---|---|
| Repository runner, fresh copy, no cache | 186 of 186 |
| All files, largest first | 186 of 186 |
| All files, smallest first | 186 of 186 at the second attempt; first 185, see below |
| Pairs m2c/release, m2c/guest-claim, m2a/r04h, both orders | green; m2c then release at the second attempt |
| Each file alone | green; release at the second attempt |
| Planted failure right after the price change | That test fails; the next three files are green |
| Planted leftover | The next three files stop at once: "Rasam: price 21000 … seeded as price 16000" |
| Planted cleanup fault | All five tests pass, the file still fails |
| m2e without the version | The test fails: 400 instead of 200 |

**Second attempts.** Three runs failed on one test each with HTTP 500. `tools/classify-collision.mjs` allows a repeat only if every failure of the run is a 500 while creating an order and PostgreSQL logged the same number of display-number collisions during that file. It refuses the real price failure of the old version. All first attempts are in `evidence/failed/`.

**Other shared changes found, not edited:** kitchen station assignments (m2a, m2d, realtime; the seed puts them back), users switched off and on (auth), extra tables, users and restaurants with unique names. No effect shown in either order.
