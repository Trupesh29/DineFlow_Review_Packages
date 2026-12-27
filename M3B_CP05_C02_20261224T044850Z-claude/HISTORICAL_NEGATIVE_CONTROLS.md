# The old versions still show the old fault

The test file is the same in all three runs (hash 66f43129…, `evidence/red/test-file.sha256`). No run had an import or setup failure.

| Version | Pass | Fail | Exit | Violations of `orders_restaurant_id_display_number_key` |
|---|---:|---:|---:|---:|
| Frozen CP04, d4c46dd | 1 | 12 | 1 | 42 |
| Pre-C01 CP05, b8d60133 | 1 | 12 | 1 | 42 |
| Corrected, 110ce1fa | **13** | 0 | 0 | 1, caused on purpose by the last check |

The four forced collisions answer `[201, 500]` on both old versions. The one check that passes there covers the format and the database's own uniqueness rule.

**Two processes, 576 orders, no forced values**

| Version | Stored | Refused with 500 | Violations | Deadlocks |
|---|---:|---:|---:|---:|
| Pre-C01 CP05 | 566 | 10 | 10 | 0 |
| Corrected | **576**, all numbers different, bills exact | 0 | 0 | 0 |

The number lost varies by chance (9 yesterday).

**C5-IND-01, CP03 tests on a30c4a6:** 26 of 28 fail, 2 pass, exit 1. They are the same 26 as in C01. The two that pass describe behaviour that already existed: scanning never claims anything, and the table code stays fixed. This is an author run; the independent one is still open.

**The setup failure of the independent review:** its log names `testing/menu-fixture.ts` as the missing file, not `guest-admission.ts`. Copies and overlays: `BASELINE_AND_OVERLAY_MANIFEST.md`.
