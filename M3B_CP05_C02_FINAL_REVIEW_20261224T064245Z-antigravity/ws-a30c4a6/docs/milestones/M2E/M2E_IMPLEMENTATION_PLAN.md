# M2E — Implementation Plan & Gate 0 Reconciliation

## 1. Starting Checkpoint

- **Frozen R03 freeze commit:** `3fe62c7f5f95ffd43a49a2c9a4163178e6a6b815` (`r03-verified`)
- **Frozen R03 application commit:** `df56bec5a9f49ccd086b772e6ed2e4e7fff35577`
- **Preserved tags:** `m1-foundation-verified`, `m2b-verified`, `m2c-verified`, `m2d-verified`, `r03-verified`
- **Active dataset:** Ramanam — Authentic South Indian (`ramanam`, `dineflow_ramanam`, `INR`, `Asia/Kolkata`, Demo CGST 250 bps + Demo SGST 250 bps)

---

## 2. Existing Implementation Inventory

- `Bill` & `BillItem` (`apps/api/prisma/schema.prisma`): 1:1 `Bill` per `DiningSession`, created `DRAFT` at session open; `BillItem` 1:1 per accepted `OrderItem` with immutable snapshots.
- `calculateConsolidatedTax` (`apps/api/src/modules/menu/menu-quotation.service.ts`): BigInt half-up rounding `(subtotalMinor * BigInt(taxBps) + 5000n) / 10000n` per component at bill level.
- `OrderAcceptanceService` (`apps/api/src/modules/orders/order-acceptance.service.ts`): creates `BillItem` + `KitchenTask(QUEUED)` and recalculates `Bill` totals on every accepted QR/POS order.
- `ServiceService` (`apps/api/src/modules/service/service.service.ts`): `POST /guest/service-requests` (`BILL`) transitions `DiningSession` `OPEN -> CLOSING`, sets `checkoutStartedAt`, and blocks generic waiter/manager `complete`/`dismiss` (`409 BILL_CHECKOUT_REQUIRED`).
- `CashierWorkspace.tsx`: M1C stub (`Billing workspace` shell).

---

## 3. Schema Additions (`m2e_billing_revisions_payments_receipts`)

- **`Bill`:** Add `currentRevisionId String? @unique @map("current_revision_id")` + optional `currentRevision` relation (`[currentRevisionId, restaurantId] -> [id, restaurantId]`), `revisions`, `payments`, `receipts`.
- **`BillRevisionStatus` (`CURRENT`, `SUPERSEDED`):** `BillRevision` with `id`, `restaurantId`, `billId`, `revisionNumber`, `status`, `subtotalMinor`, `adjustmentMinor`, `cgstMinor`, `sgstMinor`, `totalMinor`, `snapshotJson`, `finalizedByUserId`, `finalizedAt`. Unique `(billId, revisionNumber)`, composite `(id, billId, restaurantId)`, partial unique index `bill_revisions_one_current_per_bill` (`WHERE status = 'CURRENT'`).
- **`PaymentStatus` (`EFFECTIVE`, `UNCERTAIN`, `FAILED`, `REVERSED`), `PaymentMethod` (`CASH`, `UPI_EXTERNAL`, `CARD_EXTERNAL`):** `Payment` with `id`, `restaurantId`, `billId`, `billRevisionId`, `status`, `method`, `amountMinor`, `cashTenderMinor`, `changeMinor`, `externalReference`, `recordedByUserId`, `recordedAt`, `reversedByUserId`, `reversedAt`, `reversalReason`. Partial unique indexes `payments_one_effective_per_bill` (`WHERE status = 'EFFECTIVE'`) and `payments_one_uncertain_per_bill` (`WHERE status = 'UNCERTAIN'`), plus SQL `CHECK` constraints (`amount_minor > 0`, `CASH` tender/change exactness, non-cash null tender/change).
- **`ReceiptStatus` (`EFFECTIVE`, `REVERSED`):** `Receipt` with `id`, `restaurantId`, `billId`, `paymentId` (`@unique`), `receiptNumber`, `status`, `snapshotJson`, `issuedAt`. Unique `(restaurantId, receiptNumber)` and composite FK to `Payment(id, billId, restaurantId)`.

---

