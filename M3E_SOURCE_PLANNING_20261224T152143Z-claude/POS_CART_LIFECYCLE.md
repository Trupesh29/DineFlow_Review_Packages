# Cart lifecycle

## Identity and storage

| Thing | Identity | Kept in | Today / proposed |
|---|---|---|---|
| Visit | `dining_sessions.id`; a table gets a new one with every party | Server | Same |
| Cart | Staff id and visit id | `localStorage`, `dineflow-pos-cart-v1:<staff>:<visit>` | Proposed (OD-E1) |
| Cart line | Dish, portion, options, clean note | In the cart | Note is new |
| Attempt without an answer | Visit id; holds staff id, key, exact request | `localStorage`, `dineflow-pos-submission-v1:<visit>` (`posSubmission.ts:16`) | Unchanged |
| Chosen visit | - | Workspace state, so it survives a workspace tab change | Moved up from the panel |
| Floor, menu, quote | `['staff','floor']`, `['staff','menu']`, `['staff','pos-quote', visit, lines]` | Query cache | Unchanged keys |

The server alone decides whether a visit is open, whose it is, the price and what is sold out.

## States and events

| State | Event | Guard | Next | Cart | Staff see | Test |
|---|---|---|---|---|---|---|
| No visit open | One opens | Floor | Preselected (OD-E2 B) | Empty | Table by name | ME-03 |
| Two or more open, none chosen | Add a dish | - | Same | None | "Choose a table first" | ME-04 |
| Chosen, empty | First dish | Visit OPEN on the floor | Building | One line | Table beside Confirm | ME-01 |
| Building A | Choose B | - | Building B | **A kept**, B's own shown | B's name | ME-01, ME-02 |
| Building A | Workspace tab, reload | Same staff | Building A | Kept | Same | ME-05 |
| Building A | A goes to checkout | Floor; server 409 SESSION_NOT_OPEN | Not open | Read-only | Reason, Discard | ME-06 |
| Not open | Checkout reopened | Floor | Building A | Usable again | - | ME-06 |
| Not open | Visit closes; new party at the table | New visit id | Old one not open; new one empty | Never mixed | Old one marked "closed" | ME-07 |
| Building | Floor cannot be read | - | Building | Kept, Confirm off | "Cannot check the table" | ME-08 |
| Building | Confirm | Lock; visit, staff and lines compared again | Sending | Locked | "Sending" on this visit only | ME-09 |
| Sending A | Work on B | - | Sending A, building B | B free | A's result names A | ME-10 |
| Sending A | Accepted | Same visit and key | Building or empty | Sent quantities leave **A only** | Number and table | ME-10 |
| Sending A | Refused (4xx) | Nothing stored | Building A | Unchanged | Reason | ME-11 |
| Sending A | No answer | Record kept | In doubt | Unchanged; sending off | Warning and Check beside Confirm | ME-12 |
| In doubt | Check: received | Server | Building or empty | Sent quantities leave A | Number; asks about the rest | ME-12 |
| In doubt | Check: not received | Key made unusable | Building A | Unchanged | May send again | ME-12 |
| Any | Sign out | - | - | This person's carts removed | - | ME-13 |
| Any | Sign-in expired | 401 | - | Kept for the same person | Sign in again | ME-13 |
| Any | Another person signs in | Staff id | - | Earlier person's removed, never shown | - | ME-13 |

Paid is not available: a settled visit is CLOSING until staff close it, then the table is cleaned. POS treats everything except OPEN the same way.

## Races

| Race | Decided by | Invariant | Refusal |
|---|---|---|---|
| Checkout or close against Confirm | Visit row lock, first come first served | Order complete with tasks and bill lines, or none of them | 409 SESSION_NOT_OPEN |
| Turnover against Confirm | Old visit id is CLOSED | Zero orders on the new visit | 409 SESSION_NOT_OPEN |
| Answer for A while B is on screen | Visit id in the callback | B unchanged | - |
| Quote for A arriving on B | Visit id in the query key | B's amounts are B's | - |
| Same key twice | Idempotency lock | One order, same answer | 409 IDEMPOTENCY_CONFLICT if the content differs |
| Two tabs, same person, same cart | Web Lock, then shared cart read again | One order | "Being sent from another tab" |
| Two staff members, same visit | - | Two orders: two decisions by two people | - |
| Guest and POS, same visit | Visit row lock | Bill is the sum of accepted lines in either order | - |

Discarding or clearing a cart sends nothing and changes nothing on the server.
