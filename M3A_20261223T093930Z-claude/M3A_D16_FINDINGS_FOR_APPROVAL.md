# D-16: findings F-NEW-02 to F-NEW-11

**PENDING INDEPENDENT REVIEW. Nothing here is approved.** "By reading" means found in the code and not reproduced. F-NEW-01 is not listed; it already has your direction.

| ID | Severity | Finding | Evidence | Milestone | Why this severity and milestone |
|---|---|---|---|---|---|
| F-NEW-02 | P2 | A guest can ask to replace the device, but no staff screen can complete it | By reading: `gst:features/guest-access/pages/GuestTablePage.tsx:465-485`, `ops:features/waiter-orders/WaiterOrderInboxPanel.tsx:102-120` | M3B | A dead end for the guest, but waiter POS still works. Fixed by the release control |
| F-NEW-03 | P2 | A pending order cannot be accepted after its device is released or expires | By reading: `api:orders/order-acceptance.service.ts:137-146` | M3B | The order must be entered again. No charge is lost. Must ship with release |
| F-NEW-04 | P2 | Two visits ordering the same dishes in opposite order can deadlock | By reading: `api:menu/menu-quotation.service.ts:101-111`, `mig:20261213190000_m2c_ordering_engine/migration.sql:197` | M3D | One order fails and can be sent again; nothing partial is saved. Belongs with the concurrent-order work |
| F-NEW-05 | P2 | Rotating a QR during a visit stops that guest from ordering | By reading: `api:restaurant/restaurant.service.ts:488-544`, `api:orders/orders.service.ts:503` | M3B | Needs an owner action to happen, but fails without explanation. Settled by D-05 |
| F-NEW-06 | P3 | Menu and availability changes send no live event | Confirmed in source: `api:menu/menu.service.ts:614-622` | M3F | Screens go stale, but the server still refuses stale orders |
| F-NEW-07 | P3 | An order expired by a read can be overwritten as accepted | By reading: `api:orders/orders.service.ts:717-720`, `api:orders/order-acceptance.service.ts:209-217` | M3F | Very narrow window; staff did choose to accept the order |
| F-NEW-08 | P3 | Receipt numbers are random, with no retry on a collision | Confirmed in source: `api:billing/billing.service.ts:59-63` | M3F | About 0.03% a day at 100 receipts. The settlement rolls back safely and can be repeated |
| F-NEW-09 | P3 | Kitchen may mark dishes sold out through the API, but has no screen | Confirmed in source: `repo:apps/api/src/modules/auth/auth.constants.ts:31-84`, `ops:workspaces/kitchen/KitchenWorkspace.tsx` | M3D, if D-09 is approved | The Owner can do it today. A missing convenience, not a fault |
| F-NEW-10 | P3 | Releasing a device refreshes no other staff screen | Confirmed in source: `repo:apps/api/src/realtime/realtime.gateway.ts:491-508` | M3C | Other screens catch up on the next refresh. Access is still cut at once |
| F-NEW-11 | P3 | Two theme tokens are used but not defined | Confirmed in source: `ops:workspaces/kitchen/KitchenWorkspace.tsx:206`, `ops:features/cashier-billing/CashierBillingFeature.tsx:588` | M3F | Small visual fault only |

**One point to weigh:** F-NEW-07 touches order acceptance, which feeds the bill. I rate it P3 because the food is really made and charged once. If you prefer stricter treatment of anything near billing, rate it P2; the milestone stays the same.

Reproduction designs: [M3A_R04_FINDINGS.md](M3A_R04_FINDINGS.md). F-NEW-06, 09, 10 and 11 are plain gaps and need no reproduction.
