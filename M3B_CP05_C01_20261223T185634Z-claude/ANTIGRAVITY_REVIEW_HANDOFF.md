# Handoff for independent acceptance

| | |
|---|---|
| Frozen base | d4c46dd31eadd984859d4cf5938c61ce4b09edf3 |
| CP05 candidate, original | `b8d60133a0a20c7d8c6403b2563bbf989e7817da106e4f5aa3e45c221d28b68e` (39 modified, 15 added) |
| **Final candidate** | `0a858fc0b6904e2e8d9b4166b1b40a87c15973b34fb333dc5b01e7cf5e9738c5` (40 modified, 17 added) |
| Difference | `evidence/c01-against-cp05.patch`: 6 files |

This candidate contains CP05 **and** the correction. Accept both together; the sealed CP05 package explains the first part.

## First question: may this be done without a migration?
Frozen decision D-08 wants a sequence and `ORD-000123`. I read the order as: fix the defect now within the present schema and format, leave D-08 to M3D. The reasoning is in `ARCHITECTURE_DECISION.md`, written before the first edit. If you disagree, the correction must not be accepted.

## Challenge these
1. Can `createNumberedOrder` ever wait? Look at the claim, then at the insert, also with a competing insert that is rolled back.
2. Does `skipDuplicates` hide anything but a taken number? The only other unique keys contain the new UUID.
3. Two different numbers can share a 32-bit lock key. Effect: one free number is passed over. Is that all?
4. Is 1,800 numbers and then 503 the right end?
5. The first number is still random, the rest is counted on. Is that acceptable next to "do not rely solely on random"?
6. An application of the old version beside the new one: see the limit in `CONCURRENCY_AND_TRANSACTIONS.md`.
7. Does the cleanup of the new test file remove too much or too little?

## Reproduce
| What | Command |
|---|---|
| Red and green | `node tools/int-order.mjs <copy> <out> src/modules/orders/tests/order-number.int.test.ts` on a copy of each version |
| Two processes | `node tools/env-up.mjs`, then `M3B_ROOT=<copy> node tools/two-processes.mjs <label> <copy>/apps/api 12` |
| Whole cycle | `bash tools/cycle.sh <fresh copy> <scratch copy> <a30c4a6 copy> <guest build of d4c46dd> <decoder>` |
| 20 repeats of the new checks | `node tools/number-repeats.mjs <scratch copy>` |
| Matrices | `node tools/matrix.mjs`, `node tools/c01-matrix.mjs` |

## Must be run by you
All of it; my runs are author evidence. C5-IND-01 (expect 26 of 28 to fail on a30c4a6) and C5-IND-02 (QR 7, POS 9) count only from you. **A collision failure is no longer expected noise:** treat any as a rejection.

## Unresolved qualifications
- `FINDINGS_AND_DEFERRED_GATES.md`: three older test files disturb m2a if run directly before it.
- C5-LEG-02 wording, as in CP05.
- Failed cycles 1 and 2: `FAILED_ATTEMPTS.md`.
