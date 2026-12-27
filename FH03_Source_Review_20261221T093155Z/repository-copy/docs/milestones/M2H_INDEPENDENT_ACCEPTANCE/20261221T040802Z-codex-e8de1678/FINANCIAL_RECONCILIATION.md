# Independent financial reconciliation

Fresh concurrent master run: `20261221T043902Z-9fa27860` on candidate application code. Its `financial-ledger.json` was captured by read-only SQL from the run-owned disposable PostgreSQL database before cleanup. I independently calculated gross from the frozen fixture's quantity × integer-paise unit price, subtracted approved adjustments once, and applied half-up CGST and SGST at 250 basis points each. No production billing helper or prior PASS flag was used in the calculation. Full per-session comparisons and the zero-error result are in `independent-financial-check.json`.

| Metric | Independently expected | Fresh DB observed | Difference |
|---|---:|---:|---:|
| Gross | 301,500 | 301,500 | 0 |
| Adjustments | 57,000 | 57,000 | 0 |
| Adjusted net | 244,500 | 244,500 | 0 |
| CGST / SGST | 6,113 / 6,113 | 6,113 / 6,113 | 0 / 0 |
| Payable / effective paid | 256,726 / 256,726 | 256,726 / 256,726 | 0 / 0 |
| Effective payments / receipts | 9 / 9 | 9 / 9 | 0 / 0 |
| Unresolved financial discrepancy | 0 | 0 | 0 |

| Session | Net | CGST | SGST | Payable | Effective method | Tender / change |
|---|---:|---:|---:|---:|---|---|
| T1 | 42,000 | 1,050 | 1,050 | 44,100 | CASH | 50,000 / 5,900 |
| T2 | 42,000 | 1,050 | 1,050 | 44,100 | UPI_EXTERNAL | — |
| T3 | 16,000 | 400 | 400 | 16,800 | CASH | 20,000 / 3,200 |
| T4-A | 22,000 | 550 | 550 | 23,100 | CARD_EXTERNAL | historical settlement |
| T4-B | 13,000 | 325 | 325 | 13,650 | CASH | 15,000 / 1,350 |
| T5 | 62,000 | 1,550 | 1,550 | 65,100 | CARD_EXTERNAL | — |
| T6-A | 16,000 | 400 | 400 | 16,800 | CASH | 20,000 / 3,200 |
| T6-B | 13,500 | 338 | 338 | 14,176 | UPI_EXTERNAL | half-up on 337.5 each tax |
| T7 | 18,000 | 450 | 450 | 18,900 | CASH | 20,000 / 1,100 |
| T8 | — | — | — | — | — | no visit permitted |

Cash: five payments totaling 110,250 paise, tender 125,000, change 14,750. UPI: two payments totaling 58,276. Card: two totaling 88,200. T4-A/T4-B and T6-A/T6-B have distinct visit IDs and no cross-visit financial reuse. Each settled bill has one current revision, one effective payment and one effective receipt. The one historical `UNPAID_DEPARTURE` record is the approved M4 policy deferral; its bill was settled by the Manager, so it is not an outstanding financial liability.

This calculation covers the fresh concurrent master. The separate isolated T1 run later failed the zero-5xx browser gate despite matching its own ₹441.00 settlement. T2–T8 isolated runs were not executed in the failed acceptance command. Demonstration payment recording and demo tax are neither gateway processing nor fiscal certification.
