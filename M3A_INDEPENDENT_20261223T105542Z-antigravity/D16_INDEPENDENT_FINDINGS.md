# D-16 Independent Findings Review (F-NEW-01..11 + R04 Follow-ups)

> Source-level review only. **No runtime reproduction was executed.**

| ID | Claimed Sev | Independent Sev | Confirmed in Source | Milestone | Recommendation | Rationale & Exact Source Evidence |
|---|---|---|---|---|---|---|
| **F-NEW-01** *(outside D-16)* | Provisional P1 | **P1 (Provisional)** | **YES** (`WaiterPosPanel.tsx:59,84-86,278-287`) | **M3B (first)** | **APPROVE** | All 3 retarget paths confirmed; `unanswered` is keyed to `activeSessionId`, which changes on silent retarget. Require failing test (`M3-U-POS-07`, `M3-E-POS-06`) before minimal fix. |
| **F-NEW-02** | P2 | **P2** | **YES** (`GuestTablePage.tsx:465-485`, `WaiterOrderInboxPanel.tsx:102-120`) | M3B | **APPROVE** | Dead end for guest replacement request; Waiter POS still works. Resolved by M3B minimal release control. |
| **F-NEW-03** | P2 | **P2** | **YES** (`order-acceptance.service.ts:137-146`) | M3B | **APPROVE** | `GUEST_CREDENTIAL_INVALID` blocks accepting pending QR orders after release/expiry. Must ship with release under D-04 (never restore guest access; keep 15-min order limit). |
| **F-NEW-04** | P2 | **P2** | **YES** (`menu-quotation.service.ts:101-111`, `orders.service.ts:346,542`, `mig:20261213190000_m2c_ordering_engine/migration.sql:197`) | M3D | **APPROVE** | Guest order paths use `lockMenuItems: false` and take FK `FOR KEY SHARE` on `menu_items` in unsorted order, colliding with `FOR UPDATE` on accept/POS. Switching to `FOR NO KEY UPDATE` resolves it cleanly. |
| **F-NEW-05** | P2 | **P2** | **YES** (`restaurant.service.ts:488-544`, `orders.service.ts:503`) | M3B | **APPROVE** | `rotateTableQr` has no active-visit guard; D-05 mandates transactional backend refusal during `OPEN`/`CLOSING`. |
| **F-NEW-06** | P3 | **P3** | **YES** (`menu.service.ts:614-622`) | M3F | **APPROVE** | No realtime event on availability toggle; server still refuses stale orders. |
| **F-NEW-07** | P3 | **P2 (CHANGE)** | **YES** (`orders.service.ts:717-720`, `order-acceptance.service.ts:209-217`) | M3F *(or M3D)* | **UPGRADE TO P2** | `tx.order.update({ where: { id: order.id } })` lacks conditional `decisionStatus: 'PENDING', version: params.expectedVersion`, allowing silent overwrite of `EXPIRED` → `ACCEPTED` on a billing/kitchen-feeding transition. 3-line `updateMany` guard closes it. |
| **F-NEW-08** | P3 | **P3** | **YES** (`billing.service.ts:59-63`) | M3F | **APPROVE** | Random 24-bit hex suffix with no collision retry; transaction rolls back cleanly. |
| **F-NEW-09** | P3 | **P3** | **YES** (`auth.constants.ts:31-84`, `KitchenWorkspace.tsx`) | M3D (if D-09) | **APPROVE** | Missing UI convenience; Owner can toggle today. |
| **F-NEW-10** | P3 | **P3** | **YES** (`realtime.gateway.ts:491-508`) | M3C | **APPROVE** | `guest.revoked` resolves to no rooms; staff screens miss live update until refresh (access is still cut immediately). |
| **F-NEW-11** | P3 | **P3** | **YES** (`KitchenWorkspace.tsx:206`, `CashierBillingFeature.tsx:588`) | M3F | **APPROVE** | Undefined `--df-brand-secondary` and `--df-surface-card` tokens; minor visual fallback only. |

## R04 Follow-ups (Retained & Correctly Scoped)
- **R04I-C-01** (POS warning above fold): P3, **M3E** — confirmed scoped cleanly.
- **R04I-C-02** (Order numbering sequence): P2, **M3D** — confirmed additive sequence plan.
- **R04I-C-04** (Late POS response after table switch): P3, **M3E** — cannot charge wrong table; stays in M3E.
- **R04F-A13** (`auth/me` + `billing/bills` 401 after sign-out): P3, **M3F** — no data leak; cancel/clear queries on logout.
