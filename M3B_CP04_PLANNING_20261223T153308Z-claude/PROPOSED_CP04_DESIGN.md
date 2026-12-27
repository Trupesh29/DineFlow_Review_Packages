# Proposed CP04 design

**Not approved.** Described, not coded.

## 1. Accept an order after its phone is released or expires (F-NEW-03)

Replace "the credential must still be live" with "the phone had been approved" (`approvedAt` is set). Everything else stays: open visit, PENDING, deadline, version, price.

| Credential of the order | Result |
|---|---|
| Approved and live | Accept, as now |
| Approved once, now released or expired | **Accept** (new) |
| Unverified, live | Verification required, as now |
| Unverified, released or expired | Refused, as now (`GUEST_CREDENTIAL_INVALID`) |

Acceptance never writes to the credential in the new case, so no access can return.

Alternative: demand approval **at the moment of submission**. It is the literal wording of the M3A rule. The two differ only for old-style first orders whose phone a waiter verified later. See D-B.

## 2. One outcome for every pending order (F-NEW-07)

1. Lock the visit, as now, then **lock the order row**.
2. Read the clock **after** the locks. Check status, deadline, version, then credential and price.
3. Write only if the order is still PENDING, has the expected version and is **before its deadline at that moment**. If no row matches, roll the whole transaction back.
4. Kitchen tasks, bill lines, audit and event follow only after that write.
5. The expiry sweep announces only the rows it really changed.

Why both a lock and a guarded write: the lock makes the sweep wait, and the guard still holds if acceptance waited past the deadline for a menu row. The order row comes after the visit and before menu items, as the approved lock order requires. The sweep never waits for anything held by a transaction that is waiting for the sweep, so this adds no lock cycle. This must be proven by test, not assumed.

Alternatives:

| Option | Trade-off |
|---|---|
| Guarded write only | Smallest. Correct, but wasted work and a late failure. The freeze record says it is not enough on its own |
| Sweep takes the visit lock | Reads would wait behind checkout and other work, for every visit at once |
| Lock and guarded write (**recommended**) | One more row lock; clear errors; provable |

## 3. Minimal release control

On the floor screen, inside the selected table:

- **Guest access** says "Ordering phone active", "Phone access expired: release it to allow a new one", or "No ordering phone".
- **Release phone** opens a small inline form, like the existing "Cancel item" form: what will happen, pending orders by number, a required reason, Confirm and Keep.
- The form loads the visit's detail for the exact credential and version. It releases what it showed, never "whichever is current".

| Text | Purpose |
|---|---|
| "The phone loses access at once. Orders, kitchen work and the bill stay." | What release does |
| "2 orders are still waiting: ORD-…, ORD-…. Accept or reject them in Orders." | D-04; links to the inbox |
| During checkout: "No phone can sign in again during checkout. Guests will need staff to see their bill." | D-A |

## 4. States and transitions

| From | Action | Who | Result | Must not happen | On screen |
|---|---|---|---|---|---|
| Phone active or expired | Release with reason | Waiter, Manager, Owner | Released; socket cut; bootstrap dead; audit | Any change to orders, tasks, requests, bill or payments | "Phone released. Another phone can now press Start Ordering." |
| Released | Release again | Same | `409 STALE_VERSION` or no change | Second audit or event | Reloads and shows the current state |
| Shown phone was replaced meanwhile | Release the old one | Same | Refused | Releasing the new phone | "This phone has already changed. Check again." |
| Released, visit open | Start Ordering | Any phone | New credential, same visit | Old cart moved over | Existing CP03 screen |
| Pending, phone released, before deadline | Accept | Same | Accepted once | Access restored | Normal success |
| Same | Reject | Same | Rejected | Task or charge | Normal success |
| Pending, deadline passed | Accept | Same | `409 ORDER_EXPIRED` | Task, charge, audit, event | "This order has expired. If the guests still want it, enter it in POS." |
| Expired, rejected or withdrawn | Accept | Same | `409 ORDER_ALREADY_DECIDED` | Same | List refreshes |
| Accepted | Expiry sweep | System | Nothing | A false `order.expired` | none |
| Release and submission together | either order | | Release first: 401, no order. Submission first: order stays and can be decided | An order lost or accepted twice | Guest sees that access ended |

## 5. Transactions

| Transaction | Contents |
|---|---|
| Release | Visit lock; credential; bootstrap; audit; event. The socket is cut after commit; the server already refuses the cookie |
| Accept | Visit lock; order lock; guard; order; tasks; bill; audit; event; stored answer for repeats |
| Sweep | One conditional update that returns the changed rows; one event for each |

If the socket cut fails after commit, protected requests are still refused, because each one reads the credential from the database.

## 6. Contract changes

| Contract | Change | Breaking |
|---|---|---|
| `POST /staff/sessions/:id/revoke-guest` | None | No |
| `POST /staff/orders/:id/accept` | Fewer refusals; no new error code | No |
| Floor `guestAccessStatus` | Can now be `EXPIRED`. The type already allows it (`packages/contracts/src/sessions/index.ts:85`) | No |
| Socket `guest.revoked` | Fixed word instead of the staff text (D-F) | No; the page ignores it |

**No schema change is needed.** `approvedAt`, `revokedAt`, `revokeReason`, `expiresAt` and `version` all exist. M3B is migration-free by decision.

## 7. Accessibility and widths (staff form only)

- Every field has a visible label; focus moves into the form and returns to the button that opened it.
- Escape and "Keep" close it; nothing is sent by Enter while the reason is too short.
- Results are announced through the existing banner. State is given in words, not only colour.
- Usable at 320, 390, 768, 1024 and 1440 px with no sideways scrolling. Existing components and tokens only.

## 8. Files likely to change

| File | Change |
|---|---|
| `apps/api/src/modules/orders/order-acceptance.service.ts` | Sections 1 and 2 |
| `apps/api/src/modules/orders/orders.service.ts` | Sweep; reject and withdraw if D-E |
| `apps/api/src/modules/sessions/sessions.service.ts` | Expired status on the floor; fixed socket word (D-F); limiter (D-G) |
| `apps/operations/src/features/waiter-floor/WaiterFloorPanel.tsx` | Shows the state, opens the form |
| **new** `apps/operations/src/features/waiter-floor/ReleasePhoneForm.tsx` | The form. The panel already has 709 lines |
| **new** tests | API integration, operations component, one browser spec; the new API file is added to `apps/api/package.json` |

Not touched: guest application, kitchen, cashier, `apps/api/prisma`, realtime routing, the old first-order route.

## 9. Going back

Plain code change, no data change. Reverting the commit restores the old behaviour. Orders accepted under the new rule stay valid: they are ordinary accepted orders.
