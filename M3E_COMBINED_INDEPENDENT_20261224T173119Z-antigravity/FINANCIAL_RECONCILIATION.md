# IR09 — Independent Financial Reconciliation (T1–T8)

## Assessment: EXACT PASS
Unmodified repository scenarios `T1`–`T8` were executed fresh via `tools/3-scenario.mjs` against our owned disposable PostgreSQL 17 server and compared via `tools/financial.mjs` against sealed CP03 and CP04 baselines:
- **Scenarios:** `8/8 PASS` (`0` pageErrors, `0` HTTP 5xx)
- **Baseline parity:** `8/8` equal CP03, `8/8` equal CP04 (visits, bills, payments, receipts, exceptions, adjustments, tables)
- **Oracle totals (paise):**
  - Gross: `301,500` | Adjustments: `57,000` | Net: `244,500`
  - CGST: `6,113` | SGST: `6,113` | Payable/Paid: `256,726`
  - Receipts: `9` | Unsettled: `0`
  - Tender: `125,000` | Change: `14,750`
  - By method: Cash `110,250` (5), UPI `58,276` (2), Card `88,200` (2)
  - T6-B rounding: `338` paise each tax
- **Negative control (`+1 paisa` on T5):** `oracle.mjs` exited `1` (`DIFFERS`), catching `paid: 256727`, `unsettled: -1`, `CARD: 88201`, `wrong bills: 1`. Reverted immediately after check.
