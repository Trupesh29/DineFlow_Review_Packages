# Owner scope record

Source: the owner's CP04 controlled implementation authorization, 2026-12-23. Wording shortened; decisions unchanged.

## Seven MUST items

| # | Item | Done in |
|---|---|---|
| 1 | Release control, required reason, waiting orders, for Waiter, Manager, Owner | `ReleasePhoneForm.tsx`, `WaiterFloorPanel.tsx`; existing API |
| 2 | Floor tells expired from never verified; slot blocked until release | `sessions.service.ts` (floor), `WaiterFloorPanel.tsx` |
| 3 | Waiting orders survive release and expiry within 15 minutes; access never returns | `order-acceptance.service.ts` |
| 4 | Atomic guard on state, version, deadline; refusal writes nothing | `pending-order.ts` |
| 5 | Only real expiries are announced, once | `orders.service.ts`, `expirePendingOrdersInTx` |
| 6 | Named tests | `release-pending-orders.int.test.ts`, `ReleasePhoneForm.test.tsx`, `release-phone.spec.ts` |
| 7 | Red first | `RED_FIRST_EVIDENCE.md` |

## Eight decisions

| ID | Decision | How it is met |
|---|---|---|
| D-A | Release in checkout with a warning | Warning before and after; money and visit unchanged; bill then settled |
| D-B | Past approval is provenance only, same visit | `approvedAt` and same visit; credential never written; unverified orders still refused |
| D-C | Deadline at the guarded transition; equality is expired | Clock read after visit, order, menu and bill locks; tested at the deadline and 1 ms before, for each lock |
| D-D | List orders, no bulk action | List and "Open Orders"; release writes no order |
| D-E | Reject and withdraw protected alike | Same two functions |
| D-F | Reason staff-only | Guest gets the fixed word `released`; delivered events checked |
| D-G | CP03-F-02 | Only a live, unreleased holder skips the table limit; address limit applies to all |
| D-H | Withdrawal belongs to the visit | Unchanged; now tested |

Nineteen checks and D-H: `VERIFICATION_RESULTS.md`, `CHECK_MATRIX.json`.
