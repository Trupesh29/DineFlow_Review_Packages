# Financial reconciliation (integer paise)

Two separate scenarios. They must not be conflated.

## 1. Historical master scenario: official gate `20261223T062045Z-6d4ad1f4`, stage `m2g_concurrent_master` (child `20261223T063407Z-751c388d`)
| Quantity | Expected | Observed |
|---|---|---|
| Gross | 301500 | 301500 |
| Adjustments | 57000 | 57000 |
| Net (adjusted subtotal) | 244500 | 244500 |
| CGST | 6113 | 6113 |
| SGST | 6113 | 6113 |
| Payable | 256726 | 256726 |
| Effectively paid | 256726 | 256726 |
| Effective receipts / payments | 9 / 9 | 9 / 9 |
| Settled closed sessions / unpaid closed sessions | — | 8 / 1 (historical unpaid-closure policy, accounted) |
| Discrepancy | 0 | **0** |
Arithmetic: 244500 + 6113 + 6113 = 256726. Independent verifier: 9 checkpoints, 10 invariants, `passed: true`.

## 2. Decisive Dosa scenario: reviewer runtime, table T1 (`evidence/decisive-independent.json`)
Plain Dosa unit price 13000. No payment taken (not required).
| Point | Orders | Dosas | Kitchen tasks | Bill lines (qty) | Subtotal |
|---|---|---|---|---|---|
| Before the guest decides | 2 | 2 | 2 | 2 | 26000 |
| After "Check earlier order" | 2 | 2 | 2 | 2 | 26000 (zero DB rows changed) |
| After "Yes, order these too" + staff accept | 3 | 3 | 3 | 3 | **39000** |
| Defect behaviour on `08d8c29` (R04_I) | 3 | 4 | 3 | 4 | 52000 |

## 3. L01 / FIN-01 runtime checks (`evidence/r04h-browser/results.json`)
- L01: 19000 + CGST 475 + SGST 475 = 19950. One CASH payment of 19950, one receipt, duplicate settlement
  `409 BILL_ALREADY_SETTLED`, table AVAILABLE.
- FIN-01: full 19000 adjustment gives a zero bill. Finalize is refused (`EMPTY_OR_ZERO_TOTAL_BILL`); closure is `NO_CHARGE`
  with 0 payments and 0 receipts.

No duplicate payment, no duplicate receipt and no unexplained liability was observed in any scenario.
