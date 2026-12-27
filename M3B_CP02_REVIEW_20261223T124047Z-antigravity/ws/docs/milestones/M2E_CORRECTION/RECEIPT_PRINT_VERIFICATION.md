# Receipt Print-Media Verification (`M2E-G02`)

Verified actual Chromium `@media print` rendering and PDF generation in `tests/e2e/m2e-billing-settlement.spec.ts` (`verify:m2e:ramanam`):

- **Staff Receipt Print Output:**
  - `emulateMedia({ media: 'print' })` on `Transactions` -> `Table T1` receipt:
  - Screenshot: `screenshots/m2e-staff-receipt-print-1440.png`
  - PDF Sample: `screenshots/m2e-staff-receipt-sample.pdf`
- **Guest Receipt Print Output:**
  - `emulateMedia({ media: 'print' })` on Guest `Bill` tab -> `Table T1` receipt:
  - Screenshot: `screenshots/m2e-guest-receipt-print-390.png`
  - PDF Sample: `screenshots/m2e-guest-receipt-sample.pdf`
- **Verified Content:** Ramanam identity, receipt number, Table T1, Bill Revision #1, itemized dishes, subtotal (`₹710.00`), Demo CGST/SGST (`₹17.75` each), total (`₹745.50`), `CASH` tender (`₹800.00`) & change (`₹54.50`), and non-fiscal academic disclaimer.
- **Boundary Note:** Browser `@media print` and Chromium PDF export are verified; OS physical printer hardware output is outside automated CI scope.
