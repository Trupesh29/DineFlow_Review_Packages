# CP04-R-01: tests that disturb each other

## Cause, from source

1. **All 15 API test files share one database.** Each seeds it, but the seed leaves existing dishes alone (`update: {}` in `apps/api/src/database/seed.ts`). So a changed price survives into the next file.
2. `m2c.int.test.ts:639-647` raises Rasam by 5000 paise and never restores it. Its cleanup removes orders and visits, not the price.
3. `release-pending-orders.int.test.ts:176` expects 16800, right for 16000 paise plus 5 percent. After `m2c` it is 22050.
4. **The order is not fixed.** Vitest sorts by its **cached** results, failed first, then slowest; without a cache, by **file size**, largest first.

That explains both results: the reviewer's fresh copy ran `m2c` (38 KB) just before the CP04 file (35 KB). My copy had a cache in which the CP04 file was by far the slowest, 85 seconds in the run just before, so it went first. **My 166 of 166 was true, but it most likely depended on my cache**: I did not record the file order (`evidence/author-runner-cache.json` shows the cache as it is now).

## Wider than reported

| Change left behind | Who depends on it | Why it has not failed |
|---|---|---|
| `m2c`: Rasam +5000 | **`guest-claim.int.test.ts:272`** expects 33600 | It is 2.7 KB larger than `m2c`, so it runs first without a cache |
| `m2a.int.test.ts:252-289`: first Dosa-station dish +500 **and left unavailable** | `r04h.int.test.ts:173` expects Plain Dosa at 13000 | `m2a` is smaller, so it runs later |
| `m2e.int.test.ts:602-606`: price "change" | – | The request is invalid, so nothing changes (D5-12) |

CP05 edits these very files. **Their sizes, and so the order, will change.** That Plain Dosa is the dish `m2a` changes follows from the menu order in the seed; the red run must confirm it.

## Options

| Option | Judgement |
|---|---|
| **Restore the menu in guaranteed cleanup, plus a guard (recommended)** | Removes the cause; small; works in any order; exact totals stay |
| One database for each file | Strongest, but changes the approved runner and adds a migration and seed for each of 15 files |
| Work out the expected total from the current price | Hides the leftover, and the test would check the program with the program's own input |
| Fix the file order | Hides it until the next change |

**Design:** a small test helper remembers the menu rows before a file changes them and puts them back in `afterAll`, which also runs after a failed test. `m2c`, `m2a`, and `m2e` if repaired, use it. A guard at the start of each money test file compares the used dishes with the seed file and stops, naming the dish. Constants 16800, 33600, 13000 and 6000 stay as written.

If a process is killed, its database is thrown away, so nothing leaks into another run.

## Proof

| Step | Expected |
|---|---|
| Red, `m2c` then CP04 file | The nine failures on record |
| Red, `m2c` then `guest-claim` | **Prediction:** one failure, 44100 |
| Red, `m2a` then `r04h` | **Prediction:** fails at 13500 |
| Green, each pair in both orders; each file alone | All pass |
| Planted failure after a price change | Next file still green |
| Planted leftover | Guard stops at once |
| Full suite without a cache; full suite reversed | Exit 0, nothing skipped, order recorded |

**Both orders for real:** the command line does not set the order, so the two files run as two processes, one after the other, on the same disposable database. The full suite gets an explicit order from a wrapper outside the repository.

Any other order-dependent failure is kept, classified and reported, not rerun until it disappears.
