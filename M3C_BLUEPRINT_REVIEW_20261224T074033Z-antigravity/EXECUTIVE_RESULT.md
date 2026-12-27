# DineFlow M3C Blueprint Review — Executive Result

- **Package:** `M3C_BLUEPRINT_REVIEW_20261224T074033Z-antigravity`
- **Generated (UTC):** `2026-12-24T07:40:33Z`
- **Role:** Independent senior software architect and reviewer (Antigravity)
- **Mode:** Read-only source inspection and blueprint review (NO implementation, NO repo edits, NO tests, NO DB connections)
- **Repository:** `F:\DineFlow` | **Branch:** `Trupesh2`
- **HEAD:** `ca2027e5718f7b664b32426f5fcdae943bf48c8e`
- **Tree:** `28be3078e40cd0872b6bff1db0e3c85a7434d177`
- **Parent:** `d4c46dd31eadd984859d4cf5938c61ce4b09edf3`
- **Verdict:** **M3C BLUEPRINT REVIEW CONDITIONAL — OWNER DECISIONS OR SOURCE GAPS REMAIN**

## 1. Baseline & Provenance Verification
- Tracked modified files: `0` | Staged files: `0` | Historical annotated tags: `11`
- Historical untracked paths: `1,118` (canonical SHA-256: `6944461c0855610e5806decabffce10fa41881d30da9f612da4967bbb6fa28f2`)
- All `19` sealed M3 packages located under `F:\DineFlow-Review-Packages` totaling `4,502` indexed entries (`missingPkgs: []`).
  - `M3B_FINAL_FREEZE_20261224T072018Z-antigravity`: `8` files, index SHA-256 `deb75237425be8700ab044e3c16f02427ffc06700592e8ee4f5269288c7902e7`
  - `M3B_CP05_C02_FINAL_REVIEW_20261224T064245Z-antigravity`: `153` files, index SHA-256 `3f8a711bd56a1e06f4f52fc2d8c89204654e40eb14790aed644400a5fd890248`
- Protected DB fingerprint checks: **NOT_RUN** (read-only static planning only; no DB connections authorized or made).

## 2. Material Source-Grounded Findings
1. **R1 Privacy Leak Risk (`apps/api/src/modules/sessions/sessions.service.ts:1464`):** `revokeGuestCredential` enqueues `guest.revoked` into `operational_events` / `event_outbox` with `payload: { sessionId, reason: input.reason }` (raw staff free-text reason). By contrast, `apps/api/src/realtime/realtime-revocation.service.ts:311` emits literal `'released'` on the guest's direct socket disconnect, and `apps/api/src/realtime/realtime.gateway.ts:511-527` projects only the strict `RealtimeInvalidationEventDto` allowlist. **Recommendation:** Redact/classify outbox payload `reason` to `'released'` (keeping full free-text reason only in `audit_logs.details` and `guest_credentials.revoke_reason`).
2. **Dropped Realtime Event (`apps/api/src/realtime/realtime.gateway.ts:422-509`):** `resolveTargetRooms()` has **no rule** for `guest.revoked`, returning `[]`. Staff screens therefore do not receive live invalidation when a device is released (`M3-SYNC-04`). **Recommendation:** Route `guest.revoked` to `WAITER`, `CASHIER`, `MANAGER`, `OWNER` rooms (never `KITCHEN` or guest rooms).
3. **Active Legacy Callers Remaining (`CP06`):**
   - `POST /guest/orders/initial` is **already retired** (`orders.controller.ts:75`, returns `410 GONE`).
   - `POST /guest/orders/initial/reconcile` (`orders.controller.ts:86`) is **still called** by `apps/guest/src/features/cart/orderSubmission.ts:173` for pre-claim `INITIAL` localStorage records.
   - `POST /guest/sessions/replacement-request` (`sessions.controller.ts:267`) has **zero frontend callers**.
   - `POST /staff/sessions/:id/approve-guest` (`sessions.controller.ts:118`) and `replace-guest` (`sessions.controller.ts:130`) are still called by `WaiterOrderInboxPanel.tsx:133-135`.
   - `POST /guest/session/promote` (`sessions.controller.ts:314`) is still called by `GuestTablePage.tsx:271` and `GuestOrdersView.tsx:36`.
   - `POST /guest/session/recover` (`sessions.controller.ts:330`) is **active and required** (`orderSubmission.ts:88`) — **MUST KEEP**.
4. **Test-Safety Note:** `UnverifiedOrderNotice.tsx` (CP03-F-01 safety) and `ReleasePhoneForm.tsx` (`staleTime: Infinity` snapshot safety) must be **preserved** during CP06/CP07.

## 3. Why Conditional (Owner Decisions Required Before Implementation)
1. **`D-C02`:** Choose whether `POST /guest/orders/initial/reconcile` should be retired (`410 GONE`, with local fail-closed handling in `orderSubmission.ts`) or kept read-only for an upgrade transition window.
2. **`D-C01`:** Confirm `410 GONE` contract (error code, no business DB access) for retiring `replacement-request`, `approve-guest`, `replace-guest`, and `session/promote`, and authorize migrating the referencing API integration tests (`m2b`, `m2c`, `m2d`, `m2f`, `realtime-auth-revocation`).
3. **`D-C04`:** Confirm storing classified reason (e.g., `'released'` / `'replaced'` / `'session_closed'`) in `operational_events.payload` while preserving free-text `input.reason` exclusively in `audit_logs.details` and `guest_credentials.revoke_reason`.
4. **`D-C06`:** Confirm removing obsolete `PROVISIONAL` verification UI (`verifyBrowserOnlyMutation`, `promoteMut`, auto-promote effect) in M3C while preserving `UnverifiedOrderNotice.tsx` for historical never-verified orders.

## 4. Boundaries & Honest Disclosures
- Zero repository files edited; zero dependencies installed; zero builds/tests executed; zero DB connections made; zero Git mutations; zero direct handoff to Claude.
- No verbatim text of `D-C01`–`D-C10` beyond the session context was present in repository docs; each decision row in `ARCHITECTURE_DECISIONS.md` clearly separates observed source facts from proposed refinements for owner confirmation.
