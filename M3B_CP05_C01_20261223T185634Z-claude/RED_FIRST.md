# Failing first, without chance

The test holds the clock and the random source still, so every order starts from the same number. The file is the same in all three runs (hash in `evidence/red/test-file.sha256`).

| Version | Result | Exit | Violations in the database log |
|---|---|---:|---:|
| CP05 candidate b8d60133 | 1 of 13 pass | 1 | 42 |
| Frozen CP04 d4c46dd | 1 of 13 pass | 1 | 42 |
| Corrected | **13 of 13** | 0 | only the one the last check causes on purpose |

- The four regressions (guest/guest, guest/POS, POS/guest, POS/POS) fail with `[201, 500]` instead of `[201, 201]`.
- "An order still being written is not waited for" fails for a second reason: the old insert **waits** for the other order.
- The one check that passes on the old version is the format and the database's own uniqueness.
- "Says so when it finds no free number" also fails on the old version, but it describes new behaviour (503 instead of 500).

**Real load, no forced values:** 576 orders through two processes. The CP05 candidate lost 9 (`evidence/red/two-processes-cp05-candidate.json`).

**A first round was replaced** (`evidence/failed/superseded-red/`). In one check both orders were for the same dish, so the second waited for the menu lock, which has nothing to do with numbers. I changed the dish and repeated all runs. That first round also showed a mistake in my correction: it left a second before all its 900 numbers were tried (`evidence/failed/dev-order-number.*`).

**The test file changed twice more**, only in its cleanup and in how the restart check starts the application (`FAILED_ATTEMPTS.md`). Each time both red runs were repeated, so the table is for the final file. The CP05 copy was proven equal to the sealed candidate in all tracked files before its run (`evidence/red/cp05-copy-check.json`).
