# M3B CP03 — Findings

## CP03-F-01 — Legacy-first / Claim-second Staff Order Stranding
- **Severity:** P2 (operational workflow defect while `POST /guest/orders/initial` remains mounted; non-security)
- **Status:** REPRODUCED (source + live API `evidence/workflows/p1-probe-2.log`)
- **Reproduction Steps:**
  1. Waiter opens a table visit.
  2. Phone A bootstraps and submits `POST /guest/orders/initial` (`201`, order `PENDING`, credential `PROVISIONAL`).
  3. Before staff verifies Phone A, Phone B bootstraps and presses `Start Ordering` (`POST /guest/sessions/claim` → `200`, credential `APPROVED`).
  4. Waiter calls `POST /staff/orders/:orderId/accept` (with or without `verifyGuestCredentialId` + `correlationRef`).
- **Expected:** Staff can accept or cleanly recover a legitimate `PENDING` order.
- **Actual:** Without verification fields → `409 GUEST_VERIFICATION_REQUIRED`. With verification fields → `409 APPROVED_CREDENTIAL_EXISTS`. Zero kitchen tasks created. Waiter must reject (or let expire in 15 min) and re-enter via POS.
- **Root Cause:** `order-acceptance.service.ts:148-169` requires `authorizeGuestApprovalInTx(..., 'FIRST_APPROVAL')`, which rejects once an `APPROVED` credential exists (`sessions.service.ts:1079-1086`).
- **Impact:** Bounded to the pre-CP05 window while the legacy endpoint remains open (and the UI no longer offers the legacy first-order path). No unauthorized access, no kitchen dispatch, and no impact on Phone B's `APPROVED` credential or orders.
- **Proposed Correction:** Close `POST /guest/orders/initial` in **CP05** as part of the mandatory legacy-route removal gate.

## CP03-F-02 — Revoked/Expired Credential Matches `own` in Table Rate-Limit Bypass
- **Severity:** P3 (defense-in-depth nuance; no authorization bypass)
- **Status:** SOURCE-CONFIRMED (`apps/api/src/modules/sessions/sessions.service.ts:183-185`)
- **Detail:** `claimGuestSession` skips `claimTableLimiter` (10/min/table) when `guestCredential.count({ where: own }) > 0`, where `own` matches `sessionId` plus `bootstrapId` or `tokenHash` without filtering `status` or `revokedAt`. A revoked/expired holder re-sending its *original* bootstrap CSRF could therefore bypass the per-table limit. In `p1-probe-2`, presenting the post-claim CSRF hit `403 CSRF_INVALID` before reaching the limiter. Regardless, `claimIpLimiter` (40/min/IP) is always enforced unconditionally, and the request is refused inside the transaction (`409 TABLE_ALREADY_CLAIMED`).
- **Proposed Correction:** Optional tightening in a later checkpoint: filter `own` with `...HOLDER` (or `status: 'APPROVED', revokedAt: null`).

## CP03-F-03 — `claim-transition-preflight.mjs` Does Not Verify Full Schema/Migration State
- **Severity:** P3 (operational hygiene)
- **Status:** SOURCE-CONFIRMED (`scripts/verification/m3/claim-transition-preflight.mjs:24-27`)
- **Detail:** The script verifies `0` `OPEN`/`CLOSING` rows in `dining_sessions` and `0` other client connections in `pg_stat_activity`, inside a read-only transaction with 5s timeouts and zero secret leakage. It does not check whether expected M3 constraints/migrations (e.g. `one_approved_credential_per_session`) are present.
- **Proposed Correction:** Document that deployment runbooks must pair `claim-transition-preflight.mjs` with `prisma migrate status` (or equivalent schema check) before cutover.

## Deferred / Inherited Open Items (Unchanged)
- `R04I-C-04` (full visit-scoped carts): M3E.
- `R04I-C-02` (DB-backed order numbering): M3D.
- `R04F-A13` (logout polish): M3F.
- `RAM-UPG-F01` (unexplained T3 connection flake): M3G (`M3-G-REG-04`).
- `G05-REQ-11`: M4.
