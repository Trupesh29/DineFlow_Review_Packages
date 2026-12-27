# 02 — Unpaid Closure Correction (F01 / A04)

- **Change:** `apps/api/src/modules/sessions/sessions.service.ts` (`closeSession`, `UNPAID_EXCEPTION` branch) now checks `activeServiceRequests > 0` alongside `pendingOrders > 0 || activeTasks > 0` under `restaurant_tables` -> `dining_sessions` -> `bills` `FOR UPDATE` row locks.
- **Serialization:** `ServiceService.createGuestRequest` locks `dining_sessions` `FOR UPDATE` first and rejects `CLOSED` sessions / revoked credentials, preventing any `OPEN` or `ACKNOWLEDGED` request from surviving a successful `UNPAID_EXCEPTION` closure.
- **Verification:** `apps/api/src/modules/billing/tests/m2f.int.test.ts` (`F01 & F02`) proves `OPEN WATER` and `ACKNOWLEDGED WATER` both return `409 OPEN_OPERATIONS_REMAIN` with unchanged `DiningSession` status/version, and concurrent `NAPKINS` request vs `UNPAID_EXCEPTION` closure never leaves an open request on a closed visit.
