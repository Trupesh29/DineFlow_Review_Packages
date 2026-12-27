# Orders from phones nobody verified (CP03-F-01)

The original finding, reproduced by Antigravity: phone A sends an old first order; phone B claims the table; staff cannot accept A's order (`409 GUEST_VERIFICATION_REQUIRED`, then `409 APPROVED_CREDENTIAL_EXISTS`). Reported way out: reject or let it expire, then enter it in POS.

## State matrix

Open visit, order waiting, before its deadline:

| Phone that sent it | Table held by another phone? | Accept today | Reject | Proposed |
|---|---|---|---|---|
| Claimed, live | – | Yes | Yes | Same |
| Claimed or once approved, now released or expired | either | Yes (CP04) | Yes | Same |
| Unverified, live | no | With verification | Yes | Same until M3C; cannot arise after cutover |
| **Unverified, live** | **yes** | **No, dead end** | Yes | Refused with a clear way out |
| Unverified, staff allowed access, not fetched yet | no | Yes | Yes | Same |
| **Unverified, released or expired** | either | **No** | Yes | Refused with a clear way out |

| Any phone | Result |
|---|---|
| Deadline passed | Expires on the next read; accept and reject both say so. Nothing made or charged |
| Already accepted, rejected, expired, withdrawn | Final; a second decision is refused |
| Visit in checkout | Checkout is blocked while an order waits, so this does not arise |
| Visit closed | Cannot have a waiting order |

**So no order is ever without an exit:** rejection is always possible before the deadline, expiry follows after it. What is missing is telling staff.

One trap: if B's phone is released, A's order **can be accepted again** by verification. If staff had already typed it into POS without rejecting it, the food would be made twice. Therefore **reject first, then POS**, and the text says so.

## What staff see

Waiter, Manager and Owner use the same inbox. On Accept:

> "This order came from a phone that was never verified, so it cannot be accepted. Reject it first. If the guests still want it, enter it in POS."

- The order stays visible with its dishes until rejected.
- Rejection asks for a reason, as today; order, reason and actor stay on record.
- POS is the existing screen. Staff type the dishes; nothing is copied automatically.
- Result: one rejected order without tasks or charges, one POS order with one task per dish and exact tax.

Texts change in the API's acceptance answer; codes stay. The screen already shows the text, so it needs no new control.

## Cutover

1. Stop every API process.
2. Run the extended check, read-only.
3. Deploy only on exit 0.

| Finding | What to do |
|---|---|
| Open or closing visit | Start the old version again; staff finish it normally |
| A waiting order or live credential without an open visit | **Stop.** It should be impossible. Report it; change no data |
| Migration or index problem | Stop; report |
| Anything unclear, a time-out, another connection | Stop |

The check never repairs. Going back to the old version needs zero open visits again. Orders made meanwhile are ordinary orders.

## Proof planned

C5-PEND-01 to 06, C5-PRE-01 to 04, C5-LEG-01 to 03. After cutover such an order can only be made by a test fixture. The fixture uses the internal helper and direct rows in a disposable database.
