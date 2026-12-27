# M3A architecture delta (A15)

Proposed changes, file by file. Nothing is implemented. Paths marked **new** do not exist yet. Prefixes: `api:` = apps/api/src/modules/, `gst:` = apps/guest/src/, `ops:` = apps/operations/src/, `repo:` = repository root.

## What does not change

- One visit, one order engine, one bill calculation, one outbox and one Socket.IO process
- Settlement, receipts, exceptions and closure rules
- R04 submission records, reconcile routes and "no automatic resend"
- No new state library, no modifier engine changes, no visual redesign

## Milestone dependency

```mermaid
flowchart LR
  B[M3B QR, claim, release, POS safety] --> C[M3C full device lifecycle] --> D[M3D guest, notes, numbering]
  D --> E[M3E POS carts and notes]
  D --> F[M3F sync, logout, theme]
  E --> F --> G[M3G full verification] --> H[M3H independent acceptance]
```

M3E needs M3D because POS notes reuse the shared normalization. Every step needs its own owner authorization.

## M3B: permanent QR and direct claim

| File | Change |
|---|---|
| `repo:apps/api/src/config/env.ts` | Add `GUEST_PUBLIC_BASE_URL`: absolute, no query or credentials, HTTPS unless loopback |
| `api:restaurant/restaurant.service.ts` | Return an absolute `qrUrl`. Rotation: lock the table row, refuse during an active visit, require a reason |
| `api:restaurant/restaurant.controller.ts` | Rotation body gains `reason` |
| `api:sessions/sessions.service.ts` | Add `claimGuestSession`, a holder lookup and a claim limiter |
| `api:sessions/sessions.controller.ts` | Add the claim route; reuse `setGuestCookies` |
| `api:orders/orders.service.ts` | First-order route: replay stored keys, otherwise `409 CLAIM_REQUIRED`. Its reconcile route is unchanged |
| `repo:packages/contracts/src/sessions/index.ts`, `repo:packages/contracts/src/restaurant/index.ts` | Claim schema and DTO; `qrUrl`; rotation reason |
| `repo:packages/api-client/src/client/api-client.ts` | `claimGuestSession`; rotation reason |
| `gst:features/guest-access/pages/GuestTablePage.tsx` | Start Ordering; "another device is ordering" message; slow polling while waiting |
| **new** `apps/guest/src/lib/claimSession.ts` | Order of steps: check session, settle old attempt, bootstrap, claim; under a Web Lock |
| `gst:features/cart/orderSubmission.ts` | New orders always use the additional-order route; first-order records can still be settled |
| `ops:features/owner-config/TablesAndAreasPanel.tsx` | Preview, copy, PNG, SVG, print one or all, rotation warning and reason |
| **new** `apps/operations/src/features/owner-config/TableQrCode.tsx` | QR drawing and print layout |
| `ops:features/waiter-floor/WaiterFloorPanel.tsx` | Minimal **Release device** control with a reason and a list of pending orders |
| `api:orders/order-acceptance.service.ts` | F-NEW-03: a pending order from a once-approved device stays confirmable after release |
| `ops:features/waiter-pos/WaiterPosPanel.tsx` | F-NEW-01: minimal fail-closed correction only. See the [plan](M3B_POS_SAFETY_PLAN.md) |
| **new** `scripts/verification/m3/claim-transition-preflight.mjs` | Read-only check for zero open visits; any error means stop |
| **new** `docs/decisions/G06_DIRECT_CLAIM.md` | Copied from the [G06 proposal](G06_DIRECT_CLAIM_PROPOSED.md). G03 is not edited |

**Release changes access only.** It touches the credential, its bootstrap, the audit log and the outbox. It must not write to orders, kitchen tasks, service requests, bills or payments.

**Rotation is decided in the backend transaction:** lock the table row, look for an OPEN or CLOSING visit, refuse if there is one. Opening a visit locks the same row, so the two cannot overlap.

## M3C: complete device lifecycle

| File | Change |
|---|---|
| `api:sessions/sessions.service.ts` | Retire the replacement request once release is live: `409`, with release-and-claim instead |
| `repo:apps/api/src/realtime/realtime.gateway.ts` | Route `guest.revoked` to waiter, manager and owner |
| `ops:features/waiter-floor/WaiterFloorPanel.tsx` | Fuller dialog: device state, history and expiry |
| `ops:features/waiter-orders/WaiterOrderInboxPanel.tsx` | Remove browser verification; show "device released" on affected orders |
| `gst:lib/guestPrivacy.ts` | After release, clear private data and offer browsing |

