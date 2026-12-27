# Financial reconciliation

The eight M2 workflows ran in real browsers from the repository's own files, without any adaptation, each on a fresh isolated database.

| Workflow | Effective payments (paise) | Payments |
|---|---:|---|
| T1 | 44,100 | cash |
| T2 | 44,100 | external UPI |
| T3 | 16,800 | cash |
| T4 | 36,750 | UPI 23,100 failed; cash 13,650; card 23,100 |
| T5 | 65,100 | external card |
| T6 | 30,976 | cash 16,800; UPI 14,176 |
| T7 | 18,900 | cash |
| T8 | 0 | none |
| **Total** | **256,726** | 9 receipts |

All eight equal the sealed CP03 **and** CP04 results in visits, bills, payments, receipts, exceptions, adjustments and tables. The total equals the M2 record. No page error, no HTTP 5xx.

Other exact totals kept: 745.50 and 178.50 (m2e), 16,800 (release and recovery), 33,600 (guest-claim), 13,000 and 6,000 (r04h).

**Rejected or expired old orders cost nothing.** After rejection or expiry: no kitchen task, no bill line, bill 0. The optional POS entry gives exactly one task and 16,800.

Raw: `evidence/workflows/T1.json` to `T8.json`; comparison `evidence/green/financial.json` (`node tools/financial.mjs`).
