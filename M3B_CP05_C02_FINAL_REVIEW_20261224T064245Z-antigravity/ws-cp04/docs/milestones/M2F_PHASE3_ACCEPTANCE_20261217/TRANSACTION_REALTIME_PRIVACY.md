# Transaction, Realtime, and Guest Privacy Evidence

## RT-01 — Deterministic staff authentication/revocation interleaving

The audit-only probe uses the current NestJS application, Socket.IO transport, actual `AuthService`, actual `RealtimeRevocationService`, and a PostgreSQL database provisioned and marked by the run harness. It pauses `AuthService.validateSessionToken` only after the real database query returned a valid Manager context. The socket was transport-connected but had no `socket.data` identity and no protected room at that point.

While held, the probe called the actual `AuthService.revokeUserSessions`. PostgreSQL recorded the active staff session as revoked (`databaseRevokedSessionCount: 1`). The service's live socket scan returned zero, because `revokeUserStaffSessions` matches on `socket.data.kind` and `socket.data.userId` before the gateway has assigned those values. The barrier was released. `RealtimeGateway.handleConnection` then assigned the stale authenticated context and joined the Manager role room without rereading current session status or checking a revocation marker.

The probe sent a real gateway-routed `bill.finalized` invalidation to the Manager/Cashier staff audience. The revoked Manager socket received it; an unrelated Waiter socket received the positive control. No `staff.revoked` event reached the in-flight socket and it remained connected. This proves the event listener and transport were functioning and establishes the leak independently of an absent-event assertion.

Evidence: [race result](evidence/realtime-auth-race/20261217T051156Z-6484f1de/race-result.json), [Vitest measurement log](evidence/realtime-auth-race/20261217T051156Z-6484f1de/vitest.log), [run manifest](evidence/realtime-auth-race/20261217T051156Z-6484f1de/manifest.json). The probe's `1 passed` means its expected reproduction assertions passed; it is not an application security pass.

## F01 — Service request and unpaid closure

The selected committed test ran on `20261217T051447Z-5fc09e5c`. It confirmed OPEN and ACKNOWLEDGED WATER requests reject the unpaid close with 409, then verified the session stays OPEN at the same version, the bill remains DRAFT with no current revision, and no closure audit row is added.

The test now forces two distinct lock queues on `dining_sessions` and waits for PostgreSQL lock waiters before releasing the blocker:

1. **Request first:** guest request queued before close; request succeeds, close returns 409; after request completion, closure retry succeeds with one current revision and no payment/receipt.
2. **Closure first:** close queued before guest request; close succeeds and the later request returns 401/403/409; no OPEN/ACKNOWLEDGED request remains on the closed session.

Both orderings are a substantial improvement over the previous uncontrolled `Promise.all` test and passed. The complete required before/after record comparison remains absent: table, session, guest/bootstrap credentials, request rows, bill revisions/items, adjustments/exceptions, payments/receipts, audit/outbox records and private delivery are not fully snapshotted for each rejected/concurrent operation.

## F02 — Late transaction failure and recovery

The same committed integration case installed a real PostgreSQL `BEFORE INSERT ON exception_records` trigger that raises `INJECTED_PRE_CLOSE_FAILURE`. It observed HTTP 500, dispatched pending outbox events, compared `snapBefore()` before/after, removed trigger/function in `finally`, then proceeded through the expected retry path.

The snapshot covers table/session scalar status/version/outcome, guest credential status, bootstrap revoked flags, bill scalar status/version/current revision/total, counts for revisions/adjustments/payments/receipts, and counts of selected closure audit/outbox events. It does not compare complete rows or every event state/payload. The manager listener receives `df:ready`, but no harmless positive-control private event is sent before checking that the injected rollback emitted no event. These are essential scope gaps against the requested complete rollback/event proof.

## M2D established-socket control

Selected committed test `enforces guest/staff expiry, provisional isolation, account disablement, and post-revocation queued delivery` passed in run `20261217T052454Z-6dbbef0c` (1 selected test, 3 skipped). It registers listeners after `df:ready`, revokes the connected temporary waiter, dispatches a queued request event immediately, verifies the positive-control waiter receives it and the disabled waiter does not, then waits for revocation/disconnect and tests reconnect denial. The account's socket was already fully authenticated before revocation; this does not cover RT-01's in-flight handshake state.

## A10 — Current browser scope and gap

The current committed run `20261217T051739Z-892dba73` passed its A10 browser scenario. Guest Family A placed an order, obtained verified access, requested water, and had a cart entry. After waiter completion/cancellation/NO_CHARGE closure, the browser asserted that the cart entry and verified-access UI disappeared, reloaded, received 401 for old guest orders/bill/service-requests routes, then activated Family B with no Family A access indicators.

The test at `tests/e2e/m2f-exceptions-recovery-closure.spec.ts:390` does not call `goBack` or `goForward`, does not force reconnect, and does not inspect retained React Query objects or private orders/request/bill/receipt content in memory or a history-restored document. Thus the passing flow does not complete the required history and reconnect privacy checks. Report this as an explicit gap, not as a demonstrated browser leak.