## M3D: guest workflow, notes, numbering

| File | Change |
|---|---|
| **new** `apps/api/prisma/migrations/<timestamp>_m3d_order_display_number/migration.sql` | One sequence. See [M3A_DATABASE_MIGRATION_PLAN.md](M3A_DATABASE_MIGRATION_PLAN.md) |
| `api:orders/order-acceptance.service.ts`, `api:orders/orders.service.ts` | Allocate numbers from the sequence at the three create sites |
| `api:menu/menu-quotation.service.ts` | Normalize the note snapshot; `FOR NO KEY UPDATE` |
| `repo:packages/contracts/src/orders/index.ts` | Export the note normalizer for both apps. The request schema stays as it is |
| `gst:features/cart/cartStore.ts`, `gst:features/menu/DishDetailSheet.tsx` | Normalize before building the line key; character count; "not an allergy guarantee" wording |
| `gst:features/orders/GuestOrdersView.tsx` | Show the guest's own notes |
| `ops:workspaces/kitchen/KitchenWorkspace.tsx` | Sold-out control for the station, if D-09 is approved |

## M3E: POS carts and warnings

| File | Change |
|---|---|
| **new** `apps/operations/src/features/waiter-pos/posCarts.ts` | Carts keyed by staff id and visit id, in the style of `ops:features/waiter-pos/posSubmission.ts`. Session storage, cleared at sign-out |
| `ops:features/waiter-pos/WaiterPosPanel.tsx` | Replace the M3B pin with one cart per visit; callbacks use the sending visit; visible warning; reason beside Confirm; note field |
| `ops:features/waiter-pos/posSubmission.ts` | Web Lock per visit, matching the guest app, so two tabs cannot create two orders (SYNC-04) |
| `ops:workspaces/waiter/WaiterWorkspace.tsx` | Pass the chosen visit; do not discard carts on tab change |

**POS cart rules**
1. No visit chosen: no cart and no Confirm.
2. Choosing another visit shows that visit's cart. Nothing is emptied.
3. The table name and area appear beside Confirm and in the result message.
4. A visit that leaves OPEN keeps its cart, read-only, with the reason. The user may discard it.
5. A closed visit's cart is deleted. A new visit at the same table starts empty.
6. A response changes only the cart of the visit it was sent for, even if another is on screen.

## M3F: integrated synchronization, sign-out, theme

| File | Change |
|---|---|
| `api:menu/menu.service.ts` | Enqueue `menu.updated` in each mutation's transaction |
| `repo:apps/api/src/realtime/realtime.gateway.ts` | Route `menu.updated` |
| `gst:lib/realtime.ts`, `ops:lib/realtime.ts` | Refetch menus and quotes on `menu.updated` |
| `ops:lib/realtime.ts`, `ops:features/auth/context/AuthContext.tsx` | "Ending session" state: protected queries off before the logout request |
| `api:orders/order-acceptance.service.ts` | Conditional acceptance update (F-NEW-07) |
| `api:billing/billing.service.ts` | Retry receipt-number allocation on collision (F-NEW-08) |
| `repo:packages/design-tokens/tokens.css`, `ops:layouts/WorkspaceShellFrame.tsx` | Role accents, colour only (Q-01, approved). See [M3A_THEME_INVENTORY.md](M3A_THEME_INVENTORY.md) |

## M3G and M3H

Test and evidence work only: `scripts/verification`, `tests/e2e`, and a milestone record under `docs/milestones/M3`.

## Dependency decision

| Need | Recommendation | Reason |
|---|---|---|
| QR image, PNG and SVG | One local library in `apps/operations` only. `qrcode.react` 4.2.0, approved subject to M3-G-DEP-01 | Runs offline, no dependencies, no paid service |
| Printing | Browser print with a print stylesheet | No dependency |
| POS state | Small module store | The rules forbid extra state libraries |

Version, licence and dependencies were looked up later and are compared under D-06 in the [decision brief](M3B_DECISION_BRIEF.md).
