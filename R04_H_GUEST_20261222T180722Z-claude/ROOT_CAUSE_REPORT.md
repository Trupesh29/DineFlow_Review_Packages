# Root cause: two guest-app defects (R04-H guest correction cycle)

Base `72d1af4`. Candidate `72869fe` = `30dd1fb` (cart) + `72869fe` (service requests).

## Defect 1: unsent cart wiped while the guest is still signing in

`GET /guest/session` answers 401 in two different situations: no credential yet (`UNAUTHENTICATED`) and a
credential that is revoked, expired or closed (`SESSION_EXPIRED`). The status alone does not separate them:
an expired cookie is not sent at all and so looks like a first visit, and a dead cookie from an earlier visit
reports `SESSION_EXPIRED` to a guest who has not signed in to this one. The guard
(`runEpochGuardedGuestQuery`) answered every 401 with `clearAll()` on the persisted cart.

Three ways a legitimate cart was lost:
1. First visit: the 401 lands after a dish was added (slow network), or on tab return / reload.
2. Promotion: the server replaces the credential's `tokenHash`; a read still carrying the provisional cookie
   gets 401 `SESSION_EXPIRED` in the middle of a normal sign-in.
3. A dead cookie from an earlier visit, with a new unsent cart for the current visit.

Fix (in `apps/guest` only; no server, cookie or authorization change):
- `localStorage['dineflow-guest-credential-visit-v1']` records the visit (`qrId::sessionId`) the browser holds
  a credential for. It is not a credential. It is read when a request is *sent*, so a late pre-sign-in answer
  cannot act on a later credential.
- Session-read 401: the record matches this visit -> clear everything (as before). No record -> keep the cart.
  Record for another visit -> drop that visit's cart and private cache only.
- 401 from a private read (orders, bill, receipt, service requests): unchanged, clears everything.
- A 401 that overlaps a promotion is not acted on; the read fails, keeps its last data, and is re-issued
  with the new cookie when the promotion settles (success or failure).
- Turnover: earlier visits' carts for the same table are dropped, signed in or not (including after reload).
- Related stale-response leak: a session answer arriving after revocation could put the old CSRF token back
  in memory. The token is now set only from an answer that passed the guard.

## Defect 2: a submitted service request stays hidden

TanStack Query replaces an in-flight fetch on invalidation only when the query already has data. While the
request list was on its *first* load, `invalidateQueries` after the POST returned the older in-flight
promise, so the pre-submission answer became the list until an unrelated event. Live events and the
socket-connect handler had the same flaw, and the socket connects just as that first load starts.

Fix:
- `refetchAfterChange` = `cancelQueries` then `invalidateQueries`; used after submissions, live events,
  reconnects and order submission.
- `showCreatedServiceRequest` writes the request from the POST answer into the list (keeping any newer
  version; not after private state was cleared), so it is visible even if the re-read is slow or fails.

## Reproduction (failing before, passing after)

| Layer | Before | After |
|---|---|---|
| `GuestCartPrivacy.test.tsx` (17) | 5 + 4 failed for the defects in two red runs | 17/17 |
| `GuestServiceRequests.test.tsx` (10) | 7 failed (3 are guards for the new write) | 10/10 |
| Real browser, `tools/verify-guest.mjs` on the `72d1af4` guest build | first-visit and post-promotion 401 emptied the cart; new request not shown while first read held | all pass |

Browser results: `evidence/guest-before-72d1af4*.json`, `evidence/guest-after-72869fe*.json`. The first
browser runs were invalidated by faults in the verification script itself (a Windows path in the static
proxy, an ambiguous text locator, a 200/201 expectation, a hold that caught the wrong request). They are
not results; the final runs above are.

## Limits of the fix
- A browser that signed in before this change has no visit record until its next successful session read.
  If its credential lapses in that window, the cart for that same visit is kept (server access is still refused).
- If a promotion request hangs, 401s are not acted on until it settles. A `guest.revoked` socket event still
  clears immediately, and the server refuses the old credential regardless.
- Tab-return revalidation and the fallback poll still use plain invalidation.

## Found, not fixed (outside the two approved defects)
Two concurrent `POST /guest/orders` with the same idempotency key return 201 and **500**. One order is
created (no duplicate). `orders.service.ts` looks up the idempotency record before locking the session row,
so the second request misses it and fails on the unique constraint. Present on `72d1af4` too; API code was
not touched. The guest UI disables Submit while a submission is pending.