## 4. API Contracts & Permissions

| Method & Path | Auth / Permission | Purpose |
|---|---|---|
| `GET /api/v1/billing/bills` | `billing:read` | List restaurant bills (`?status=`) with session, table, `BILL` request, and blocker counts |
| `GET /api/v1/billing/bills/:id` | `billing:read` | Full bill detail: items, revisions, payments, receipt summary, live checkout blockers |
| `POST /api/v1/billing/sessions/:id/begin-checkout` | `billing:settle` | `OPEN -> CLOSING` (or already `CLOSING`), completes `OPEN`/`ACKNOWLEDGED` `BILL` request |
| `POST /api/v1/billing/bills/:id/finalize` | `billing:settle` | Validates zero blockers, creates `BillRevision(CURRENT)`, `Bill -> FINALIZED` |
| `POST /api/v1/billing/bills/:id/settle` | `billing:settle` | Confirmed full `CASH` / `UPI_EXTERNAL` / `CARD_EXTERNAL` settlement, `Payment(EFFECTIVE)` + `Receipt(EFFECTIVE)`, `Bill -> SETTLED` |
| `GET /api/v1/billing/receipts/:id` | `billing:read` | Immutable `Receipt` snapshot |
| `GET /api/v1/guest/bill` | `@GuestAuth('APPROVED')` | Current session consolidated bill (running or finalized) |
| `GET /api/v1/guest/receipt` | `@GuestAuth('APPROVED')` | Current session `Receipt` (`404` before settlement) |

---

## 5. Transaction & Lock Order

All mutating billing transactions follow:
1. Idempotency check (`IdempotencyRecord`) — validated after authorization/scope.
2. Row locks in canonical order: `DiningSession FOR UPDATE` -> `Bill FOR UPDATE` -> `ServiceRequest` / `Order` / `KitchenTask` / `BillRevision` / `Payment`.
3. State/version/blocker/amount validation.
4. Persisted writes (`BillRevision`, `Payment`, `Receipt`, `Bill`, `AuditLog`, `OperationalEvent` + `EventOutbox`, `IdempotencyRecord`).
5. Post-commit `OutboxDispatcherService.triggerDispatch()`.

---

## 6. M2E vs M2F Boundary & Spec Reconciliation

- **Deferred to M2F (not implemented in M2E):** `reopen`, `BillAdjustment` / `SERVED_WAIVER`, `PAYMENT_UNCERTAIN` / `resolve-uncertainty`, `reverse-settlement`, `UNPAID_EXCEPTION`, `NO_CHARGE`, session closure (`sessions:close`), and table cleaning.
- **Spec note (`ExceptionRecord`):** `M2_DATABASE_SPECIFICATION.md` mentions `ExceptionRecord` as a shared M2D/M2E table, while §11 of the M2E authorization explicitly forbids fabricating `ExceptionRecord` tables or M2F exception resolution actions. Therefore, M2E enforces blockers from existing persisted models (`PENDING` orders, unserved/in-progress/blocked `KitchenTask`s, `DiningSession` / `Bill` status, and subtotal consistency).
- **Zero-total finalization:** If an empty `DRAFT` bill with `totalMinor === 0` is finalized, `BillRevision(CURRENT)` is created with `totalMinor = "0"`, while `settle` strictly requires `amountMinor > 0` (no fake zero-value `Payment`; `NO_CHARGE` closure belongs to M2F).

---

## 7. Frontend & Verification Plan

- **Frontend:** Implement `apps/operations/src/features/cashier-billing/` (`CashierWorkspace.tsx`, `D01`–`D05`, `D07`, printable `D04` receipt, manager/owner access) and `apps/guest/src/features/bill/` (`GuestBillView.tsx`, `GuestReceiptView.tsx`, `A07`, `A08`, `Bill` tab in `GuestTablePage.tsx`).
- **Tests:** Financial unit tests (`m2e.unit.test.ts`), PostgreSQL integration & concurrency/rollback/security tests (`m2e.int.test.ts`), Ramanam two-table browser acceptance (`tests/e2e/m2e-billing-settlement.spec.ts`, `scripts/verification/verify-m2e-ramanam.mjs`), populated upgrade verification, and complete `pnpm verify:m1`.
