# DineFlow — M2G Source Attribution

**Candidate Commit (Application, Tests, Scripts, Demo Docs):** `3a434b097b3581638b7743f019f360c9eda8f7e0` (`fix(m2g): wait for begin-checkout button readiness across sequential settlements`)  
**Preceding Feature Commit:** `1ede9d00f7847507c4da9aeeb5c728fb50ea9034` (`feat(m2g): end-to-end Ramanam integration, master simulation, responsive QA, and interactive demo`)  
**Pre-M2G Baseline Commit:** `6f19b493ec906ed3a491f09a4110293db506192e` (M2F documentation freeze) / `90210fbeebe683865931c1b26960edf82fb1b00c` (M2F accepted application commit)

---

## 1. Tracked Changes Introduced in M2G (`6f19b49..3a434b0`)

### Operations UI & Unit Tests (`apps/operations/`)
- `apps/operations/src/lib/usePendingIds.ts` *(Added)* — Reference-counted per-ID pending tracker hook.
- `apps/operations/src/features/waiter-serving/WaiterServingPanel.tsx` *(Modified)* — Per-item serving pending isolation.
- `apps/operations/src/features/waiter-requests/WaiterRequestsPanel.tsx` *(Modified)* — Per-request ack/complete/dismiss pending isolation.
- `apps/operations/src/features/waiter-orders/WaiterOrderInboxPanel.tsx` *(Modified)* — Per-order accept/reject pending isolation.
- `apps/operations/src/features/waiter-floor/WaiterFloorPanel.tsx` *(Modified)* — Per-action waiter floor pending isolation.
- `apps/operations/src/workspaces/kitchen/KitchenWorkspace.tsx` *(Modified)* — Per-task kitchen pending isolation.
- `apps/operations/src/features/cashier-billing/CashierBillingFeature.tsx` *(Modified)* — Order `setFeedback(...)` before background `qc.invalidateQueries(...)`.
- `apps/operations/src/features/waiter-serving/WaiterPanels.perRowPending.test.tsx` *(Added)* — 3 component tests verifying per-row disabled state isolation.

### Root Config & Package Scripts
- `package.json` *(Modified)* — Added `verify:m2g:ramanam`, `verify:m2g:smoke`, `verify:m2g:scenario`, `verify:m2g:responsive`, `demo:ramanam:start`, `demo:ramanam:stop`.
- `README.md` *(Modified)* — Documented M2G verification and Ramanam demonstration scripts.

### M2G Verification Harness (`scripts/verification/m2g/`)
- `scripts/verification/m2g/verify-m2g-env.mjs` *(Added)*
- `scripts/verification/m2g/verify-m2g-ownership.test.mjs` *(Added)*
- `scripts/verification/m2g/verify-m2g-ramanam.mjs` *(Added)*
- `scripts/verification/m2g/verify-m2g-responsive.mjs` *(Added)*
- `scripts/verification/m2g/verify-m2g-scenario.mjs` *(Added)*
- `scripts/verification/m2g/verify-m2g-smoke.mjs` *(Added)*
- `scripts/verification/m2g/demo-ramanam-start.mjs` *(Added)*
- `scripts/verification/m2g/demo-ramanam-stop.mjs` *(Added)*

### M2G E2E Simulation & Assertions (`tests/e2e/m2g/`)
- `tests/e2e/m2g/actors/actor-harness.ts` *(Added in `1ede9d0`, refined in `3a434b0`)*
- `tests/e2e/m2g/assertions/invariants.ts` *(Added)*
- `tests/e2e/m2g/fixtures/ramanam-plan.mjs` *(Added)*
- `tests/e2e/m2g/scenarios/scenarios.ts` *(Added)*
- `tests/e2e/m2g/m2g-scenarios.spec.ts` *(Added)*
- `tests/e2e/m2g/m2g-master.spec.ts` *(Added)*
- `tests/e2e/m2g/m2g-responsive.spec.ts` *(Added)*

### Demonstration Guides (`docs/demonstrations/`)
- `docs/demonstrations/ACTOR_QUICK_REFERENCE.md` *(Added)*
- `docs/demonstrations/DEMO_STARTUP_GUIDE.md` *(Added)*
- `docs/demonstrations/DEMO_VERIFICATION_REPORT.md` *(Added)*
- `docs/demonstrations/RAMANAM_DEMO_GUIDE.md` *(Added)*
- `docs/demonstrations/SGP_DEMO_STORYBOARD.md` *(Added)*

### Milestone Evidence & Acceptance Docs (`docs/milestones/M2G/**`)
- Added on top of `3a434b0` in a dedicated docs/evidence-only commit so candidate commit `3a434b097b3581638b7743f019f360c9eda8f7e0` remains completely immutable.
