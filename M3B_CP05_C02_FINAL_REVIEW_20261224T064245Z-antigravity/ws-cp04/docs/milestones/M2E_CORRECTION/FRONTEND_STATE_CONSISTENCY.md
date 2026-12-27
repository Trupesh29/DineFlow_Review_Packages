# Frontend State Consistency (`V02`, `V03`, `V04`, `V05`, `M2E-F02`)

1. **`V02` & `V03` (`CashierBillingFeature.tsx`):**
   - `onMutate` calls `await qc.cancelQueries({ queryKey: ['billing'] })` to prevent stale in-flight GET responses from overwriting newer mutation state.
   - `onSuccess` synchronously reconciles `['billing', 'bill', id]` and `['billing', 'bills']` (including `summary.outstandingCount`, `outstandingAmountMinor`, `collectedAmountMinor`, `settledCount`) via `reconcileBillingCache`, awaits `qc.invalidateQueries({ queryKey: ['billing'] })`, and only then shows `setFeedback(...)`.
   - Action buttons (`Begin checkout`, `Finalize bill`) disable while any billing mutation is pending.
2. **`V04` (`billing.service.ts`):**
   - `computeBlockers` returns `[]` whenever `bill.status !== 'DRAFT'`. `FINALIZED` and `SETTLED` bills never display obsolete `DRAFT` blockers.
3. **`V05` (`GuestTablePage.tsx`):**
   - Shares `['guest', 'bill', observedSessionId]` with `GuestBillView.tsx` and renders:
     - `CLOSING + DRAFT`: `"Bill preparation is underway. Additional food ordering is paused."`
     - `CLOSING + FINALIZED`: `"Bill finalized and ready for payment. Additional food ordering remains paused."`
     - `CLOSING + SETTLED`: `"Payment recorded and receipt available. Food ordering for this visit is closed."`
4. **`M2E-F02` (`OwnerWorkspace.tsx`):**
   - Manager (`billing:read` without `admin:manage`) lands directly on `Billing & Checkout` (`Checkout queue`) and does not see Owner-only configuration tabs (`Tables & QR`, `Menu catalog`, `Stations & Staff`, `Settings & Audit`). Direct `GET /api/v1/admin/menu` continues returning `403`.
