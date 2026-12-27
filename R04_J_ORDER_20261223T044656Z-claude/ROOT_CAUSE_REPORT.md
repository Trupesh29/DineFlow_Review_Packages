# R04-I-01: edited cart after a lost answer. Root cause and correction

Reproduced on `08d8c29` in a real browser with a fresh build (`evidence/browser/guest-red-08d8c29.json`):
3 orders, 4 Dosas, 3 kitchen tasks, billed 52000 paise, matching Codex.

## Root cause
The client had no way to learn whether an unanswered request had committed. Its only tool was to send again,
and it tied the key to the payload, so any edit produced a new key and resent every line. The server was
behaving correctly in treating that as a new order. Same-payload replay could never cover this.

Related instances of the same cause, corrected with it:
- an expired bootstrap silently started over under a new key;
- emptying the cart discarded the unanswered key;
- staff POS: the cart lives in the panel, so changing table or tab after a lost answer allowed re-entry;
- a first order was recorded only after the bootstrap call, so closing the browser left no trace.

## Submission state model (guest)
One persisted record per table visit, separate from the cart.

| State | Meaning | What may happen |
|---|---|---|
| PENDING | sent, no answer yet | nothing new; after a reload it is treated as unknown |
| UNKNOWN | answer lost | the identical cart may repeat the same key; a changed cart must first check |
| CONFIRMED | the order exists | it is shown; its quantities leave the cart; remaining items need an explicit yes |
| NOT_RECEIVED | the server voided the key | guest may submit under a new key |
| UNVERIFIABLE | cannot be checked from this browser | guest must say they have checked with staff |
| (no record) | succeeded, or definitively rejected (4xx on a first send) | normal ordering |

A rejected, withdrawn or expired earlier order leaves the cart untouched. Nothing is cancelled or sent
without the guest acting.

## Server
`POST /guest/orders/initial/reconcile`, `POST /guest/orders/reconcile` and
`POST /staff/sessions/:id/pos-orders/reconcile`. Under the same per-key advisory lock the submit paths take,
each either returns the committed order as it now stands or writes a tombstone so the key can never commit
(`409 SUBMISSION_VOIDED` for a late original). No schema or migration change: the tombstone is an ordinary
`idempotency_records` row. Authorization matches the corresponding submit route; a closed visit is refused.

This is an addition to the API contract made under this authorization. It is what makes "settle before
sending" possible; a status lookup without voiding would race a request still on its way.

## Limits
- If the outcome is unverifiable (bootstrap expired after 30 minutes, credential expired or revoked, or the
  bootstrap cookie replaced by another flow), the guest is sent to staff. The system cannot tell them more.
- Once the guest says they checked with staff, ordering is open again; nothing enforces that they did.
- Without Web Locks (plain HTTP on a LAN address), two tabs are kept apart by the shared record. The
  remaining window is two presses within the same few milliseconds.
- Clearing browser storage removes the record, as it removes the cart.
- Staff POS: if another staff member dismisses the warning, the original sender can no longer check it; both
  see the table's order list.
- A first order that reaches a signed-out phone as CONFIRMED but cannot be recovered shows the order number
  and sends the guest to staff for progress.
