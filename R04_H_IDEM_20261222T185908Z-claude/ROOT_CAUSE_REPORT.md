# Root causes: idempotency, order retry and legacy cart (R04-H correction cycle 3)

Base `72869fe`. Candidate `08d8c29`.

## 1. Concurrent requests with one Idempotency-Key (`d33eb10`)
Every handler looked the key up before anything serialised same-key requests (orders, billing and sessions
looked up, then locked rows; some took no lock). Under READ COMMITTED concurrent duplicates all missed the
record. The loser then hit a state check (409) or the unique index (500). `requestReplacement` had no
transaction at all: three duplicates created **three guest credentials** and returned two 500s.

Reproduced on 20 of 20 mutation paths (`idempotency.int.test.ts`, `evidence/int-red-4.log`). The guest
service-request handler already looked up under row locks and passed.

Fix: `common/idempotency/find-idempotency-record.ts` takes `pg_advisory_xact_lock` on
`[actorScope, operation, key]` before the lookup; 18 lookups and the replacement request (now one
transaction) use it. It is taken before any row lock at all 19 call sites, so it cannot join a deadlock cycle.
No schema, migration or response-contract change.

The test asserts, per endpoint: identical answers to three concurrent requests, the exact domain row changes
(orders, lines, kitchen tasks, bill items, adjustments, revisions, payments, receipts, corrections,
exceptions, requests, credentials), no repeated audit or event/outbox row, a replay that writes nothing, and
409 `IDEMPOTENCY_CONFLICT` for a changed payload.

## 2. A retried first order could be placed twice (`d29acec`)
Found while verifying lost-response recovery. The guest app bootstrapped again on every submit and kept its
key in component state. The server scopes the key to the bootstrap, so a retry after a lost response was a
new request. The existing `/guest/session/recover` endpoint was never called, so a replay (which carries no
cookie) could not sign the guest in.

Fix: key and bootstrap CSRF token are stored with the cart until an answer arrives; a replayed first order
calls `recover`. An expired bootstrap starts a new attempt.

## 3. Previous-release carts survived a lost credential (`b88d2b4`)
Carts written before the visit record existed could not be told apart from a first visit's. The store is now
version 1; version-0 carts are marked on load and keep the old rule (a session read without a valid
credential drops them). New carts are unaffected.

## 4. Found in review (`08d8c29`)
A pending key outlived an emptied cart, so re-adding the same dishes would replay the old order. Recovery
rotated the credential outside the rotation guard. Both had a failing test first.

## Limits
- If the answer is lost and the guest **edits** the cart before retrying, the retry is a new order containing
  every line. Orders already placed show in the Orders tab once signed in.
- If recovery is no longer possible (5-minute window), the guest is told to ask staff; the cart is kept and an
  unchanged retry does not duplicate. After the 30-minute bootstrap expires a retry is a new order.
- A previous-release cart of a guest who never signed in is dropped on the first load without a credential,
  as the previous release itself did.
- Staff POS: after a lost response, editing the POS cart is refused as a key conflict until the table is
  re-selected. Unchanged; nothing is duplicated.
- If a promotion or recovery request hangs, session 401s are not acted on until it settles; the revocation
  socket event still clears, and the server refuses the old credential.
