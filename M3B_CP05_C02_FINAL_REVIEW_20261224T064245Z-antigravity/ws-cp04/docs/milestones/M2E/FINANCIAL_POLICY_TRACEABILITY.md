# G04 Financial Policy Traceability

| G04 Policy Rule | Implementation | Verification Evidence |
|---|---|---|
| One logical `Bill` per `DiningSession` | Enforced by existing `bills_session_id_key` unique index; M2E attaches `BillRevision`, `Payment`, `Receipt` to `Bill` | `verify-m2b-upgrade.mjs`, `m2e.int.test.ts` |
| Exact integer-paise arithmetic (`BigInt`) | `billing-calculator.ts` (`calculateBillTaxAndTotals`, `validateAndComputeCashSettlement`) | `m2e.unit.test.ts` (`3/3`), `m2e.int.test.ts` (`T1 ₹745.50`, `T2 ₹178.50`) |
| `2.5%` CGST + `2.5%` SGST rounded half-up per component | `roundHalfUpDiv10000` on `cgstBpsSnapshot=250`, `sgstBpsSnapshot=250`; ₹710 -> ₹17.75 + ₹17.75 = ₹745.50; ₹170 -> ₹4.25 + ₹4.25 = ₹178.50 | `m2e.unit.test.ts`, `m2e.int.test.ts`, `verify:m2e:ramanam` |
| Non-fiscal demonstration tax labeling | `Demonstration tax — Non-fiscal academic policy` / `Non-fiscal demonstration receipt` displayed on Cashier & Guest UI + `Receipt.snapshotJson` | `GuestBillView.tsx`, `ReceiptPrintableCard.tsx`, `m2e-guest-receipt-390.png` |
| Session-first transaction locking (`FOR UPDATE`) | `DiningSession` locked first, then `Bill`, `Order`, `KitchenTask`, `ServiceRequest` inside `$transaction` | `billing.service.ts`, `m2e.int.test.ts` concurrent finalize/settle tests |
| Finalization blockers enforced server-side | Blocks on `PENDING` orders, unserved non-cancelled/non-blocked `KitchenTask`s, and `OPEN`/`ACKNOWLEDGED` `BILL` requests | `m2e.int.test.ts`, `m2e-cashier-blockers-1440.png` |
| Immutable `BillRevision` payable snapshot | Created on `finalize` with `status = CURRENT`; `Bill.currentRevisionId` FK points to it | `m2e.int.test.ts`, `verify:m2e:ramanam` |
| Single `EFFECTIVE` payment per `Bill` | Partial unique index `payments_one_effective_per_bill` + transactional check + idempotency | `m2e.int.test.ts` (SQL constraint + concurrent settle), `verify:m2e:ramanam` |
| Exact tender & change rules | `CASH`: `cashTenderMinor >= totalMinor`, `changeMinor = cashTenderMinor - totalMinor`; `UPI_EXTERNAL` & `CARD_EXTERNAL`: `cashTenderMinor = null`, `changeMinor = null` | `m2e.unit.test.ts`, `m2e.int.test.ts`, `verify:m2e:ramanam` (`₹800 -> ₹54.50`) |
| Immutable `Receipt` issued atomically with settlement | `Receipt` created in same settlement transaction with `snapshotJson` | `m2e.int.test.ts`, `verify:m2e:ramanam` |
| M2E does NOT close session or release table | `settle` leaves `DiningSession.status = CLOSING` and `Table.status = OCCUPIED` | `m2e.int.test.ts`, `verify:m2e:ramanam` (`closed_sessions: 0, occupied_tables: 3`) |
