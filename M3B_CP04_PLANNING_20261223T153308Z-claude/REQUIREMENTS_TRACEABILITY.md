# CP04 requirements and traceability

Planning only. Nothing here is approved scope.

Path prefixes: **FZ** = `M3A_FREEZE_20261223T110544Z-antigravity` (approved, latest), **M3A** = `M3A_20261223T093930Z-claude`, **IND** = `M3A_INDEPENDENT_20261223T105542Z-antigravity`, **CF** = `M3B_CP03_FREEZE_20261223T152704Z-antigravity`, all under `F:\DineFlow-Review-Packages`. `api:` = `apps/api/src/modules/`, `ops:` = `apps/operations/src/`, `gst:` = `apps/guest/src/`. Code lines are those of commit `397f6091`.

## 1. Requirements, word for word

**CP04 itself** (FZ `M3B_AUTHORIZATION_HANDOFF.md:9`, 2026-12-23):
> **Release & Pending-Order Safety (`F-NEW-03` + `F-NEW-07`):** Minimal release control (`D-02`), expired slot stays blocked until staff release (`D-03`), pending orders remain confirmable/rejectable within 15-min deadline without restoring guest access (`D-04`, `F-NEW-03`), and atomic expiry-vs-acceptance guard (`F-NEW-07`, `M3-I-SYNC-03`) with zero side effects on rejected transitions. Preserve all orders, tasks, requests, and financial records; old access denied.

**F-NEW-03** (FZ `M3A_FROZEN_DECISIONS.md:15`):
> Release or expiry of a guest device does **not** invalidate an otherwise eligible submitted order within the 15-minute waiting limit; **never restores guest access**. Both `F-NEW-03` and `F-NEW-07` ship together with minimal release in M3B.

**F-NEW-07** (FZ `M3A_FROZEN_DECISIONS.md:14`):
> Deterministic expiry-vs-acceptance race preserving the **15-minute pending-order deadline**. Require an **atomic state/version/deadline guard** verified against the actual locking/transaction contract (not merely a suggested `updateMany` patch), with **zero kitchen, billing, audit, or outbox side effects** on a rejected transition.

**Original findings** (M3A `M3A_D16_FINDINGS_FOR_APPROVAL.md:8,12`): "A pending order cannot be accepted after its device is released or expires" and "An order expired by a read can be overwritten as accepted".

**Supporting decisions**

| ID | Text | Source |
|---|---|---|
| D-02 | "Release preserves submitted and pending orders, kitchen tasks, service requests and financial records. F-NEW-03 is fixed in the same milestone" | M3A `M3A_DECISION_REGISTER.md:9` |
| D-03 | "An expired device must be released by staff before another browser may claim" | same, `:10` |
| D-04 | "Staff may confirm or reject a previously submitted order after the device's access expires or is released" with the condition "Expired or revoked guest access is never restored. The order's own 15-minute waiting limit is unchanged" | same, `:17` |
| Eligibility rule | "if the credential was approved when the order was committed, a later release or expiry does not block confirmation or rejection" and "The release dialog lists pending orders, so staff can reject any they do not trust" | M3A `M3A_SECURITY_AND_CONCURRENCY.md:54` |
| G06-REQ-07 | "Waiter, manager or owner may release a device, with a reason and an audit record. Access ends at once" | M3A `G06_DIRECT_CLAIM_PROPOSED.md:21` |
| G06-REQ-08 | "Release never changes submitted or pending orders, kitchen tasks, service requests, bills or payments. Staff can still confirm or reject pending orders" | same, `:22` |
| G06-REQ-09 | "An unsent cart is not transferred to the new device" | same, `:23` |

**Approved tests** (M3A `REQUIREMENTS_REGISTRY.json`; milestone of SYNC-03 from FZ `M3A_REQUIREMENTS_AND_TEST_DELTA.json`)

