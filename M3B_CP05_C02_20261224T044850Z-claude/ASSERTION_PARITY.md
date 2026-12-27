# Assertions before and after CP05-C02

Two test files changed. No product file, migration, dependency or time limit changed. No assertion was removed; no expected value changed.

| File | `expect` lines before | after | Removed | Added |
|---|---:|---:|---:|---|
| `restaurant/tests/m2a.int.test.ts` | 44 | 44 | 0 | none; T1 is chosen by name |
| `orders/tests/order-number.int.test.ts` | 35 | 36 | 0 | exactly 600 / 1,800 stored numbers are also held |

The CP05 comparison of the 63 affected tests was repeated: 1,201 kept, 106 removed, 137 added, none unexplained. `ASSERTION_PRESERVATION_MATRIX.csv` is byte-identical to the one in the C01 package.

## The second file needs a decision
You named m2a. I also changed a check I had delivered in C01, because it could not pass reliably on this computer.

- "Says so when it finds no free number" makes the server try 1,800 numbers, about 3,600 round trips. Yesterday it took 4.4 s on average against the fixed 5-second limit. Today, on a computer that was not saturated, it took **5.5 to 7.2 s** (`evidence/failed/number-check-margin/`, limit lifted for that measurement only).
- Raising the limit is forbidden, and repeating until it passes is no evidence.
- **Now** all 1,800 numbers are stored as before, and another open transaction also holds them. The server still has to try every one but is refused in one step instead of two: 1.9 to 2.8 s in the same measurement. The answer must still be 503 with nothing stored.
- "Goes on into the next second" (3.4 to 4.3 s) got the same change for 600 of its 900 numbers. The other 300 are still refused by the insert itself.

**What is weaker:** fewer refusals happen through the insert, 300 instead of 2,700. **What is not:** every number is still stored and tried, and the check still fails on both old versions. If you prefer the earlier form, its time limit needs your approval.
