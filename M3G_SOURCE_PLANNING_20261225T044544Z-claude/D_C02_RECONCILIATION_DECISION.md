# D-C02: the check of an old first order

**Recommendation: keep it now. Decide today that it goes in the first release after the real cutover.**

## What it is

Before Start Ordering, a phone sent its first order without being known. If the answer was lost, the phone may ask `POST /guest/orders/initial/reconcile`: did my order arrive? Rule 13 of the decision record keeps this until M3G looks at it.

## Who still needs it

| | |
|---|---|
| Can today's pages create such an entry? | No. They only read old ones (`orderSubmission.ts:173`) |
| Can today's server create such an order? | No. The send route always answers 410 |
| How long is an old entry usable? | 30 minutes, the life of the old bootstrap. Then the answer is 401, and the phone says it cannot be checked |
| And after the visit is closed? | Refused with 409 |
| What does the cutover demand? | Zero open visits, checked by a preflight |

So **after the cutover, no phone can get "yes, it arrived" any more.** Every old visit is closed. Before the cutover, the route has a use: an old phone at an open visit.

The real database has not been moved yet (CP03-F-03). That is why "now" is too early. Looking at the database is also not enough: the open question sits on the phone, not on the server.

## Options

| | Effect | Risk |
|---|---|---|
| **A. Keep now, remove in the first release after the cutover** | Nothing changes today. The decision is made, no longer open | None now |
| B. Remove now, answer 410 | Less code. Decision record, contract, nine test files and the M3 gate change; new R1 proof | A phone at an open visit during a move could be told nothing, and its guest might order twice |
| C. Keep for ever | Nothing to do | Dead code on a public route |

**Never, in any option:** build or send an order again from what the phone remembers.

## Conditions for the later removal

1. The cutover is done, with zero open visits.
2. At least 24 hours have passed. 30 minutes would be enough for the server; the rest is reserve.
3. The phone side goes in the same release: old entries become "cannot be checked, please ask staff".
4. `POST /guest/session/recover` is a question of its own. In today's page only this old branch calls it (`orderSubmission.ts:89`). It stays until you decide on it separately.
5. Rule 13 and the M3 gate list are changed with your approval.

## Proof in M3G (MG-39), without changing anything

| # | Case | Answer |
|---|---|---|
| 1 | Order arrived, answer lost, asked within 30 minutes | Arrived, with number |
| 2 | Order did not arrive | Not arrived; the key can never be used |
| 3 | Asked twice at once | Same answer twice, one record |
| 4 | Bootstrap older than 30 minutes | 401, nothing written |
| 5 | Visit closed | 409, nothing written |
| 6 | Bootstrap of another phone or visit | Refused, nothing told |
| 7 | Wrong or missing token or key | Refused |
| 8 | Zero open visits, old entries on the phone | No "arrived" possible. This is the proof for the later removal |
| 9 | Page loaded before the change | Clear message, no second order |

Most cases exist as tests already; 8 is new. Tables for orders, tasks, bills and payments are compared before and after.
