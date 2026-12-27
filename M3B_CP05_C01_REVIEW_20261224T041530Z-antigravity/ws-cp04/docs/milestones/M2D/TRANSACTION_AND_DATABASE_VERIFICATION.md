# M2D — Transaction, Locking & Database Verification

## 1. Additive Migration & Constraints

- Added `apps/api/prisma/migrations/20261214090000_m2d_service_requests/migration.sql` (`ServiceRequestType`, `ServiceRequestStatus`, `service_requests` table, composite `(session_id, restaurant_id)` FK, partial unique index `one_outstanding_service_request_per_type`, and state/actor check constraints).
- Populated M2A→M2B→M2C→M2D upgrade verified via `node scripts/verification/verify-m2b-upgrade.mjs`: historical migration checksums unchanged, pre-existing records preserved, and SQL constraints enforced.

## 2. Consistent Lock Ordering

- Kitchen and Serving mutations lock `DiningSession` (`FOR UPDATE`) before `KitchenTask` (`FOR UPDATE`).
- ServiceRequest mutations lock `DiningSession` (`FOR UPDATE`) before `GuestCredential` / `ServiceRequest` (`FOR UPDATE`).
- All domain mutations, `AuditLog`, `OperationalEvent`, `EventOutbox`, and `IdempotencyRecord` writes commit atomically in one `PrismaService.$transaction`, followed by post-commit `OutboxDispatcherService.triggerDispatch()`.
