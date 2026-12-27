# M3C Implementation Blueprint (Proposed — Awaiting Owner Approval)

Two sequential checkpoints: **CP06** (Legacy Route & Verification UI Retirement) and **CP07** (Realtime Privacy, `guest.revoked` Staff Sync & Cross-Visit Proof).

## Checkpoint CP06 — Legacy Admission Route & Verification UI Retirement
- **Risk class:** R1 (auth/admission boundary & order reconciliation safety)
- **Prerequisite owner approvals:** `D-C01`, `D-C02`, `D-C06`
- **Exact likely paths:**
  - `apps/api/src/modules/sessions/sessions.controller.ts` — retire `approve-guest`, `replace-guest`, `replacement-request`, `session/promote` (`410 GONE`, no DB access)
  - `apps/api/src/modules/orders/orders.controller.ts` — retire `orders/initial/reconcile` (`410 GONE`) **if** owner approves `D-C02` retirement option
  - `apps/api/src/modules/sessions/sessions.service.ts` — keep `recoverGuestCredential`, `revokeGuestCredential`, and test-only `issueProvisionalInternal` (if still used by `testing/guest-admission.ts`)
  - `apps/guest/src/features/cart/orderSubmission.ts` — fail closed to `UNVERIFIABLE` if stale `INITIAL` localStorage entry encountered (if `D-C02` retires route)
  - `apps/guest/src/features/guest-access/pages/GuestTablePage.tsx` & `apps/guest/src/features/orders/GuestOrdersView.tsx` — remove auto-promote effect & manual `Complete verification` UI
  - `apps/operations/src/features/waiter-orders/WaiterOrderInboxPanel.tsx` — remove `verifyBrowserOnlyMutation` & `Verify browser separately`; **keep** `UnverifiedOrderNotice.tsx`
  - `packages/api-client/src/client/api-client.ts` — mark/remove obsolete client methods only after UI callers are removed
  - Affected tests: `m2b.int.test.ts`, `m2c.int.test.ts`, `m2d.int.test.ts`, `m2f.int.test.ts`, `guest-claim.int.test.ts`, `legacy-first-order.int.test.ts`, `reconciliation.int.test.ts`, `realtime-auth-revocation.int.test.ts`, `GuestCartPrivacy.test.tsx`, `GuestOrderRetry.test.tsx`, `GuestOrderSettlement.test.tsx`, `startOrdering.test.tsx`
- **Explicit exclusions:** Do NOT touch `POST /guest/session/recover`, `UnverifiedOrderNotice.tsx`, `ReleasePhoneForm.tsx`, `order-number.ts` (`D-08`), or `WaiterPosPanel.tsx`.
- **Estimated effort:** ~1 focused Claude implementation session + ~1 Antigravity independent acceptance session (total ~2–3 hours active engineering).

## Checkpoint CP07 — Realtime Privacy, `guest.revoked` Staff Sync & Cross-Visit Proof
- **Risk class:** R1 (privacy leak prevention, revocation fencing, cross-visit isolation)
- **Prerequisite owner approvals:** `D-C04`
- **Exact likely paths:**
  - `apps/api/src/modules/sessions/sessions.service.ts:1464` — replace raw `input.reason` in `guest.revoked` outbox payload with classified token `'released'` (retain free-text reason in `audit_logs.details` and `guest_credentials.revoke_reason` only)
  - `apps/api/src/realtime/realtime.gateway.ts:422-509` — add `guest.revoked` routing to `WAITER`, `CASHIER`, `MANAGER`, `OWNER` rooms only (exclude `KITCHEN` and guest rooms)
  - `apps/api/src/realtime/tests/realtime-auth-revocation.int.test.ts` — add privacy-projection test (poisoned free-text reason never emitted to guest or staff socket, never in outbox payload), `guest.revoked` staff room delivery test (`M3-SYNC-04`), and cross-visit isolation test (`M3-ACC-09`)
  - `apps/guest/src/lib/realtime.ts` & `apps/operations/src/lib/realtime.ts` — verify reconnect resync and absence of `reason` display; preserve `ReleasePhoneForm` `staleTime: Infinity`
  - `tests/e2e/m3b/release-phone.spec.ts` (or new `tests/e2e/m3c/` spec) — verify second waiter screen updates live when phone is released (`M3-S06` / `M3-I-SYNC-02`)
- **Explicit exclusions:** No distributed Redis/Socket.IO adapter, no `D-08` sequence, no visit-scoped POS carts, no receipt numbering, no physical-phone test claimed without device execution.
- **Estimated effort:** ~1 focused Claude implementation session + ~1 Antigravity independent acceptance session (total ~2–3 hours active engineering).

## Sequencing & Verification Strategy
1. Owner reviews and approves `D-C01`, `D-C02`, `D-C04`, `D-C06`.
2. Execute **CP06** -> author verification -> independent Antigravity acceptance -> owner-authorized local commit.
3. Execute **CP07** -> author verification -> independent Antigravity acceptance -> owner-authorized local commit.
4. Carry forward inherited obligations untouched: M3D (`D-08`), M3E (`R04I-C-04`), M3F (`R04F-A13`, `F-NEW-08`), M3G (`RAM-UPG-F01`, full M1/M2 gates, load, physical phone), M4 (`G05-REQ-11`), `CP03-F-03` (real DB cutover).
