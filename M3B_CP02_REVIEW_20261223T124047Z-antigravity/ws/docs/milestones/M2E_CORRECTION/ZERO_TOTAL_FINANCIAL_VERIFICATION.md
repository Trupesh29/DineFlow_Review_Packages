# Zero-Total Financial Verification (`M2E-F01`)

- **Defect:** Empty dining session bill (`0` items, `0` paise) could pass `begin-checkout` (`201`) and `finalize` (`201` -> `FINALIZED` at `₹0.00`), then fail `settle` (`400`) with no M2E recovery path.
- **Root Cause:** `BillingService.beginCheckout` and `BillingService.finalizeBill` did not reject `items.length === 0 || totalMinor <= 0n`.
- **Correction (`0e4ac1f`):**
  1. `BillingService.beginCheckout` rejects `session.bill.items.length === 0 || session.bill.totalMinor <= 0n` with `409 EMPTY_OR_ZERO_TOTAL_BILL` inside the locked transaction, leaving `DiningSession.status = OPEN` and `checkoutStartedAt = null`.
  2. `BillingService.finalizeBill` rejects `bill.items.length === 0 || bill.totalMinor <= 0n` with `409 EMPTY_OR_ZERO_TOTAL_BILL` after `FOR UPDATE` locks and before `BillRevision` creation, `Bill` update, `AuditLog`, or `EventOutbox` insertion.
  3. `computeBlockers` adds `EMPTY_BILL` for empty `DRAFT` bills; `canBeginCheckout` and `canFinalize` are `false`.
  4. `CashierBillingFeature.tsx` displays `"Empty bill — at least one accepted dish is required before checkout or finalization."` and omits `Begin checkout` / `Finalize bill`.
- **Persisted DB Proof (`m2e.int.test.ts`):**
  - `bill.status === 'DRAFT'`, `currentRevisionId === null`, `totalMinor === 0n`
  - `billRevision.count === 0`, `payment.count === 0`, `receipt.count === 0`
  - `operationalEvent.count(bill.finalized) === 0`, `auditLog.count(billing.finalized) === 0`
- **Positive-Value Ramanam Totals Preserved (`verify:m2e:ramanam`):**
  - `T1`: `71000` subtotal + `1775` CGST + `1775` SGST = `74550` paise (`₹745.50`), `CASH` tender `80000` -> change `5450`.
  - `T2`: `17000` + `425` + `425` = `17850` paise (`₹178.50`), `UPI_EXTERNAL`.
  - `T3`: `17850` paise (`₹178.50`), `CARD_EXTERNAL`.
  - Total collected: `110250` paise (`₹1,102.50`), `3` settled bills, `3` current revisions, `3` effective payments, `3` receipts, `0` closed sessions (`CLOSING`), `3` `OCCUPIED` tables.
