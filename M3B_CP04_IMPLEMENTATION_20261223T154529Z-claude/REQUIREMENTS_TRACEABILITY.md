# Requirements traceability

Sources under `F:\DineFlow-Review-Packages`: **FZ** `M3A_FREEZE_20261223T110544Z-antigravity`, **M3A** `M3A_20261223T093930Z-claude`.

| Requirement, original words | Source | Implementation | Proof |
|---|---|---|---|
| "Release or expiry of a guest device does **not** invalidate an otherwise eligible submitted order within the 15-minute waiting limit; **never restores guest access**" (F-NEW-03) | FZ `M3A_FROZEN_DECISIONS.md:15` | `order-acceptance.service.ts`, credential check | Checks 05, 06, 07, 13 |
| "atomic state/version/deadline guard verified against the actual locking/transaction contract (not merely a suggested `updateMany` patch), with **zero kitchen, billing, audit, or outbox side effects** on a rejected transition" (F-NEW-07) | FZ `M3A_FROZEN_DECISIONS.md:14` | `pending-order.ts`: row lock, then guarded write | Checks 08 to 11 |
| "Release preserves submitted and pending orders, kitchen tasks, service requests and financial records" (D-02) | M3A `M3A_DECISION_REGISTER.md:9` | Existing release, unchanged in what it writes | Checks 01, 05, D-A |
| "An expired device must be released by staff before another browser may claim" (D-03) | same, `:10` | Floor status; claim rule from CP03 | Check 04 |
| "Waiter, manager or owner may release a device, with a reason and an audit record. Access ends at once" (G06-REQ-07) | M3A `G06_DIRECT_CLAIM_PROPOSED.md:21` | Form, existing route and permission | Checks 01, 02, 14 |
| "An unsent cart is not transferred to the new device" (G06-REQ-09) | same, `:23` | Existing guest behaviour | Check 12 |

## Test definitions kept

| ID | Original expected result (M3A `REQUIREMENTS_REGISTRY.json`) |
|---|---|
| M3-I-ACC-07 | "Access denied; new claim refused until staff release; release then allows it" |
| M3-I-ACC-08 | "Old cookie 401 on every guest route, socket cut, bootstrap revoked, audit has actor and reason" |
| M3-I-ACC-09 | "Orders, tasks, requests, bills and payments are identical before and after release; a pending order can still be confirmed once or rejected" |
| M3-S05 | "Submission first: order stays and can be confirmed. Release first: 401, no order row" |
| M3-T03 | "Release cuts the old browser at once; the new browser claims the same visit and sees the committed orders and bill; the old cart is not transferred" |
| M3-I-SYNC-03 | "An expired order is never overwritten as accepted", plus FZ `M3A_REQUIREMENTS_AND_TEST_DELTA.json` |

## Precedence and discrepancies

- F-NEW-07 is **P2 in M3B** (FZ `M3A_SUPERSESSION_MAP.md:7,8`), not P3 in M3F.
- M3A `M3A_SECURITY_AND_CONCURRENCY.md:54` says "approved when the order was committed". The owner's D-B is slightly wider: approved at any time. It differs only for old-style first orders a waiter verified afterwards.
- `VERIFICATION_STRATEGY.md` and the owner's list agree on checks 01 to 17; 18 and 19 come from the blueprint review.
- No conflict required stopping.
