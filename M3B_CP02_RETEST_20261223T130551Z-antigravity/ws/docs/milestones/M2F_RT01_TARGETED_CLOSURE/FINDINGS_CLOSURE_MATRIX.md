# Findings Closure Matrix

| Finding ID | Prior Phase 3 Status | Current Disposition | Closure Evidence & Source References |
|---|---|---|---|
| **RT-01** | `REPRODUCED` (Material Security Regression) | **CLOSED** | Coordinated pending handshakes + monotonic sequence fences + pre/post-join authoritative DB rechecks in `realtime-revocation.service.ts`, `realtime.gateway.ts`, `socket-auth.ts`; 4 deterministic integration tests passing in `apps/api/src/realtime/tests/realtime-auth-revocation.int.test.ts` |
| **F01** | `PARTIAL` (Required Verification Gap) | **CLOSED** | Complete sorted scoped row snapshots across all 17 entity/audit/outbox scopes + realtime positive controls for both `request-first` and `closure-first` `FOR UPDATE` queue orderings in `apps/api/src/modules/billing/tests/m2f.int.test.ts` |
| **F02** | `PARTIAL` (Required Verification Gap) | **CLOSED** | Pure rollback full-row equality comparison around `BEFORE INSERT ON exception_records` trigger failure, positive-control `service.completed` / `service.requested` events before & after fault, and `session.closed` / `table.updated` retry delivery in `m2f.int.test.ts` |
| **A10** | `PARTIAL` (Required Verification Gap) | **CLOSED** | In-flight epoch guard (`guestPrivacy.ts`), `pageshow`/`visibilitychange` revalidation, `320px` overflow fix, plus extended `A10 Extended` E2E test (`m2f-exceptions-recovery-closure.spec.ts`) proving settled receipt + orders + service requests + bill + cart wipe, live `#root` React Query cache inspection, stale `GET` guard, forced WS reconnect rejection, `goBack`/`goForward`, `401` REST denials, and Family B isolation |
| **F03** | Preserved Conditional Deferral | **PRESERVED (No Regression)** | Unchanged waitlist/waiter held-GET reconciliation behavior verified |
| **F04** | Closed Within Prior Scope | **CLOSED / VERIFIED** | Two-workspace F04 browser E2E passed (`m2f-exceptions-recovery-closure.spec.ts` Test 2) |
| **F05** | Closed Within Prior Scope | **CLOSED / VERIFIED** | Cryptographic DB ownership marker & cleanup verified across `harness-safety.test.mjs` (13/13), `verify-m1`, `run-int-tests`, `run-int-tests-altorder`, `verify-m2*` |
| **M2G** | Not Started | **NOT STARTED** | No M2G code or schema added |
