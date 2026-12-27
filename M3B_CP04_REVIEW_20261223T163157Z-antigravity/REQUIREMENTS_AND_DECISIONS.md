# M3B CP04 — Seven MUST Items & Eight Frozen Decisions

## 1. Seven Mandatory Requirements (`MUST-01` through `MUST-07`)

| ID | Acceptance Obligation | Source Refs | Evidence | Expected vs Observed | Status |
|---|---|---|---|---|---|
| `MUST-01` | Minimal release control for Waiter, Manager, Owner; reason required, exact device identified, pending orders listed | `ReleasePhoneForm.tsx`, `WaiterFloorPanel.tsx` | `ops-unit` `56/56`, `release-e2e` `6/6`, `green-standalone` `53/53` | Inline form opens for authorized roles, requires ≥2-char reason, lists waiting orders, sends exact `credentialId`+`expectedVersion` | **PASS** |
| `MUST-02` | Expired unreleased phone shown accurately on floor, not as unverified | `sessions.service.ts:346-380`, `WaiterFloorPanel.tsx:12-16` | `red-baseline` (2 fail) → `green-standalone` (pass), `release-e2e` `@expired` | Returns `EXPIRED`, displays `'Phone expired, waiting for release'` | **PASS** |
| `MUST-03` | Otherwise eligible pending orders remain staff-resolvable within 15-min window after release or expiry; revoked access never restored | `order-acceptance.service.ts:120-127` | `red-baseline` (4 fail) → `green-standalone` (pass), `release-e2e` `@decide` | Orders from previously approved phones accepted/rejected once; credential row untouched | **PASS** |
| `MUST-04` | Atomic order state/version/deadline decision; rejected transition has no kitchen, billing, audit, or outbox effects | `pending-order.ts`, `order-acceptance.service.ts:194-195` | `red-baseline` (11 fail) → `green-standalone` `53/53`, **460/460** race repeats | Guarded `updateMany` after all locks; zero side effects on refusal | **PASS** |
| `MUST-05` | Expiry notifications correspond only to actual successful expiry transitions; no duplicate or false expiry events | `orders.service.ts:162-181` | `red-baseline` (2 fail) → `green-standalone` (pass), **460/460** race repeats | Single `updateManyAndReturn` emits `order.expired` only for rows actually transitioned | **PASS** |
| `MUST-06` | All required integration, component, and browser verification (`M3-I-ACC-07` staff half, `08`, `09`, `M3-S05`, `M3-T03`, `M3-I-SYNC-03`) | `release-pending-orders.int.test.ts`, `ReleasePhoneForm.test.tsx`, `release-phone.spec.ts` | `53/53` standalone, `56/56` ops unit, `6/6` release E2E, `9/9` claim E2E, `8/8` `T1–T8` | All pass (`CP04-R-01` logged for shared-DB `16800n` assertion order dependence) | **PASS** *(with `CP04-R-01` P3)* |
| `MUST-07` | Genuine red-first evidence for both `F-NEW-03` and `F-NEW-07` on unmodified CP03, followed by green with equivalent assertions | `ws-base` (`397f6091` + test file only) | `evidence/workflows/red-baseline.log` | **`22 failed \| 31 passed (53)`**, `0` timeouts → **`53/53`** on candidate | **PASS** |

## 2. Eight Frozen Decisions (`D-A` through `D-H`)
- **`D-A` (Release during `CLOSING`):** Permitted with explicit checkout warning; settlement unchanged; no phone can newly sign in during `CLOSING`. Verified in `green-standalone` & `release-e2e` `@checkout`. **PASS.**
- **`D-B` (Historical approval provenance):** `approvedAt IS NOT NULL` + same `sessionId` check only; never restores access; excludes unverified `PROVISIONAL` (`approvedAt === null`). **PASS.**
- **`D-C` (Deadline at guarded decision):** Clock read strictly after `dining_sessions → orders → menu_items → bills` locks; `expiresAt <= now` counts as expired. Verified 1 ms before & at exact deadline across all 4 locks (`20×` each). Note: decision time is inside the transaction, not post-commit arrival time. **PASS.**
- **`D-D` (List pending orders, no silent cancel):** Lists waiting orders by display number with link to Orders; staff decide individually. **PASS.**
- **`D-E` (Consistent guard on reject/withdraw):** Both use `lockPendingOrder` + `decidePendingOrder`. Late reject intentionally returns `409 ORDER_EXPIRED`. **PASS.**
- **`D-F` (Private release reason):** Guest socket emits literal `'released'`; internal audit log & outbox retain reason (M3C must never forward outbox reason to guests). **PASS.**
- **`D-G` (`CP03-F-02` limiter):** `own` requires `status: 'APPROVED', revokedAt: null, expiresAt: { gt: new Date() }`. Live holder recovers; released/expired counted; IP limit always applies. **PASS.**
- **`D-H` (Visit-level withdrawal):** Preserved for currently authorized replacement device on eligible pending orders of same visit; revoked old phone `401`, accepted order `409`, other visit `404`. **PASS.**

*Note on fresh claim after release:* Under existing frozen `G06-REQ-06` ("including the same one"), permanent revocation invalidates the old **credential** forever (`401`), while any phone (including the same physical device) may initiate a **new** `Start Ordering` claim after staff release. This is not a new CP04 policy expansion.
