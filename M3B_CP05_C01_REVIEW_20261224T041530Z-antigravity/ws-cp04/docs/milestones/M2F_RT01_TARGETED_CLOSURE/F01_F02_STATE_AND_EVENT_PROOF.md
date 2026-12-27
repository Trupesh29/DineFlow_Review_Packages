# F01 & F02 Complete Scoped State & Event Proof

**Source:** `apps/api/src/modules/billing/tests/m2f.int.test.ts` (executed in both standard `pnpm test:int` and alternate order `run-int-tests-altorder.mjs` run `20261217T064132Z-d8d64ced`).

## Scoped Snapshot Coverage (`captureScopedSnapshot`)

All pre/post failure and lock-race assertions pause background polling (`outboxDispatcher.setPollingPaused(true)`) and compare deep structural equality across 17 sorted scoped collections plus audit/outbox linkages (redacting credential hashes with 16-hex SHA-256 equality fingerprints):

1. `RestaurantTable` (`operationalStatus`, `active`, `version`, `updatedAt`)
2. `DiningSession` (`status`, `closureOutcome`, `closureReason`, `departureConfirmedAt`, `checkoutStartedAt`, `closedByUserId`, `closedAt`, `version`, `updatedAt`)
3. `GuestBootstrap` (sorted by `id`, `tokenHashFp`, `csrfHashFp`, `expiresAt`, `revokedAt`)
4. `GuestCredential` (sorted by `id`, `status`, `tokenHashFp`, `csrfHashFp`, `correlationRef`, `revokedAt`, `revokedByUserId`, `revokeReason`, `expiresAt`, `version`)
5. `ServiceRequest` (sorted by `id`, full actor/timestamp/version fields)
6. `Order`, `OrderItem`, `OrderItemModifier`, `KitchenTask` (full lifecycle/pricing/cancellation snapshots)
7. `Bill`, `BillItem`, `BillRevision`, `BillAdjustment`, `ExceptionRecord`, `Payment`, `PaymentMethodCorrection`, `Receipt`
8. `AuditLog` (`targetId IN knownIds`, sorted by `occurredAt`, `id`)
9. `OperationalEvent` + `EventOutbox` (`eventType`, `aggregateType`, `aggregateId`, `aggregateVersion`, `payload`, `outbox.status`, `outbox.attempts`, `outbox.lastError`)

## Proven Outcomes

- **F01 Non-Blocking & Blocker Guarantees:**
  - `OPEN` `WATER` service request blocks `UNPAID_EXCEPTION` closure (`409`); complete 17-table snapshot after dispatch matches pre-attempt snapshot bit-for-bit.
  - `ACKNOWLEDGED` `WATER` request blocks `UNPAID_EXCEPTION` closure (`409`); complete 17-table snapshot matches pre-attempt snapshot bit-for-bit.
  - **PostgreSQL `FOR UPDATE` Ordering 1 (Request-first):** Barrier transaction locks `dining_sessions`, queues guest `NAPKINS` request (`wait_event_type='Lock'`), then queues manager `close` (`waitCount >= 2`), then commits barrier. Guest request succeeds (`201`), close rejects (`409`), Waiter completes `NAPKINS`, positive-control `service.requested` delivers on `managerSock` with zero `session.closed`/`bill.finalized` events, and pre-race financial/session/outbox rows remain unchanged; subsequent retry close commits `CLOSED` (`UNPAID_EXCEPTION`), `CLEANING`, 1 `CURRENT` revision, 0 payments/receipts, all guest credentials/bootstraps revoked, and `session.closed` + `table.updated` delivered via `EventOutbox` (`status: 'SENT'`).
  - **PostgreSQL `FOR UPDATE` Ordering 2 (Closure-first on T4):** Barrier locks `dining_sessions`, queues manager `close` (`waitCount=1`), then queues guest `NAPKINS` (`waitCount >= 2`). Closure commits (`200`), guest request rejects (`401` after credential revocation inside closure lock), `serviceRequests` equals pre-race snapshot, zero `service.requested` outbox or WS events emitted while positive-control `session.closed` delivers on `managerSock`.
- **F02 Late Trigger Fault Injection Rollback & Retry:**
  - Live `managerSock` confirms positive-control `service.completed` before fault injection and `service.requested` (`ASSISTANCE`) after failure dispatch.
  - Dedicated pure rollback check installs PostgreSQL `BEFORE INSERT ON exception_records` trigger raising `INJECTED_PRE_CLOSE_FAILURE`, observes HTTP `500`, runs `outboxDispatcher.dispatchPending()`, confirms exact equality across the complete 17-table snapshot, confirms zero leaked `session.closed`/`bill.finalized` deliveries, and removes trigger/function in `finally`.
