# How the staff POS works today

Read at commit 04330d6. Everything here is SOURCE_OBSERVED; nothing was run. `Panel` = `apps/operations/src/features/waiter-pos/WaiterPosPanel.tsx`.

## Path of one order

| Step | Where |
|---|---|
| Open POS from a table, or from the menu | `WaiterFloorPanel.tsx:600`; `WaiterWorkspace.tsx:78`, `:144` |
| Choose the target | Chosen visit, else **the first open table** (`Panel:96`) |
| Cart | React state in the panel (`Panel:66`). Gone when staff open another tab of the workspace, reload, or change table (`Panel:399`) |
| First dish fixes the visit | `Panel:221-224` |
| Quote | Key: visit and lines (`Panel:120-122`) |
| Confirm | Compares visit, screen and dishes again (`Panel:147-152`), records the attempt in localStorage (`:163`), sends (`:165`) |
| Server | `ORDERS_CONFIRM`; idempotency key; visit row locked; must be OPEN and of this restaurant; dishes locked; order, tasks, bill, audit, event in one transaction |
| Answer | Record removed, cart reduced, message, floor and orders read again (`Panel:166-180`) |
| Lost answer | Record stays per visit; "Check earlier order" asks the server (`Panel:189-218`) |

Drafts exist only in the browser. The server knows nothing of them, and a draft cannot exist before a visit.

## What protects a wrong visit today

- The key's scope is the staff member and the visit, and the request hash includes the visit. A key cannot cross visits.
- The server refuses a visit that is closed, in checkout (409 SESSION_NOT_OPEN) or of another restaurant (404).
- **It cannot know that staff meant another open table.** Only the screen can prevent that.
- There is no route that moves a visit to another table.

## R04I-C-04: what is left

The original fault (table A's answer reduces table B's cart) was closed in M3B: `Panel:175` checks the visit. One path remains, derived from source:

1. Send 2 Dosa for A. Switch to B: A's cart is emptied.
2. Return to A before the answer and add 1 Dosa.
3. A's answer subtracts 2 Dosa from the new cart. The new Dosa is gone.

The effect is a missing dish that staff can see, never a second charge. Carts per visit remove the cause.

## Further gaps found while planning

| ID | Level | Gap | Source |
|---|---|---|---|
| PF-01 | P2 | After a price change the quote accepts the new price, but sending uses the old price version and is refused. Trying again never helps; staff must remove and add the dish again. The guest page has a way to accept new prices | `Panel:132`; `menu-quotation.service.ts`, `quotePublic`; `orders.service.ts:635` |
| PF-02 | P3 | If the floor cannot be loaded, POS says no visit is open | `Panel:89`, `:313-321` |
| PF-03 | P3 | Without a live connection the POS floor is not read again; the other waiter lists are, every 15 s | `Panel:77-81`; `WaiterWorkspace.tsx:20-37` |
| PF-04 | P3 | The options dialog has no name, takes no focus and does not close with Escape | `Panel:615-631` |
| PF-05 | P3 | A dish that sells out while in the cart is not marked; the quote is not asked again | `Panel:120-135`; `lib/realtime.ts` |
| PF-06 | P3 | The − and + buttons have no name for screen readers | `Panel:526-551` |

None can charge a wrong table. PF-01, 02, 03 and 05 matter more once carts live longer. They are proposals, not registry requirements (OD-E6).
