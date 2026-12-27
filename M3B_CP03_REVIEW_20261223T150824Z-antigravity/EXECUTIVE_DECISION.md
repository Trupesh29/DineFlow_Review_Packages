# M3B CP03 — Executive Decision

**Review Package:** `F:\DineFlow-Review-Packages\M3B_CP03_REVIEW_20261223T150824Z-antigravity`  
**Reviewed Branch / Base:** `Trupesh2` / `a30c4a650020d1c03db7f77d5741faa18b54f2ea` (tree `ca6d9455d7351d810bb951aef7588e970e092c3b`)  
**Candidate Scope:** 16 modified + 7 added uncommitted files (tracked diff SHA-256 `feac13e2140ef8e6e09508156c6b7348c1593dc4cd1b1110aa93ee84b946eeab`)  
**Author Package (read-only):** `F:\DineFlow-Review-Packages\M3B_CP03_20261223T131701Z-claude` (865/865 hashes verified)  
**Authorization:** Review only — no production edits, commits, tags, pushes, or CP04 work performed.

---

## Priority 1 — Three Mandatory Legacy-Route Answers (`POST /guest/orders/initial`)

1. **Can the legacy route ever give a phone ordering access without waiter verification?**  
   **NO WITHIN TESTED SCOPE.**  
   `POST /guest/orders/initial` still calls `sessionsService.issueProvisionalInTx`, which issues a `PROVISIONAL` credential and creates a `PENDING` order only (zero kitchen tasks dispatched). Protected guest operations (`POST /guest/orders`, `GET /guest/bill`, `POST /guest/service-requests`) all returned `403 GUEST_APPROVAL_REQUIRED` against a live `PROVISIONAL` credential in `p1-probe-2`. `GET /guest/orders` returned `200` scoped solely to that credential's own pending order (`orders.service.ts:726`).

2. **Can it create a second unauthorized entrance to a claimed visit, including expiry, release, and concurrent claims?**  
   **NO WITHIN TESTED SCOPE** across all tested holder states:
   - **Active holder (`APPROVED`, `revokedAt: null`):** `issueProvisionalInTx` checks `prior` (`sessions.service.ts:843-857`) under the `dining_sessions ... FOR UPDATE` row lock and throws `409 CLAIM_REQUIRED`. Confirmed live in `p1-probe-2`.
   - **Expired holder (`EXPIRED` or `APPROVED` with `expiresAt <= now`, `revokedAt: null`):** `prior` matches `revokedAt: null, OR: [{ status: 'EXPIRED' }, { status: 'APPROVED', expiresAt: { lte: now } }]` and throws `409 CLAIM_REQUIRED`. Confirmed live in `p1-probe-2`.
   - **Released holder (`REVOKED`, `revokedAt != null`):** If the previous credential was claimed directly (`promotionConsumedAt: null`), `prior` still blocks the legacy path (`409 CLAIM_REQUIRED`) while permitting legitimate new `Start Ordering` claim (`200`).
   - **Concurrent submission / claim:** Both `submitInitialGuestOrder` and `claimGuestSession` serialize on `SELECT id FROM dining_sessions ... FOR UPDATE`. Claim-first blocks legacy with `409 CLAIM_REQUIRED`. **Legacy-first then claim** is *not* an unauthorized second entrance, but **creates a confirmed staff-side workflow conflict** (see below): Phone A's pending order is stranded when Phone B subsequently claims the visit (`409 APPROVED_CREDENTIAL_EXISTS` on waiter accept; only reject/expire + manual POS re-entry recovers it).

3. **Recommend `CLOSE NOW` or `CONTROLLED DEFERRAL TO CP05`?**  
   **CONTROLLED DEFERRAL TO CP05** (with mandatory conditions).  
   No authorization bypass or second-entrance integrity defect was reproduced within tested scope, and the legacy route cannot dispatch orders to the kitchen or elevate a phone to `APPROVED` without waiter verification. Independent reference count found `37` matches for `orders/initial` across `11` files (plus `21` for `submitInitialGuestOrder` across `6` files; Claude's "97 calls in 9 test files" likely includes indirect helper calls).  
   **Mandatory CP05 closure conditions:**
   - CP03 and CP04 remain **non-deployable** as a release candidate while `POST /guest/orders/initial` is mounted.
   - Retain the `409 CLAIM_REQUIRED` guard in `issueProvisionalInTx`.
   - Document the legacy-first/claim-second staff-side stranding conflict (`CP03-F-01`, P2 operational defect while route remains open) as explicitly bounded to the pre-CP05 window.
   - **Mandatory CP05 gate:** Remove `POST /guest/orders/initial` (or gate it closed with `410`/`404`), migrate remaining legacy test suites to `Start Ordering`, and confirm zero unverified-order stranding path remains before M3B release.

---

## Overall Verdict

**`CP03 INDEPENDENT ACCEPTANCE PASS — READY FOR OWNER FREEZE DECISION`**

*(Accepting CP03 as a non-deployable internal checkpoint on `Trupesh2` with `CP03-F-01` [legacy-first/claim-second stranding] and `CP03-F-02` [revoked-holder `own` rate-limiter nuance] tracked, and mandatory `POST /guest/orders/initial` closure in CP05.)*

### Recommended Next Action
1. Owner reviews the three legacy-route answers and approves `CONTROLLED DEFERRAL TO CP05`.
2. Issue a separate controlled local commit authorization for the exact 23 CP03 files on `Trupesh2` (approved owner identity, no AI co-author trailers, no push).
3. Proceed to **M3B CP04** (staff release & `F-NEW-03`/`F-NEW-07` pending-order safety) and enforce legacy-route removal in **CP05**.
