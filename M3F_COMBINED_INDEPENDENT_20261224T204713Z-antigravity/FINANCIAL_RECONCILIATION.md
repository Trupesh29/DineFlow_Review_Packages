# Financial Reconciliation (Fresh Independent T1–T8 & Oracle)

## Assessment: EXACT PASS
- **Scenarios:** `8/8 PASS` (`0` pageErrors, `0` HTTP 5xx), `8/8` equal CP03 and `8/8` equal CP04 in visits, bills, payments, receipts, exceptions, adjustments, and tables.
- **Exact oracle totals (paise):**
  - Gross: `301,500` | Adjustments: `57,000` | Net: `244,500`
  - CGST: `6,113` | SGST: `6,113` | Payable / Effective Paid: `256,726`
  - Receipts: `9` | Unsettled: `0`
  - Cash (5): `110,250` (tender `125,000`, change `14,750`) | UPI (2): `58,276` | Card (2): `88,200`
  - T6-B half-paise tax rounding: `337.5 → 338` each component
- **Negative control (`+1 paisa` on T5):** `oracle.mjs` exited `1` (`DIFFERS`), catching `paid: 256727`, `unsettled: -1`, `CARD: 88201`, `wrong bills: 1`. Reverted immediately after check.
