# M2F Implementation Plan — Exception Management, Financial Recovery & Complete Dining Lifecycle

## 1. Starting Checkpoint & Baseline

- **Branch:** `feat/m2f-exceptions-closure` (branched from `codex/m2e-final-acceptance` at `1cc3dc3`, atop `m2e-verified` `cd5ba1a3816d53c452b88ef05b960cc1f9656fdb`).
- **Preserved Tags:** `m1-foundation-verified`, `m2b-verified`, `m2c-verified`, `m2d-verified`, `r03-verified`, `m2e-verified`.
- **Restaurant Dataset:** `Ramanam — Authentic South Indian` (`ramanam`, `dineflow_ramanam`, INR, `Asia/Kolkata`, 16 categories, 106 menu items, 4 stations).
- **Governing Policies:** `G03_GUEST_ACCESS.md`, `G04_FINANCIAL_POLICY.md`, `G05_EXCEPTION_POLICY.md`, and `docs/planning/M2/`.

## 2. Existing Feature Inventory

- `schema.prisma` already includes:
  - `DiningSession` (`closureOutcome`, `closureReason`, `departureConfirmedAt`, `closedByUserId`, `closedAt`)
  - `BillStatus` (`DRAFT`, `FINALIZED`, `SETTLED`, `PAYMENT_UNCERTAIN`, `PAYMENT_REVERSED`, `NO_CHARGE`, `UNPAID_EXCEPTION`)
  - `OrderItem` (`cancelledAt`, `cancelledByUserId`, `cancelReason`)
  - `KitchenTask` (`isBlocked`, `blockedReason`, `blockedAt`, `blockedByUserId`, `cancelledAt`)
  - `BillItem` (`voidedAt`, `voidedByUserId`, `voidReason`)
  - `PaymentStatus` (`EFFECTIVE`, `UNCERTAIN`, `FAILED`, `REVERSED`), `Payment` (`reversedByUserId`, `reversedAt`, `reversalReason`), `ReceiptStatus` (`EFFECTIVE`, `REVERSED`)
- `auth.constants.ts` currently defines M1–M2E permissions; M2F permissions (`sessions:close`, `sessions:close_unpaid`, `tables:mark_clean`, `orders:cancel_queued`, `exceptions:resolve_prep`, `billing:reopen_checkout`, `billing:reopen_finalized`, `billing:adjust`, `billing:reverse_settlement`, `billing:settle_historical`) will be added per `M2_PERMISSION_MATRIX.md`.

## 3. Additive Schema Changes (`20261216000000_m2f_exceptions_and_adjustments`)

1. **`BillAdjustment`** (`PRE_PREP_CANCEL`, `POST_PREP_WAIVER`, `SERVED_WAIVER`), `@unique` on `billItemId` so a line can never be credited twice, `CHECK (amount_minor > 0)`.
2. **`ExceptionRecord`** (`OPEN`, `RESOLVED`, `ExceptionType`: `BLOCKED_PREPARATION`, `POST_PREP_CANCELLATION`, `SERVED_WAIVER`, `PAYMENT_UNCERTAINTY`, `SETTLEMENT_REVERSAL`, `PAYMENT_METHOD_CORRECTION`, `UNPAID_DEPARTURE`).
3. **`PaymentMethodCorrection`** (`previousMethod`, `correctedMethod`, `reason`, `correctedByUserId`, `correctedAt`) — preserves original `Payment.method` and `Receipt.snapshotJson` immutably.
4. Additive nullable columns: `KitchenTask` (`unblockedAt`, `unblockedByUserId`, `cancelledByUserId`), `Payment` (`resolvedByUserId`, `resolvedAt`).

## 4. State-Transition & Permission Matrix

- Follows `M2_STATE_MACHINES.md` and `M2_PERMISSION_MATRIX.md` strictly:
  - `QUEUED` line cancel: `orders:cancel_queued` (Waiter, Manager, Owner).
  - `PREPARING`/`READY` unserved cancel: `exceptions:resolve_prep` (Manager, Owner).
  - `SERVED` line waiver: `billing:adjust` (Manager, Owner).
  - `KitchenTask` block/unblock: `kitchen:operate` (station-scoped) or `orders:confirm`/`exceptions:resolve_prep` (Manager, Owner).
  - Reopen `CLOSING + DRAFT`: `billing:reopen_checkout` (Cashier, Manager, Owner).
  - Reopen `FINALIZED` unpaid: `billing:reopen_finalized` (Manager, Owner).
  - Settle / record `UNCERTAIN` / `FAILED` / `resolve-uncertainty`: `billing:settle` (Cashier, Manager, Owner).
  - `reverse-settlement` / `correct-method` / `settle_historical` / `close_unpaid`: Manager, Owner only.
  - `sessions:close` (`SETTLED` or `NO_CHARGE`) & `tables:mark_clean`: Waiter, Cashier (where applicable — Waiter/Mgr/Owner for close & mark-clean; Cashier also permitted `sessions:close` per prompt §32), Manager, Owner.

## 5. Financial Calculation & Double-Credit Prevention

- `A` = sum of all accepted `BillItem.lineAmountMinor` (including voided items for historical accepted total `subtotalMinor`).
- `C` = sum of all `BillAdjustment.amountMinor` (one per cancelled/waived `BillItem`).
- `S = A - C` (never negative), `CGST = roundHalfUp(S * cgstBps / 10000)`, `SGST = roundHalfUp(S * sgstBps / 10000)`, `Payable = S + CGST + SGST`.
- `Bill.subtotalMinor` stores `A`, `Bill.adjustmentMinor` stores `C`, `Bill.totalMinor` stores `Payable`. Each `BillItem` can have at most one `BillAdjustment` (`@unique billItemId`).

## 6. Transaction Lock Order

`RestaurantTable` -> `DiningSession` -> `GuestCredential` / `Order` / `OrderItem` / `KitchenTask` / `ServiceRequest` -> `Bill` / `BillRevision` / `BillAdjustment` / `Payment` / `Receipt` -> `MenuItem` (`id ASC`).

## 7. Policy Clarifications Documented

1. **Draft checkout reopen & BILL `ServiceRequest`:** Reopening `CLOSING + DRAFT -> OPEN + DRAFT` keeps any `COMPLETED` `BILL` request history intact and dismisses/closes any lingering `OPEN`/`ACKNOWLEDGED` `BILL` request as `COMPLETED` (via reopen) so a subsequent `BILL` request can be created cleanly.
2. **Payment-method correction:** Implemented via `POST /api/v1/billing/bills/:id/correct-payment-method` (`billing:reverse_settlement` / Manager+Owner), creating a `PaymentMethodCorrection` + `ExceptionRecord` without altering `Payment.method` or `Receipt.snapshotJson`, and requiring `UPI_EXTERNAL <-> CARD_EXTERNAL` or valid `CASH` tender when correcting to/from `CASH` (rejecting fabricated tender).
3. **Closed-visit settlement reversal:** Permitted for Manager/Owner (`billing:reverse_settlement`) on `SETTLED` bills; transitions `Bill` to `PAYMENT_REVERSED`, `Payment` & `Receipt` to `REVERSED`, and keeps `DiningSession` `CLOSED` (with `Table` unchanged and `GuestCredential`s revoked); historical re-settlement uses `billing:settle_historical` / `billing:settle`.
