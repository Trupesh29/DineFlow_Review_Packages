# M2E Implementation Report

## 1. Scope Implemented

M2E completes DineFlow's billing, checkout finalization, manual settlement, and immutable receipt issuance lifecycle on top of the frozen R03 foundation:

1. **Additive Financial Schema (`20261215000000_m2e_billing_revisions_payments_receipts`)**:
   - Added `BillRevisionStatus`, `PaymentStatus`, `PaymentMethod`, `ReceiptStatus` enums.
   - Added `Bill.currentRevisionId` (`current_revision_id`) pointing to `BillRevision`.
   - Added `BillRevision`, `Payment`, and `Receipt` models with non-negative `CHECK` constraints and partial unique indexes (`bill_revisions_one_current_per_bill`, `payments_one_effective_per_bill`, `payments_one_uncertain_per_bill`).
2. **Integer-Paise Financial Calculator (`apps/api/src/modules/billing/billing-calculator.ts`)**:
   - Exact integer `BigInt` paise subtotal summation, `2.5%` (`250` bps) CGST and `2.5%` (`250` bps) SGST rounded half-up per tax component, `CASH` tender >= payable validation, and `changeMinor = cashTenderMinor - payableMinor`.
3. **Backend `BillingModule` (`apps/api/src/modules/billing/`)**:
   - `GET /api/v1/billing/bills` (`billing:read`) — queue/settled tabs & summary totals.
   - `GET /api/v1/billing/bills/:id` (`billing:read`) — full bill detail, line items, blocker evaluation, revisions, payments, and receipt.
   - `POST /api/v1/billing/sessions/:id/begin-checkout` (`billing:finalize`) — session-first lock, transitions `OPEN -> CLOSING`, completes outstanding `BILL` request (`OPEN`/`ACKNOWLEDGED -> COMPLETED`), blocks new orders.
   - `POST /api/v1/billing/bills/:id/finalize` (`billing:finalize`) — verifies `CLOSING` session, zero `PENDING` orders, zero `QUEUED`/`PREPARING`/`READY` unserved/unblocked `KitchenTask`s, zero `OPEN`/`ACKNOWLEDGED` `BILL` requests, creates `CURRENT` `BillRevision` snapshot, transitions `Bill` `DRAFT -> FINALIZED`.
   - `POST /api/v1/billing/bills/:id/settle` (`billing:settle`) — validates `FINALIZED` bill, `CLOSING` session, exact `billRevisionId`, exact `amountMinor`, and `CASH`/`UPI_EXTERNAL`/`CARD_EXTERNAL` tender rules; atomically creates `Payment` (`EFFECTIVE`) and `Receipt` (`ISSUED`), marks `Bill` `SETTLED`, leaves `DiningSession` `CLOSING` and `Table` `OCCUPIED` (M2F table release).
   - `GET /api/v1/billing/receipts/:id` (`billing:read`) — returns immutable receipt snapshot.
   - `GET /api/v1/guest/bill` & `GET /api/v1/guest/receipt` (`@GuestAuth()`) — session-scoped guest bill and settled receipt views.
4. **Connected Realtime (`apps/api/src/realtime/realtime.gateway.ts`)**:
   - Routes `bill.*` (`bill.checkout_started`, `bill.finalized`, `bill.settled`) to `CASHIER`, `MANAGER`, `OWNER`, `WAITER`, and `guest:session:<sessionId>`.
   - Routes `kitchen.task.*` and `order.*` to `CASHIER` as well so live blockers and bill items update automatically.
5. **Frontend Workspaces**:
   - `apps/operations/src/features/cashier-billing/` (`CashierBillingFeature.tsx`, `ReceiptPrintableCard.tsx`, `currency.ts`) wired into `CashierWorkspace.tsx` and `OwnerWorkspace.tsx` (`Billing & Checkout` tab).
   - `apps/guest/src/features/bill/GuestBillView.tsx` wired into `GuestTablePage.tsx` (`Bill` tab) with live running bill, finalized notice, and printable non-fiscal receipt.

## 2. Explicit M2F Boundary Preserved

- No `reopen` endpoint, no `BillAdjustment`, no `PAYMENT_UNCERTAIN` resolution, no `reverse-settlement`, no `sessions:close`, and no `mark-clean` table release.
- Settling a bill leaves `DiningSession.status = CLOSING` and `Table.status = OCCUPIED`.
