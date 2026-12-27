# F-NEW-01: minimal POS safety correction (plan)

**Severity: provisional P1, by owner direction on 2026-12-23.** It stays provisional until the reproduction confirms it. It was found by reading and has not been reproduced. **Nothing is implemented.**

## The fault

The POS panel targets "the selected visit, otherwise the first open table" (`ops:features/waiter-pos/WaiterPosPanel.tsx:84-86`). The cart is not tied to a visit (`ops:features/waiter-pos/WaiterPosPanel.tsx:59`). So the target can change while the cart stays, and Confirm then sends the order to the wrong table, straight to its kitchen and bill.

| Path | How it happens |
|---|---|
| P1 | The selected visit leaves OPEN, for example when the cashier begins checkout. The next floor refresh picks another table |
| P2 | Nobody picked a table, so the first one is used. A table that sorts earlier then opens |
| P3 | The last open visit closes. The panel shows "no active visits" but keeps the cart (`ops:features/waiter-pos/WaiterPosPanel.tsx:278-287`). The next table to open inherits it |

The server cannot catch this. It receives a valid order for a valid open visit.

## Deterministic reproduction

A component test, in the style of `ops:features/waiter-pos/WaiterPosPanel.lostAnswer.test.tsx`. The floor data is changed by the test, so nothing depends on timing.

| Test step | Today, expected | After the correction |
|---|---|---|
| Fill a cart for T5; change the floor so T5 is CLOSING; press Confirm | A request is sent to another visit | No request; the reason is shown; the cart is intact |
| Fill a cart without choosing a table; open an earlier table | Same | The cart stays with the table shown when the first dish was added |
| Fill a cart; close every visit; open a new one | Same | The new visit starts with an empty cart |

A browser test then repeats the first path with a real cashier and real server, and counts orders, tasks and bill lines on both visits. **Run the reproduction first. If it does not show the fault, stop and report.**

## Correction (one file, no new state library, no layout change)

1. **Pin.** Adding the first dish fixes the cart to the visit on screen.
2. **No fallback with a filled cart.** If the pinned visit is not OPEN, there is no target. Confirm and quoting are off.
3. **Explain.** Use the existing warning banner: "Table T5 is no longer open for ordering. Nothing was sent." The dishes stay visible, with one action to discard them.
4. **Check again when sending.** The send function compares the pinned visit with the target and refuses on any mismatch, before any network call.
5. **Never move dishes.** Choosing another table empties the cart, as it does today.

When unsure, it does not send. That is the fail-closed rule.

## Not in this correction

Separate carts per visit, notes in POS, the off-screen warning (R04I-C-01) and late answers after a switch (R04I-C-04) stay in M3E. R04I-C-04 can drop a dish from the next cart, which staff can see; it cannot charge a wrong table.

## Acceptance before M3B can pass

- M3-U-POS-07 and M3-E-POS-06 pass, and both failed against the uncorrected code first.
- All 7 existing lost-answer tests still pass unchanged.
- Exact counts: zero orders, tasks or bill lines on the wrong visit.

## Until then

The risk exists in today's application. Staff should check the table name directly above the order before pressing Confirm, and finish or clear a POS order before the cashier starts checkout on that table.
