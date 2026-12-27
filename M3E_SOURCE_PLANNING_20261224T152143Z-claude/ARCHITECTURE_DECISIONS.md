# Architecture decisions (proposals)

**No migration, no API change, no contract change and no new dependency is needed.** The work is in the operations app; the server gets tests only.

## AD-1 Where carts are kept (OD-E1)

| | A. Memory of the page | B. Session storage (M3A text) | C. Local storage, per staff member and visit | D. Draft on the server |
|---|---|---|---|---|
| Survives changing table and workspace tab | Yes | Yes | Yes | Yes |
| Survives reload | No | Yes | Yes | Yes |
| Two browser tabs share one cart | No | No; a duplicated tab gets a copy | **Yes** | Yes |
| M3-S19 "two tabs ... give one order" | Only for presses at the same moment | Same; a copied cart can be sent twice | **Yes, with a lock** | Yes |
| Left on a shared device | Nothing | Until the tab closes | Until sign-out clears it | Nothing |
| Cost | Small | Small | Small to medium | Large: table, API, realtime, migration |
| Same pattern in the product | No | No | Guest cart; POS attempt record | No |

**Recommended: C.** It is the only browser option that meets M3-S19 fully. The registry does not require surviving a reload; C gives it as well. D is not justified by any requirement.

## AD-2 Choosing the visit (OD-E2)

| | A. Always choose | B. Choose, except when exactly one visit is open |
|---|---|---|
| Meets "explicit" | Yes | Yes: with one visit there is nothing to confuse, and it is shown by name |
| Accepted tests | `m2c-ordering`, `m2c-ramanam-acceptance` and `m2d-operations` would have to change | Expected to pass unchanged (to be confirmed in CP12) |
| Everyday use | One more press each time | None in a quiet restaurant |

**Recommended: B.** With two or more open visits nothing is preselected; dishes cannot be added until staff choose. A first dish fixes the visit, as today.

## AD-3 Carts of visits that are no longer open (OD-E3)

**Recommended: keep them, read-only, until staff discard them or sign out.** This is what M3B accepted. Deleting them (M3A rule 5) would remove dishes without anyone noticing. In both variants they can never be sent, and the next visit at the table starts empty.

## AD-4 While an order is being sent

The cart of that visit is locked until the answer; every other visit stays usable. Otherwise a note changed in between would leave a "new" dish behind that the kitchen already has.

## AD-5 One order from two tabs

A Web Lock per visit, as in the guest page (`orderSubmission.ts:45-60`): inside the lock the cart and the attempt record are read again, then sent. Web Locks need HTTPS or localhost. Without them the shared record still narrows the gap to a moment, but does not close it. **No guarantee may be claimed for plain HTTP on a local network**; this joins the hosting items.

## AD-6 Notes

See `STAFF_POS_NOTES_BLUEPRINT.md`.

## AD-7 Sign-out (OD-E4)

Signing out removes that person's carts from the device. If the sign-in merely expires, the carts stay for the same person. Another person never sees them, and their sign-in removes them. Attempt records stay, as today, because an order may already be in the kitchen.
