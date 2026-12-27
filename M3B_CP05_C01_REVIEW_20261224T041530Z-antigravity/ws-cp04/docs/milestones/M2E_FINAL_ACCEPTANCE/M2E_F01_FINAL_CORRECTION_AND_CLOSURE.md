# M2E-F01 Final Correction and Independent Closure

**Disposition: CLOSED.** The empty guest BILL route no longer starts a zero-total checkout. The correction, permanent regression and complete required verification passed at application/test commit `cd5ba1a3816d53c452b88ef05b960cc1f9656fdb` on the Ramanam dataset.

## Original defect and root cause

The preserved reproduction `20261215T105741Z-c56ccb9a` followed the reachable guest path: a waiter opened a visit, a guest placed an initial pending order, the waiter verified the browser and later rejected the order, and the still-approved guest requested BILL. The API returned 201, created an OPEN BILL service request and moved the zero-total visit to CLOSING. Cashier checkout then correctly returned 409 `EMPTY_OR_ZERO_TOTAL_BILL`; the visit had no supported M2E recovery path.

`createGuestRequest` already serialized changes on the DiningSession and GuestCredential rows and preserved committed idempotency replays, but a new BILL request had no positive accepted-charge eligibility check. The cashier guard ran only after the guest request had already initiated checkout.

## Minimal correction

In [service.service.ts](../../../apps/api/src/modules/service/service.service.ts), after credential/scope revalidation, an existing idempotency replay check and the OPEN-session check, but before creating the new request or writing success events, a BILL request now loads the session-scoped Bill and nonvoided items. It requires a same-restaurant DRAFT bill, a positive persisted `totalMinor`, and at least one item whose persisted values match its accepted OrderItem snapshot and whose order is accepted, active, and scoped to the same restaurant and visit. It uses integer minor units; no client-supplied amount or floating-point calculation is involved. The existing canonical lock order and cashier guards are unchanged. There is no schema or migration change.

An invalid new BILL request returns HTTP 409 with code `EMPTY_OR_ZERO_TOTAL_BILL` and message `Your bill has no accepted items yet. You can continue ordering.` It rejects inside the transaction before creating a ServiceRequest or changing session, audit, operational-event, outbox, revision, payment, receipt or idempotency state. A previously committed legitimate replay is still returned before new-transition validation; conflicting payload reuse retains `IDEMPOTENCY_CONFLICT`.

## Permanent regression and actual results

The regression in [m2e.int.test.ts](../../../apps/api/src/modules/billing/tests/m2e.int.test.ts) performs the product API lifecycle rather than inserting an approved credential directly:

1. Creates a disposable Ramanam table, opens the visit and submits a real Masala Dosa order, which is PENDING.
2. Has the waiter separately approve the guest browser, promotes that same credential, then rejects the pending order. The guest remains APPROVED.
3. Submits BILL twice with the same failed key, proving each attempt returns 409 and no failed idempotency record or transition persists.
4. Queries the database and guest API after each rejection.
5. Completes an ordinary WATER request, then places a second real order. Acceptance racing with BILL is serialized by the existing session lock; an empty rejection can be retried after acceptance, or BILL succeeds if acceptance wins first.
6. Verifies successful positive BILL, same-key replay, conflicting replay, duplicate-after-CLOSING rejection, cashier fulfillment, finalization and settlement.

Persisted rejection results: session OPEN with unchanged checkout timestamp/version; Bill DRAFT, zero total, null current revision and unchanged version; zero nonvoided BillItems, ServiceRequests, revisions, payments and receipts; no session-closing or bill-finalized audit/event/outbox writes; no new guest service-request audit/event/outbox writes; credential APPROVED; table OCCUPIED; guest endpoint continues to report APPROVED/OPEN.

Positive continuation produced a bill of 17,850 minor units (₹178.50). The guest BILL request succeeded; replay returned its same ID; a changed payload returned 409 `IDEMPOTENCY_CONFLICT`; a new request after transition returned 409 `SESSION_NOT_OPEN`. The cashier settled ₹178.50 CASH from ₹200.00 tender, with ₹21.50 change. Exactly one effective payment and one receipt were persisted. Existing cashier zero-total and finalization guards remain covered and passed.

## Required verification

All commands below ran locally against the exact committed application/test checkpoint. No remote CI was used.

| Command | Result |
|---|---|
| `pnpm typecheck` | PASS, exit 0 |
| `pnpm lint` | PASS, exit 0 |
| `pnpm build` | PASS, exit 0; Vite emitted its existing operations chunk-size advisory |
| `pnpm test` | PASS, 32 tests (API 30, guest 1, operations 1) |
| `pnpm test:dev-config` | PASS, 7/7 |
| `node --test scripts/verification/harness-safety.test.mjs` | PASS, 11/11 including live PostgreSQL forged-context rejection |
| `pnpm test:int` | PASS, 41/41 across 7 files; disposable DB absent afterward |
| `pnpm verify:m2d:ramanam` | PASS, run `20261215T185733Z-abc91eb8`; manifest cleanup `ok:true` |
| `pnpm verify:m2e:ramanam` | PASS, run `20261215T185812Z-c1c478a9`; settlement/receipt proof and manifest cleanup `ok:true` |
| `pnpm verify:m1` | PASS, run `20261215T185859Z-1a52c3fb`; patched Node `24.24.0`, HTTP 3/3, HTTPS 1/1, M1A realtime browser 1/1, 41 integration tests and cleanup `ok:true` |

The M1 run checked the same-origin HTTP and HTTPS browser paths, responsive login viewports, and M1A Socket.IO delivery through browser reload/disconnect/reconnect. M1A unit/component and PostgreSQL integration gates passed with accurate counts. The manifest/log and M1A screenshots, plus M2D/M2E runner manifests, are preserved in the [unique final evidence bundle](evidence/final-20261215T185859Z-1a52c3fb/). The M1 manifest records host Node 24.13.1 and patched Node 24.24.0.

The first host lint shell session stopped producing output and was interrupted; a clean invocation completed successfully, and lint also passed in both host and patched-runtime stages of `verify:m1`. This was a shell-session issue, not an application assertion failure.

## Cleanup, preservation and limits

The integration, M2D, M2E and M1 runners used run-owned disposable databases. Their manifests report successful cleanup. A separate read-only PostgreSQL inventory returned no rows for all six run database names, and read-only Docker inventory found the M1 network and M2D/M2E Nginx containers absent. The only running containers were the three pre-existing PostgreSQL services. No persistent database was used as a mutation target. Historical failure evidence, migrations, verified tags and `Ramanam_Menu.pdf` were preserved.

M2E's unsupported no-charge departure behavior remains outside this milestone and is deferred to M2F. No new material finding was demonstrated. M2F implementation has not started.
