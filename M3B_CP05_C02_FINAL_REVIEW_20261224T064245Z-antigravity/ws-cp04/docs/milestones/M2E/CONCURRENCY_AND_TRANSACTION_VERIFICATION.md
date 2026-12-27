# Concurrency & Transaction Verification

All concurrency, idempotency, and rollback tests are implemented and verified in `apps/api/src/modules/billing/tests/m2e.int.test.ts` against live PostgreSQL 17:

1. **Concurrent Finalization (`Promise.all` on `POST /billing/bills/:id/finalize`)**:
   - Serialized by session-first `FOR UPDATE` row lock; exactly one request succeeds (`201`/`200`), the second rejects (`409`), leaving exactly one `CURRENT` `BillRevision`.
2. **Concurrent Settlement (`Promise.all` on `POST /billing/bills/:id/settle`)**:
   - Serialized by session-first `FOR UPDATE` row lock + partial unique index `payments_one_effective_per_bill`; exactly one request succeeds, the second rejects (`409`), leaving exactly one `EFFECTIVE` `Payment` and one `Receipt`.
3. **Idempotent Retry vs Payload Mismatch**:
   - Replaying the same `Idempotency-Key` with the identical payload returns the stored settlement response without creating a second payment or receipt; replaying with a different payload returns `409 Conflict`.
4. **Atomic Rollback Proof**:
   - Injected fault during settlement rolls back `Payment`, `Receipt`, `Bill` status, `AuditLog`, and `OutboxEvent` atomically (`0` partial rows committed).
5. **Two-Table Isolation**:
   - Settling `T1` leaves `T2` `DRAFT` and `CLOSING` unaffected.
