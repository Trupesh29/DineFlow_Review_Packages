# How guests get in, today and after CP05

From source at `d4c46dd`. `api:` = `apps/api/src/modules/`.

## Ways in

| Entrance | Creates | Orders? | Needs staff | After CP05 |
|---|---|---|---|---|
| `POST /guest/sessions/claim` | Approved phone | Yes | No | The only way in |
| **`POST /guest/orders/initial`** `api:orders/orders.controller.ts:104`, `api:orders/orders.service.ts:226-` | Unverified phone **and a waiting order** | That one | To verify | **Closed** |
| `POST /guest/sessions/replacement-request` `api:sessions/sessions.service.ts:962` | Unverified phone | No (`403`) | Approve, then the phone fetches access | Until M3C |
| `POST /staff/sessions/:id/approve-guest`, `replace-guest` | Permission to fetch access | – | Yes | Until M3C |
| `POST /guest/session/promote` | Approved phone from the above | Yes | Already given | Until M3C |
| `POST /guest/session/recover` | New token for the same phone | – | – | Stays |

Since CP03 the old first order is refused with `409 CLAIM_REQUIRED` once a visit was claimed (`api:sessions/sessions.service.ts:846-860`). It is open only for a visit **nobody has claimed yet**.

## Parts of the old first order

| Part | Where | After CP05 |
|---|---|---|
| Route | `orders.controller.ts:103-` | `410`, no body check, no database |
| Service method | `orders.service.ts:226-460` | Removed |
| Check route and method | `orders.controller.ts:133`, `orders.service.ts:655-678` | Kept |
| `issueProvisionalInTx`, `issueProvisionalInternal` | `sessions.service.ts:821-960` | Kept: replacement and historical fixtures use them |
| Verification inside acceptance | `api:orders/order-acceptance.service.ts` | Kept; clearer texts |
| Client methods and types | `packages/api-client`, `packages/contracts/src/orders` | First order removed, check kept |
| Guest page | `apps/guest/src/features/cart/orderSubmission.ts:141-190` | Never sends one; still checks one |
| Staff inbox | `apps/operations/src/features/waiter-orders/WaiterOrderInboxPanel.tsx` | Kept until M3C |

## Lifecycle after CP05

Scan and browse → **Start Ordering** → approved phone → order waits → staff accept, reject, or it expires after 15 minutes → kitchen, serving, bill → checkout → closing ends all access → same code, next visit.

## Locks: unchanged

Idempotency → table → visit → credential, order, task, request → menu items by id → bill. The `410` takes none. POS entry and rejection use the existing transactions.

## Why no waiting order can outlive its visit

Closing counts waiting orders and refuses unless there are none, for all three outcomes (`sessions.service.ts:1597, 1609, 1630`). It then revokes every live credential. So "no open or closing visit" already means "no waiting order and no live phone". The extended check in D5-5 verifies that instead of relying on it.
