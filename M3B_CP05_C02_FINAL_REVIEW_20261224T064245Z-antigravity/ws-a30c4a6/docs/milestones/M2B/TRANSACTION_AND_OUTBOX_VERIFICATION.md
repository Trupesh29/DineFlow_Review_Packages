# M2B — Transaction & Outbox Verification

- **Atomic Session Activation:** `openSession` locks `restaurant_tables` `FOR UPDATE`, creates `DiningSession(OPEN)`, `WaiterAssignment`, `Bill(DRAFT)` (`0` totals + tax snapshot), transitions table to `OCCUPIED`, and writes `AuditLog` + `OperationalEvent` + `EventOutbox(PENDING)` in one PostgreSQL transaction (`Idempotency-Key` supported).
- **Outbox Durability (`OutboxDispatcherService`):**
  - Claims `PENDING` rows with `FOR UPDATE SKIP LOCKED`, sets `lease_until` (`30s`) and unique `lease_owner`.
  - Reclaims expired leases; `markSent` requires matching `lease_owner` (`LEASE_LOST` if reclaimed).
  - Requires explicit `OutboxTransport` (never marks `SENT` on no-op); retries with bounded exponential backoff up to 5 attempts before terminal `FAILED`.
  - Verified in `m2b.int.test.ts` (retry on failure, then `SENT` on recovery).
