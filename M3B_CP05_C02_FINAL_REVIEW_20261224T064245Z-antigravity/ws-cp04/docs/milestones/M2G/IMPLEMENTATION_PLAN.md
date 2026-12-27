# DineFlow — M2G Implementation Plan & Verification Architecture

**Project:** DineFlow — Connected Restaurant Operating Platform (`F:\DineFlow`)  
**Active Dataset:** Ramanam — Authentic South Indian (`ramanam`, INR, `Asia/Kolkata`)  
**Candidate Application/Test Commit:** `3a434b097b3581638b7743f019f360c9eda8f7e0` (`feat/m2f-exceptions-closure`)

---

## 1. Approved Scope & Design Decisions

M2G integrates previously verified milestones (M0, M1, M2A, R01, M2B, R02, M2C, M2D, R03, M2E, M2F) into a single realistic multi-actor restaurant operation:

1. **Realistic operational simulation:** Overlapping 8-table waves across `T1`–`T8`, not isolated happy-path smoke only.
2. **Hybrid automated Playwright + interactive human demo:** Automated E2E runs against owned disposable PostgreSQL (`127.0.0.1:5435`) alongside standalone `pnpm demo:ramanam:start` / `pnpm demo:ramanam:stop` scripts with LAN IPv4 discovery and redacted credentials.
3. **Hybrid modular orchestration:** Independently runnable isolated scenarios (`T1`–`T8` via `pnpm verify:m2g:scenario`) plus a consolidated concurrent master simulation (`CP01`–`CP09` via `pnpm verify:m2g:ramanam`).
4. **Full negative, authorization & recovery coverage:** Cross-station 403/UI denial, blocked-task 409 ready refusal, waiter post-prep cancel 403, pre-prep queued cancel, post-prep & post-serve waivers, external payment uncertainty -> failure -> Cashier 403 -> Manager `UNPAID_EXCEPTION` closure -> Manager historical card recovery, Cashier 403/409 historical settle rejection, stale GET response rejection, and Table `T8` deactivated/unactivated access guards.
5. **Cross-role responsive & per-row UI stabilization:** Eliminate sibling button blocking across Waiter/Kitchen panels via per-ID pending tracking (`usePendingIds`) and surface synchronous Cashier feedback prior to background query invalidation.

---

## 2. Architecture Layout Implemented

| Layer | Paths | Purpose |
|---|---|---|
| Shared per-ID pending hook | [usePendingIds.ts](file:///F:/DineFlow/apps/operations/src/lib/usePendingIds.ts) | Tracks active async mutations per entity ID rather than disabling sibling rows |
| Staff Workspace UI fixes | [WaiterServingPanel.tsx](file:///F:/DineFlow/apps/operations/src/features/waiter-serving/WaiterServingPanel.tsx), [WaiterRequestsPanel.tsx](file:///F:/DineFlow/apps/operations/src/features/waiter-requests/WaiterRequestsPanel.tsx), [WaiterOrderInboxPanel.tsx](file:///F:/DineFlow/apps/operations/src/features/waiter-orders/WaiterOrderInboxPanel.tsx), [WaiterFloorPanel.tsx](file:///F:/DineFlow/apps/operations/src/features/waiter-floor/WaiterFloorPanel.tsx), [KitchenWorkspace.tsx](file:///F:/DineFlow/apps/operations/src/workspaces/kitchen/KitchenWorkspace.tsx), [CashierBillingFeature.tsx](file:///F:/DineFlow/apps/operations/src/features/cashier-billing/CashierBillingFeature.tsx) | Per-row disabled state isolation + immediate Cashier feedback state transitions |
| Unit tests | [WaiterPanels.perRowPending.test.tsx](file:///F:/DineFlow/apps/operations/src/features/waiter-serving/WaiterPanels.perRowPending.test.tsx) | Verifies sibling serving/request/order action buttons remain interactive while one row is in flight |
| M2G Verification Harness | `scripts/verification/m2g/*.mjs` & `.test.mjs` | Owned disposable DB provisioning, cryptographic ownership negative tests, LAN demo start/stop, single-scenario/smoke/master/responsive runners |
| M2G E2E Scenarios & Actors | `tests/e2e/m2g/**` | Independent BigInt minor-unit ledger (`ramanam-plan.mjs`), reusable multi-role actors (`actor-harness.ts`), cache/WS/DB invariants (`invariants.ts`), isolated scenarios `T1`–`T8`, Master `CP01`–`CP09`, Responsive 24-viewport QA |
| Interactive Demo Guides | `docs/demonstrations/*.md` | Presentation scripts, role credentials lookup rules, LAN demo guide, SGP storyboard |
