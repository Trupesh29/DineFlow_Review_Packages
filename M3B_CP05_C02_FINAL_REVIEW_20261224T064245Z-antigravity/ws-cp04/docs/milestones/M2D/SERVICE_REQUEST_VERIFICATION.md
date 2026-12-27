# M2D — Service Request & BILL Handoff Verification

## 1. Guest & Staff Lifecycle (`m2d.int.test.ts`, `m2d-operations.spec.ts`)

- `PROVISIONAL` guests cannot access `/api/v1/guest/service-requests`.
- `APPROVED` guest `POST /api/v1/guest/service-requests` (`WATER`) created `OPEN` request (`201`) with `Idempotency-Key`.
- Duplicate `WATER` request while `OPEN` rejected (`409 DUPLICATE_REQUEST`), backed by partial unique index `one_outstanding_service_request_per_type`.
- Staff `POST /api/v1/service/requests/:id/acknowledge` transitioned `OPEN -> ACKNOWLEDGED`.
- Concurrent `complete` vs `dismiss` (`Promise.all`) resolved deterministically: 1 succeeded (`200`), 1 rejected (`409`).

## 2. BILL Checkout Initiation Boundary

- Guest `BILL` request atomically created `ServiceRequest(requestType='BILL', status='OPEN')` and transitioned `DiningSession` from `OPEN` to `CLOSING` with `checkoutStartedAt` set.
- Subsequent `POST /api/v1/guest/orders` while `CLOSING` rejected (`409 SESSION_NOT_OPEN`).
- `Bill` remained `DRAFT` with unchanged totals (`44100` paise in `m2d.int.test.ts`; `74550` paise in `m2d-operations.spec.ts`); no payment, receipt, or `BillRevision` was created (deferred to M2E).
