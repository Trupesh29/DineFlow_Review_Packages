# M2H — Independent Financial Reconciliation

Observed ledger: [evidence/financial-ledger.json](evidence/financial-ledger.json)  
Master run ID: `20261220T182000Z-fd8c8e41` (inside acceptance run `20261220T172029Z-580e7800` on `b557f41`).  
Verified independently via [scripts/verification/m2h/finance-verifier.mjs](file:///F:/DineFlow/scripts/verification/m2h/finance-verifier.mjs) using integer paise (`BigInt`) without importing production billing helpers.

## Master Totals (All Values in Minor Units / Paise)

| Metric | Expected | Observed | Discrepancy |
|---|---:|---:|---:|
| Gross accepted subtotal | `301500` | `301500` | `0` |
| Approved adjustments | `57000` | `57000` | `0` |
| Adjusted subtotal | `244500` | `244500` | `0` |
| Demo CGST (2.5%) | `6113` | `6113` | `0` |
| Demo SGST (2.5%) | `6113` | `6113` | `0` |
| Total payable | `256726` | `256726` | `0` |
| Effective paid | `256726` | `256726` | `0` |
| Effective payments / receipts | `9` / `9` | `9` / `9` | `0` |
| Settled closed sessions | `8` | `8` | `0` |
| Unpaid closed sessions | `1` (`T4-A` recovered) | `1` | `0` |
| Unpaid departure records | `1` | `1` | `0` |
| Unresolved exceptions / requests | `0` / `0` | `0` / `0` | `0` |

Checkpoints verified: `9/9`. Invariants verified (`INV01`–`INV10`): `10/10`.

## Payment Method Breakdown

| Method | Count | Total Paid (paise) | Cash Tender (paise) | Change (paise) |
|---|---:|---:|---:|---:|
| `CASH` | 5 | `110250` | `125000` | `14750` |
| `UPI_EXTERNAL` | 2 | `58276` | — | — |
| `CARD_EXTERNAL` | 2 | `88200` | — | — |
| **Total** | **9** | **`256726`** | **`125000`** | **`14750`** |

## Per-Session Verification

| Session | Bill Status | Closure Outcome | Method | CGST | SGST | Paid (paise) | Tender / Change |
|---|---|---|---|---:|---:|---:|---|
| `T1` | `SETTLED` | `SETTLED` | `CASH` | `1050` | `1050` | `44100` | `50000` / `5900` |
| `T2` | `SETTLED` | `SETTLED` | `UPI_EXTERNAL` | `1050` | `1050` | `44100` | — |
| `T3` | `SETTLED` | `SETTLED` | `CASH` | `400` | `400` | `16800` | `20000` / `3200` |
| `T4-A` | `SETTLED` | `UNPAID_EXCEPTION` | `CARD_EXTERNAL` | `550` | `550` | `23100` | — (Manager historical recovery) |
| `T4-B` | `SETTLED` | `SETTLED` | `CASH` | `325` | `325` | `13650` | `15000` / `1350` |
| `T5` | `SETTLED` | `SETTLED` | `CARD_EXTERNAL` | `1550` | `1550` | `65100` | — |
| `T6-A` | `SETTLED` | `SETTLED` | `CASH` | `400` | `400` | `16800` | `20000` / `3200` |
| `T6-B` | `SETTLED` | `SETTLED` | `UPI_EXTERNAL` | `338` | `338` | `14176` | — (half-up rounding verified) |
| `T7` | `SETTLED` | `SETTLED` | `CASH` | `450` | `450` | `18900` | `20000` / `1100` |
| `T8` | — | — | — | — | — | — | Guard/availability check only |

Historical `T4-A` (`UNPAID_EXCEPTION`) remains cleanly isolated from `T4-B` and settled via Manager historical recovery as the 9th effective receipt. Payment recording is non-gateway demonstration recording only; demo GST is not a fiscal tax invoice.
