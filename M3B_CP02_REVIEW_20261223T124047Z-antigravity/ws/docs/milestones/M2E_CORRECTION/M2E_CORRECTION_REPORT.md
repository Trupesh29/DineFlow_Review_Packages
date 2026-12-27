# M2E Correction Report

## Summary of Changes

1. **Financial Correctness (`0e4ac1f` — `M2E-F01`):**
   - `apps/api/src/modules/billing/billing.service.ts`: Added transactional `EMPTY_OR_ZERO_TOTAL_BILL` guards inside `beginCheckout` and `finalizeBill` (after `FOR UPDATE` row locks and version checks, before any revision creation, bill status mutation, audit log, or outbox insertion). Updated `computeBlockers` to include `EMPTY_BILL` for empty/zero `DRAFT` bills and return `[]` for `FINALIZED`/`SETTLED` bills (`V04`). Updated `canBeginCheckout` and `canFinalize` to require `items.length > 0 && totalMinor > 0n`.
   - `apps/api/src/modules/billing/tests/m2e.int.test.ts`: Added permanent integration test `M2E-F01 & V04` verifying rejection of empty `begin-checkout` (`OPEN` preserved) and empty `finalize` (`DRAFT`, `currentRevisionId: null`, `0` revisions, `0` payments, `0` receipts, `0` `bill.finalized` events, `0` `billing.finalized` audits) and `blockerCount === 0` on `FINALIZED`/`SETTLED` bills.

2. **Frontend State Consistency (`c7ef0cf` — `V02`, `V03`, `V05`, `M2E-F02`):**
   - `apps/operations/src/features/cashier-billing/CashierBillingFeature.tsx`: Added `reconcileBillingCache`, `qc.cancelQueries({ queryKey: ['billing'] })` in `onMutate`, synchronous cache reconciliation + awaited `invalidateQueries` before `setFeedback` in `beginMut`/`finalizeMut`/`settleMut`, pending-mutation button guards, and empty-bill UI banner.
   - `apps/guest/src/features/guest-access/pages/GuestTablePage.tsx`: Derived guest banner from `(hasActiveSession, isClosing, guestSession.status, guestBillStatus)` so `CLOSING + SETTLED` displays `"Payment recorded and receipt available. Food ordering for this visit is closed."` without the stale `"Bill preparation is underway"` banner.
   - `apps/operations/src/workspaces/owner/OwnerWorkspace.tsx` & `tests/e2e/m2a-owner-config.spec.ts`: Defaulted Manager (`billing:read` without `admin:manage`) to `Billing & Checkout`, hid Owner-only config tabs when `!canAdminManage`, and updated `m2a-owner-config.spec.ts` while preserving the server `403` check on `/api/v1/admin/menu`.

3. **Mobile Settlement, Print-Media Receipts & Integration Reliability (`37b02fe` — `M2E-G01`, `M2E-G02`, `test:int`):**
   - `apps/api/src/modules/sessions/tests/m2b.int.test.ts`: Cleared prior `PENDING` outbox rows inside `F-B03` after `setPollingPaused(true)` so `r1.retried` is deterministically `1`.
   - `tests/e2e/m2e-billing-settlement.spec.ts`: Added empty-bill UI verification, multi-cashier Socket.IO convergence, 390px mobile cash tender validation + complete 390px `UPI_EXTERNAL` settlement, Playwright `emulateMedia({ media: 'print' })` + Chromium PDF generation for both staff & guest receipts, and Manager landing verification.
