# M2G Final Ramanam Financial Reconciliation

**Accepted source SHA:** `6a4a8da890d3a818154bc6830bd54cfe97249bd4`
**Exact-source concurrent master:** `20261218T083600Z-ae57ae37`
**Observed report:** `machine-evidence/financial-ledger.json`

The ledger comes from observed records in the run-owned disposable Ramanam database and is compared against an independent integer-paise expectation. T1–T7 produce nine actual dining visits, including second visits T4-B and T6-B. T8 is a scenario slot and creates no visit.

| Session | Gross paise | Adjustment paise | Taxable subtotal | CGST | SGST | Payable | Tender | Closure / receipt |
|---|---:|---:|---:|---:|---:|---:|---|---|
| T1 | 42000 | 0 | 42000 | 1050 | 1050 | 44100 | Cash 50000, change 5900 | Settled; 1 |
| T2 | 42000 | 0 | 42000 | 1050 | 1050 | 44100 | UPI 44100 | Settled; 1 |
| T3 | 73000 | 57000 | 16000 | 400 | 400 | 16800 | Cash 20000, change 3200 | Settled; 1 |
| T4-A | 22000 | 0 | 22000 | 550 | 550 | 23100 | Historical Card 23100 | Unpaid-departure history, later recovered; 1 |
| T4-B | 13000 | 0 | 13000 | 325 | 325 | 13650 | Cash 15000, change 1350 | Settled; 1 |
| T5 | 62000 | 0 | 62000 | 1550 | 1550 | 65100 | Card 65100 | Settled; 1 |
| T6-A | 16000 | 0 | 16000 | 400 | 400 | 16800 | Cash 20000, change 3200 | Settled; 1 |
| T6-B | 13500 | 0 | 13500 | 338 | 338 | 14176 | UPI 14176 | Settled; 1 |
| T7 | 18000 | 0 | 18000 | 450 | 450 | 18900 | Cash 20000, change 1100 | Settled; 1 |
| T8 | 0 | 0 | 0 | 0 | 0 | 0 | None | No visit or receipt |
| **Total** | **301500** | **57000** | **244500** | **6113** | **6113** | **256726** | **Cash tender 125000; change 14750** | **9 effective receipts** |

The approved tax rule rounds each 2.5% component independently using half-up paise rounding. T6-B is 13,500 × 2.5% = 337.5 paise, so each tax component rounds to 338 paise; payable is 14,176 paise.

| Aggregate | Expected | Observed |
|---|---:|---:|
| Gross accepted | 301500 | 301500 |
| Adjustments | 57000 | 57000 |
| Adjusted subtotal | 244500 | 244500 |
| CGST | 6113 | 6113 |
| SGST | 6113 | 6113 |
| Payable | 256726 | 256726 |
| Effective payments | 9 | 9 |
| Effective receipts | 9 | 9 |
| Paid minus payable | 0 | 0 |

Method totals are Cash 110250 paise net across five receipts, UPI 58276 across two, and Card 88200 across two (one historical recovery). Cash tender totals 125000 with 14750 change. The unsuccessful/uncertain earlier T4-A attempt is not counted as effective payment. There are eight settled closures and one unpaid-departure closure later historically settled, zero unresolved operational exceptions, and zero unresolved requests. The approved historical T4-A policy record and M4 disposition remain unchanged.
