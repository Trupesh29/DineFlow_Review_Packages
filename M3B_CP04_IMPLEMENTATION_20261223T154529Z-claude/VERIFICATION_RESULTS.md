# Verification results

`int` = `release-pending-orders.int.test.ts` (53), `ui` = `ReleasePhoneForm.test.tsx` (15), `e2e` = `release-phone.spec.ts` (6). Machine-readable: `CHECK_MATRIX.json`, `COMMAND_RESULTS.json`.

| # | Check | Result | Shown by |
|---|---|---|---|
| 01 | M3-I-ACC-08 | PASS | int: five private routes and ordering 401, socket closed and refused, bootstrap revoked, one audit with actor and reason |
| 02 | Release roles | PASS | int: three roles 200; Cashier, Kitchen 403; guest, signed-out 401; 18 tables unchanged |
| 03 | Release repeated | PASS | int: old version 409, nothing written, next phone unaffected; foreign visit 404 |
| 04 | M3-I-ACC-07 | PASS | int: expiry noticed and unnoticed; ui; e2e `@expired` |
| 05 | M3-I-ACC-09 | PASS | int: 18-table comparison; accepted once or rejected, three ways the phone can end |
| 06 | Unverified stays refused | PASS | int: released and expired, with and without verification data |
| 07 | M3-S05 | PASS | int: both orders, 20 times each |
| 08 | M3-I-SYNC-03 | PASS | int: both outcomes, tasks, charges, bill, audit, events; 20 times each |
| 09 | Deadline while waiting | PASS | int: visit, order, menu, bill; at the deadline refused, 1 ms before accepted; 20 times each |
| 10 | Two sweeps | PASS | int: one event; 20 times |
| 11 | Reject and withdraw against expiry | PASS | int; 20 times each |
| 12 | M3-T03 | PASS | e2e `@swap` |
| 13 | Staff decide after release | PASS | e2e `@decide`: one task, bill 16800 paise |
| 14 | Release form | PASS | ui: 15 |
| 15 | Widths and keyboard | PASS | e2e `@keyboard`: 320, 390, 768, 1024, 1440 px |
| 16 | Reason stays private | PASS | int: socket message is `released` |
| 17 | Limiter | PASS | int: released, expired, live holder, address limit |
| 18 | CP04-ADD-01 | PASS | int: events delivered while the next phone listens; it receives the order event, no `guest.revoked`, no reason |
| 19 | CP04-ADD-02 | PASS | ui: version changed, clock-only expiry, phone replaced; e2e `@stale` |
| D-H | Visit-level withdrawal | PASS | int: next phone may; old phone 401; other visit 404; accepted order 409 |
| D-A | Checkout release | PASS | int; e2e `@checkout`: money unchanged, then finalized and settled for 16800 |

**Expiry and version:** a request that notices the expiry raises the version; the clock alone does not. Both are tested.

**Negative control:** six planted changes (order, bill, credential, extra event, missing delivery row, audit) are each noticed. The rest of the 18-table comparison leaves out only the eight delivery columns of the outbox, as in CP02.

## Suites on the final code

| Suite | Result |
|---|---|
| API integration, whole | 166 of 166 |
| API unit / guest / operations | 58 / 90 / 56 |
| Harness / preflight / development config | 109 / 5 / 7 |
| Types, lint, builds | Pass |
| CP04 browser | 6 of 6 |
| CP03 claim / CP02 QR / CP01 POS browser | 9 of 9 / 7 of 7 / 9 of 9 |
| m2a, m2b unedited | 2, 1 |
| m2c, m2c-ramanam, m2d, m2e, m2f, admission step adapted as in CP03 | 1, 1, 1, 1, 4 |
| T1 to T8, adapted | 8 of 8; payments, receipts, exceptions and adjustments equal CP03; no page error, no HTTP 5xx |

The browser suites ran after the last product change. After them only the scratch copy of a test file was changed, for the counted repeats, and restored.

## Reruns

| Failure | Cause | Then |
|---|---|---|
| `@checkout`, first run | My test skipped the cashier's "Verified" step; the button was rightly disabled | Test fixed; passes |
| Race repeats, first run | Passed, but could not prove how often it ran | Counted; 460 runs (`evidence/int-races-20x-count.txt`) |

## Not run

Full M1 and M2 gates; load repeats; real phones; response-time comparison; independent CP03 base check; staff recovery of a CP03-F-01 order; the unedited older admission specs.
