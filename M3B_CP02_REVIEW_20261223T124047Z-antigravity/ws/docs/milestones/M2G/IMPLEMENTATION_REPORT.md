# DineFlow — M2G Implementation Report

**Candidate Commit:** `3a434b097b3581638b7743f019f360c9eda8f7e0` (`feat/m2f-exceptions-closure`)  
**Scope:** End-to-end Ramanam simulation harness, cross-role UI stabilization, responsive QA, and interactive demo tooling.

---

## 1. Cross-Role UI Stabilization & Bug Fixes

During realistic concurrent multi-row operations in `apps/operations`, two usability defects were resolved cleanly without altering approved design tokens or backend contracts:

1. **Per-row pending isolation ([usePendingIds.ts](file:///F:/DineFlow/apps/operations/src/lib/usePendingIds.ts)):**
   - Replaced shared `mutation.isPending` disabled checks that froze sibling rows in:
     - [WaiterServingPanel.tsx](file:///F:/DineFlow/apps/operations/src/features/waiter-serving/WaiterServingPanel.tsx) (`markServed`)
     - [WaiterRequestsPanel.tsx](file:///F:/DineFlow/apps/operations/src/features/waiter-requests/WaiterRequestsPanel.tsx) (`acknowledge` / `complete` / `dismiss`)
     - [WaiterOrderInboxPanel.tsx](file:///F:/DineFlow/apps/operations/src/features/waiter-orders/WaiterOrderInboxPanel.tsx) (`accept` / `reject`)
     - [WaiterFloorPanel.tsx](file:///F:/DineFlow/apps/operations/src/features/waiter-floor/WaiterFloorPanel.tsx)
     - [KitchenWorkspace.tsx](file:///F:/DineFlow/apps/operations/src/workspaces/kitchen/KitchenWorkspace.tsx)
   - Verified with new unit tests in [WaiterPanels.perRowPending.test.tsx](file:///F:/DineFlow/apps/operations/src/features/waiter-serving/WaiterPanels.perRowPending.test.tsx) (3 tests passing in `pnpm test`).
2. **Synchronous Cashier feedback before query invalidation ([CashierBillingFeature.tsx](file:///F:/DineFlow/apps/operations/src/features/cashier-billing/CashierBillingFeature.tsx)):**
   - Reordered `setFeedback(...)` before `await qc.invalidateQueries(...)` in `beginMut`, `finalizeMut`, `settleMut`, and `resolveUncertainMut` so cashiers see immediate confirmation state without waiting for background cache invalidation network roundtrips.
   - Paired with [actor-harness.ts](file:///F:/DineFlow/tests/e2e/m2g/actors/actor-harness.ts#L316-L321) waiting for `"Begin checkout"` enablement when settling sequential tables while background invalidation completes.

---

## 2. M2G Verification Harness & E2E Simulation Suite

- **Owned environment provisioning ([verify-m2g-env.mjs](file:///F:/DineFlow/scripts/verification/m2g/verify-m2g-env.mjs)):** Provisions run-owned disposable PostgreSQL DBs on `127.0.0.1:5435` with SHA-256 cryptographic resident markers, builds `nginx-http.conf` against `host.docker.internal`, launches isolated API + Nginx container, optionally provisions secondary station-scoped `kitchen-dosa@ramanam.demo` (`Dosa` station only), and enforces fail-closed marker-verified teardown.
- **Negative ownership safety tests ([verify-m2g-ownership.test.mjs](file:///F:/DineFlow/scripts/verification/m2g/verify-m2g-ownership.test.mjs)):** 3 tests verifying refusal of protected DBs, non-5435 endpoints, mismatched proofs, non-`ramanam` dataset, forged resident markers, and guaranteed cleanup on simulated errors.
- **Independent BigInt ledger ([ramanam-plan.mjs](file:///F:/DineFlow/tests/e2e/m2g/fixtures/ramanam-plan.mjs)) & invariant checks ([invariants.ts](file:///F:/DineFlow/tests/e2e/m2g/assertions/invariants.ts)):** Independently verifies integer minor-unit billing, tax half-up rounding, TanStack Query cache privacy, localStorage cart clearing, Socket.IO `df:ready`/disconnect enforcement, and per-visit SQL state without importing production billing code.
- **Suites wired in [package.json](file:///F:/DineFlow/package.json):**
  - `pnpm verify:m2g:smoke` ([verify-m2g-smoke.mjs](file:///F:/DineFlow/scripts/verification/m2g/verify-m2g-smoke.mjs))
  - `pnpm verify:m2g:scenario` ([verify-m2g-scenario.mjs](file:///F:/DineFlow/scripts/verification/m2g/verify-m2g-scenario.mjs))
  - `pnpm verify:m2g:ramanam` ([verify-m2g-ramanam.mjs](file:///F:/DineFlow/scripts/verification/m2g/verify-m2g-ramanam.mjs))
  - `pnpm verify:m2g:responsive` ([verify-m2g-responsive.mjs](file:///F:/DineFlow/scripts/verification/m2g/verify-m2g-responsive.mjs))
  - `pnpm demo:ramanam:start` / `pnpm demo:ramanam:stop` ([demo-ramanam-start.mjs](file:///F:/DineFlow/scripts/verification/m2g/demo-ramanam-start.mjs), [demo-ramanam-stop.mjs](file:///F:/DineFlow/scripts/verification/m2g/demo-ramanam-stop.mjs))
