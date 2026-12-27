# How it works today (commit 397f6091)

Read from source. No code was run.

## Release

| Layer | Where | Behaviour |
|---|---|---|
| Route | `apps/api/src/modules/sessions/sessions.controller.ts:142-152` | `POST /staff/sessions/:id/revoke-guest`, permission `orders:confirm`: Waiter, Manager, Owner |
| Body | `packages/contracts/src/sessions/index.ts:29-36` | `credentialId`, `reason` (2 to 200 characters), `expectedVersion`; strict |
| Service | `sessions.service.ts:1412-1475` | Visit lock → version check → REVOKED with who, when and why → linked bootstrap revoked → audit `staff.guest.revoked` → event `guest.revoked`. After commit: socket cut |
| Client | `packages/api-client/src/client/api-client.ts:425` | `revokeGuestCredential`. **No screen uses it** |
| Screen data | `getSessionDetail`, `sessions.service.ts:580-628` | Already returns id, status, version, approval and expiry of every credential |

Facts that matter for the design:

- **Repeating a release** with the old version gives `409 STALE_VERSION`; nothing is written twice. There is no idempotency key.
- **The visit's status is not checked**, so release also works during checkout. Claiming does not, so after such a release no phone can show the bill for that visit.
- **The staff member's typed reason is sent to the guest's browser** in the `guest.revoked` socket message (`sessions.service.ts:1471` → `apps/api/src/realtime/realtime-revocation.service.ts:311-318,513`). The guest page does not show it, but the browser receives it.
- `guest.revoked` reaches **no staff screen** (`realtime.gateway.ts` has no rule for it). Frozen for M3C.
- After release the old phone may press Start Ordering again, like any other. This follows from G06-REQ-06 ("including the same one").

## Pending orders

| Action | Where | Lock | Checks | Final write |
|---|---|---|---|---|
| Submit | `orders.service.ts:465-` | Visit | Approved credential, open visit, at most 5 pending | New row, deadline 15 minutes |
| Accept | `order-acceptance.service.ts:57-243` | Visit, then menu items | Open visit, PENDING, deadline, version, **live credential**, price | **By id only** |
| Reject | `orders.service.ts:1012-1120` | Visit | PENDING, version. **No deadline check** | By id only |
| Withdraw (guest) | `orders.service.ts:737-862` | Visit | Live credential, PENDING, deadline, version | By id only |
| Expire | `orders.service.ts:154-188` | **None** | PENDING and past the deadline | Conditional, but announces everything it found |

Expiry has no timer. It runs when a guest or a staff member reads orders.

## The two races in F-NEW-07

1. **Expired, then accepted.** Acceptance reads PENDING, then waits for a menu row. Meanwhile a read expires the order and commits. Acceptance writes by id: the order is accepted, with kitchen tasks and bill lines.
2. **Accepted, then announced as expired.** The sweep lists the order, acceptance commits, the sweep's update changes nothing, and it still records `order.expired`.

A third weakness: acceptance reads the clock **before** waiting for the visit lock (`orders.service.ts:977`). After a long wait it can accept an order whose deadline has passed.

## Lock order

Idempotency lock → table → visit → credential, order, task, request → menu items in id order → bill. Release takes only the visit. The sweep takes order rows and then nothing anyone else holds while waiting for it.

## Invariants CP04 must keep

- One approved credential per visit (database index).
- Kitchen tasks and bill lines exist only for accepted orders.
- Release changes no order, task, request, bill or payment.
- A revoked credential never works again.
- One API process: the socket cut lives in its memory.

## Screens

| Screen | Now |
|---|---|
| Floor (`ops:features/waiter-floor/WaiterFloorPanel.tsx`) | "Guest access" shows APPROVED, PROVISIONAL or "Not yet verified". An expired phone looks like no phone. Managers and owners can open this screen too |
| Order inbox (`ops:features/waiter-orders/WaiterOrderInboxPanel.tsx`) | "Accept order" is already offered for a released phone's order; the server refuses it |
| Guest page (`gst:lib/realtime.ts`, `gst:lib/guestPrivacy.ts`) | On release it clears private data and the cart, then reads the table again |
| New phone | After claiming it sees every order of the visit and **can withdraw a pending one**, including the old phone's |

## Existing tests that touch this

`guest-claim.int.test.ts` (release then claim), `m2c.int.test.ts:927` (expired order refused, no race), `guest-claim.spec.ts` `@expired`, `GuestCartPrivacy.test.tsx:172`. **None covers** accepting after release, the race, the event, every private route after release, or any staff release screen.