| Test | Expected result, word for word |
|---|---|
| M3-I-ACC-07 | "Access denied; new claim refused until staff release; release then allows it" |
| M3-I-ACC-08 | "Old cookie 401 on every guest route, socket cut, bootstrap revoked, audit has actor and reason" |
| M3-I-ACC-09 | "Orders, tasks, requests, bills and payments are identical before and after release; a pending order can still be confirmed once or rejected" |
| M3-S05 | "Submission first: order stays and can be confirmed. Release first: 401, no order row" |
| M3-T03 | "Release cuts the old browser at once; the new browser claims the same visit and sees the committed orders and bill; the old cart is not transferred" |
| M3-I-SYNC-03 | "An expired order is never overwritten as accepted", with the acceptance contract quoted above |

## 2. Conflicts between documents, and which one applies

| Conflict | Applies | Why |
|---|---|---|
| F-NEW-07 is P3/M3F in M3A, P2/"M3F or M3D" in IND | **P2, M3B** | FZ `M3A_SUPERSESSION_MAP.md:7,8,10` replaces both |
| M3A `M3A_SECURITY_AND_CONCURRENCY.md:100` and IND propose only a conditional update | **Full guard**, checked against real locking | FZ `M3A_FROZEN_DECISIONS.md:14` says so |
| M3A `M3B_HANDOFF.md:30`: first-order route refuses new orders in M3B | **Still mounted until CP05** | Owner deferral, CF `OWNER_DECISION.md:5,16` |
| A pending-order list with release (M3A `M3A_ARCHITECTURE_DELTA.md:41`) against "Full release dialog" in M3C (`M3B_HANDOFF.md:38`) | **Minimal** control with reason and list now; the rest in M3C | Both can be met |
| The CP03 author audit names "M3-ACC-08, M3-ACC-09" as CP04 work | **Tests** M3-I-ACC-08 and M3-I-ACC-09 | My error in that sealed package. The *requirements* with those numbers cover provisional promotion and cross-visit access |

## 3. Traceability

| Requirement | Now | Gap | Proposed | Evidence | Owner decision |
|---|---|---|---|---|---|
| M3-ACC-06, D-02, G06-REQ-07: staff release | API works: `api:sessions/sessions.service.ts:1412-1475`, permission `orders:confirm` | **No screen calls it** | Minimal control on the floor screen | ACC-08, T03, new component tests | D-A, D-D |
| M3-ACC-05, D-03: expired phone waits for release | Claim is blocked (CP03) | Floor shows an expired phone as **"Not yet verified"** (`sessions.service.ts:346,376`; `ops:features/waiter-floor/WaiterFloorPanel.tsx:427`), so staff cannot see what needs releasing | Report it as expired | ACC-07 staff half | none |
| M3-ACC-07, D-04, F-NEW-03 | Acceptance refuses a revoked or expired credential: `api:orders/order-acceptance.service.ts:137-146`. Rejection already works | Pending order stranded | Accept if the phone had been approved | ACC-09, S05 | D-B |
| F-NEW-07, part of M3-SYNC-05 | Status checked at `:115`, written by id only at `:209-217`; expiry runs without the visit lock (`api:orders/orders.service.ts:154-188,716-720,904-915`) | Expired can become accepted, with food and charges | Row lock, fresh clock, guarded write | SYNC-03 | D-C, D-E |
| Same contract, other direction | The expiry sweep sends `order.expired` for every order it **found**, not only those it changed (`orders.service.ts:171-187`) | An order accepted at that moment is announced as expired; two sweeps can announce twice | Announce only rows really changed | SYNC-03, extended | none: "zero outbox side effects" |
| G06-REQ-08: records untouched | Release writes only credential, bootstrap, audit, event | None | Prove it | ACC-09 | none |
| "Old access denied" | Works: cookie, bootstrap, socket | Untested on every route | Prove it | ACC-08 | none |
| CP03-F-01 | Unverified legacy order stranded | Known | **Not changed**: CP05 | Existing refusal kept as a regression | none now |

## 4. How to read this document

- **Requirement:** sections 1 and the first column of section 3.
- **Interpretation:** section 2, and "expired found but not changed" as part of the zero-side-effect rule.
- **Proposal:** the "Proposed" column.
- **Open:** the letters D-A to D-H, explained in `EXECUTIVE_BLUEPRINT.md`.

Both findings are confirmed **by reading only**. Neither has been reproduced at run time; that is the first implementation step.
