# DineFlow — M2F Exception Management, Financial Recovery & Complete Dining Lifecycle

## 1. Scope Implemented

M2F completes the operational exception, financial recovery, and full dining-lifecycle turnover flows on top of the frozen `m2e-verified` baseline (`cd5ba1a3816d53c452b88ef05b960cc1f9656fdb`) using the **Ramanam — Authentic South Indian** dataset (`DINEFLOW_DATASET=ramanam`).

### Schema & Migration
- Additive migration: `apps/api/prisma/migrations/20261216000000_m2f_exceptions_and_adjustments/migration.sql`
- Added `BillAdjustmentType` (`PRE_PREP_CANCEL`, `POST_PREP_WAIVER`, `SERVED_WAIVER`), `ExceptionStatus` (`OPEN`, `RESOLVED`), `ExceptionType`, `BillAdjustment` (`@unique bill_item_id`, `CHECK (amount_minor > 0)`), `ExceptionRecord`, `PaymentMethodCorrection` (`CHECK (previous_method <> corrected_method)`), and audit columns on `KitchenTask` and `Payment`.

### Backend Capabilities
- **F1 Operational Exceptions:**
  - `POST /api/v1/kitchen/tasks/:id/block` and `POST /api/v1/kitchen/tasks/:id/unblock` (`KitchenController`, `KitchenService`) with `ExceptionRecord` (`BLOCKED_PREPARATION`) lifecycle and start/ready guards while blocked.
  - `POST /api/v1/staff/order-items/:id/cancel` (`OrdersController`, `OrdersService`) enforcing `orders:cancel_queued` for `QUEUED` items (`PRE_PREP_CANCEL`) and `exceptions:resolve_prep` for `PREPARING`/`READY` items (`POST_PREP_WAIVER`), with consolidated `A - C` recalculation and double-credit prevention in `OrderAcceptanceService`.
- **F2 Financial Adjustments & Checkout Reopening:**
  - `POST /api/v1/billing/bills/:id/adjustments` (`billing:adjust`) for `SERVED_WAIVER` adjustments on `DRAFT` bills.
  - `POST /api/v1/billing/bills/:id/reopen` (`billing:reopen_checkout` for `CLOSING + DRAFT`, `billing:reopen_finalized` for `FINALIZED` / `PAYMENT_REVERSED`, marking prior `BillRevision` `SUPERSEDED`).
- **F3 Payment Recovery:**
  - Extended `POST /api/v1/billing/bills/:id/settle` with `FAILED` and `UNCERTAIN` external payment outcomes and `billing:settle_historical` for `UNPAID_EXCEPTION` closed visits.
  - `POST /api/v1/billing/bills/:id/resolve-uncertainty` (`CONFIRMED` / `FAILED`), `POST /api/v1/billing/bills/:id/reverse-settlement` (`billing:reverse_settlement`), and `POST /api/v1/billing/bills/:id/correct-payment-method` (`PaymentMethodCorrection`).
- **F4 Session Closure & Table Turnover:**
  - `POST /api/v1/staff/sessions/:id/close` (`sessions:close` for `SETTLED` / `NO_CHARGE`, `sessions:close_unpaid` for `UNPAID_EXCEPTION`, requiring `departureConfirmed: true`, revoking all active `GuestCredential`s and `GuestBootstrap`s, disconnecting guest Socket.IO connections via `RealtimeRevocationService`, and moving `RestaurantTable` to `CLEANING`).
  - `POST /api/v1/staff/tables/:id/mark-clean` (`tables:mark_clean`, `CLEANING -> AVAILABLE`).
  - `RealtimeGateway` `table.*` room routing to restaurant staff.

### Frontend Integrations
- **Kitchen (`apps/operations/src/workspaces/kitchen/KitchenWorkspace.tsx`):** Report issue (`block`), unblock, and blocked state indicator.
- **Cashier & Manager (`apps/operations/src/features/cashier-billing/CashierBillingFeature.tsx`):** Served-item waiver (`Waive`), checkout/finalized reopen, `FAILED`/`UNCERTAIN` external outcomes, `resolve-uncertainty`, `reverse-settlement`, and `correct-payment-method`.
- **Waiter (`apps/operations/src/features/waiter-floor/WaiterFloorPanel.tsx`, `apps/operations/src/lib/realtime.ts`):** Departure-confirmed session closure (`SETTLED` / `NO_CHARGE` / manager `UNPAID_EXCEPTION`), `CLEANING` table state with `Mark table clean`, and `table.*` realtime invalidation.
- **Guest (`apps/guest/src/features/bill/GuestBillView.tsx`):** Adjusted/waived item strikethrough, adjustment total line, and `PAYMENT_UNCERTAIN` / `PAYMENT_REVERSED` banners.

## 2. Verification Evidence

- `pnpm typecheck`: PASS
- `pnpm lint`: PASS
- `pnpm build`: PASS
- `pnpm test`: PASS (34/34 API unit tests including `m2f.unit.test.ts`, 1/1 Guest, 1/1 Operations)
- `pnpm test:dev-config`: PASS (7/7)
- `node scripts/verification/harness-safety.test.mjs`: PASS (11/11)
- `node scripts/verification/verify-m2b-upgrade.mjs`: PASS (`ALL_UPGRADE_AND_CONSTRAINT_CHECKS_PASSED`)
- `pnpm test:int`: PASS (8/8 integration test files, 44/44 tests including `m2f.int.test.ts` on disposable PostgreSQL)
- `pnpm verify:ramanam`: PASS (`20261216T045421Z-babf82ef`)
- `pnpm verify:m2c:ramanam`: PASS (`20261216T045445Z-89e1f0d3`)
- `pnpm verify:m2d:ramanam`: PASS (`20261216T045517Z-15a82173`)
- `pnpm verify:m2e:ramanam`: PASS (`20261216T045652Z-1e003788`)
- `pnpm verify:m2f:ramanam`: PASS (`20261216T045757Z-9ab9eb85`)
- `pnpm verify:m1`: PASS (`20261216T045841Z-4cb9c55a`)

## 3. Screenshots

- [m2f-kitchen-blocked-desktop.png](screenshots/m2f-kitchen-blocked-desktop.png)
- [m2f-cashier-recovery-desktop.png](screenshots/m2f-cashier-recovery-desktop.png)
- [m2f-cashier-recovery-390.png](screenshots/m2f-cashier-recovery-390.png)
- [m2f-waiter-cleaning-desktop.png](screenshots/m2f-waiter-cleaning-desktop.png)
- [m2f-waiter-turnover-390.png](screenshots/m2f-waiter-turnover-390.png)
