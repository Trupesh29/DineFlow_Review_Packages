# Implementation report

## One decision per order

`apps/api/src/modules/orders/pending-order.ts` holds two functions that accept, reject and withdraw share:

1. **lockPendingOrder**: locks the order row, after the visit, and refuses at once what is already decided, late or outdated.
2. **decidePendingOrder**: called when every lock is held and before anything else is written. Reads the clock, then writes only if the order is still waiting, has the expected version and is before its deadline. Otherwise it throws and the transaction rolls back.

| Step in acceptance | Lock |
|---|---|
| Stored answer for a repeated key | Idempotency |
| Visit open? | Visit row |
| Order still decidable? | **Order row (new)** |
| Phone once approved? | read only |
| Price unchanged? | Menu items, in id order |
| Last wait | **Bill row (now locked here)** |
| **Clock and guarded write** | none new |
| Tasks, bill, audit, event | already held |

The bill was locked before too, but only after the status had been written. Waiting for it could carry an order past its deadline. The approved lock order is unchanged.

**Expiry** is now one statement that returns the rows it changed; only those are announced. If acceptance holds a due order, the reader waits for it and then finds nothing to expire. That wait is new and concerns only orders past their deadline.

**Error codes** are unchanged. New: rejecting after the deadline gives `409 ORDER_EXPIRED`; before, it succeeded. Texts are the same for all three actions, except the expired text, which says what staff or guest can do.

## Which phones vouch for an order

Same visit, and either live or approved at some time. A phone nobody approved vouches for nothing once released or expired. Nothing in acceptance writes to the credential of an approved phone.

## Release, privacy, limits

- The release route and what it writes are unchanged. It was already in one transaction under the visit lock.
- The guest's browser now receives `released`, not the typed reason.
- The floor reports `EXPIRED` for a holder whose time is over. The contract already allowed the value.
- The table limit is skipped only by a live, unreleased holder.

## The form

- Reads the visit once when opened. What it shows is what it sends: that phone, that version. Background refreshes do not change it.
- After a refusal or a lost answer it asks the server what is true, then says one of: released already; this phone changed, check and confirm again; the phone has changed, nothing released; not released, try again; could not confirm.
- It never sends a second release by itself, and never one for a phone it did not show.
- Focus goes to the reason; Escape and "Keep phone" return to the button; after success to the table heading.

## Choices of mine to check

1. Floor texts: "Ordering phone active", "Phone expired, waiting for release". "Not yet verified" stays for no phone, so it also shows after a release.
2. The internal event record keeps the reason; see limit 4 in `EXECUTIVE_RESULT.md`.
3. Choosing another table closes an open form.

## Left alone

Guest, kitchen and cashier applications, database schema, realtime routing, the old first-order route and its guard, order numbers, carts.
