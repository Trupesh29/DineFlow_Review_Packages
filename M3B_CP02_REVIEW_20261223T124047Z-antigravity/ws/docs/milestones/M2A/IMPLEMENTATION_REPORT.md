# M2A — Implementation Report

**Milestone:** `M2A — Restaurant Domain Foundation`  
**Date:** December 13, 2026  
**Baseline Preserved:** `m1-foundation-verified` (`6fea9d5e71eb1c3b348e765544a32836a7f35d9e`)

---

## 1. Blueprint Refinements Applied (`R01`–`R06`)
- `R01`: Updated `M2_DATABASE_SPECIFICATION.md` migration sequence (`M2B` includes minimum `Bill`; `M2C` includes `KitchenTask` + `BillItem`).
- `R02`: Split `POST /guest/orders` into `POST /guest/orders/initial` (`@Public()`) and `POST /guest/orders` (`@GuestAuth('APPROVED')`) in `M2_API_CONTRACTS.md`.
- `R03`: Recorded mandatory promotion & retry recovery gates in `M2_TRANSACTION_AND_REALTIME_DESIGN.md`.
- `R04`: Updated `G04_FINANCIAL_POLICY.md` tax formula (`AdjustedFoodSubtotal = OriginalAcceptedSubtotal - AdjustmentTotal`, ₹960/₹160/₹800/₹40/₹840 regression example).
- `R05`: Aligned `M2_STATE_MACHINES.md` for `CLOSING` on checkout request, `PAYMENT_REVERSED` → `SETTLED`, and `UNPAID_EXCEPTION` → `SETTLED`.
- `R06`: Enforced same-restaurant composite foreign keys across `KitchenStaffAssignment`, `RestaurantTable`, and `MenuItem`.

## 2. Actual Changed / Created Application Files
- **Schema & Seed:** `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/20261213121000_m2a_restaurant_menu_tables_f03/migration.sql`, `apps/api/src/database/seed.ts`.
- **Shared Contracts & Client:** `packages/contracts/src/restaurant/index.ts`, `packages/contracts/src/menu/index.ts`, `packages/contracts/src/index.ts`, `packages/api-client/src/client/api-client.ts`.
- **Backend Modules:** `apps/api/src/modules/restaurant/*` (`restaurant.module.ts`, `restaurant.service.ts`, `restaurant.controller.ts`, `tests/m2a.int.test.ts`), `apps/api/src/modules/menu/*` (`menu.module.ts`, `menu.service.ts`, `menu.controller.ts`), `apps/api/src/app.module.ts`, `apps/api/package.json`.
- **Operations Frontend:** `apps/operations/src/layouts/WorkspaceShellFrame.tsx`, `apps/operations/src/workspaces/owner/OwnerWorkspace.tsx`, `apps/operations/src/features/owner-config/*` (`TablesAndAreasPanel.tsx`, `MenuCatalogPanel.tsx`, `StationsAndStaffPanel.tsx`, `SettingsAndAuditPanel.tsx`).
- **Browser E2E:** `tests/e2e/m2a-owner-config.spec.ts`.
