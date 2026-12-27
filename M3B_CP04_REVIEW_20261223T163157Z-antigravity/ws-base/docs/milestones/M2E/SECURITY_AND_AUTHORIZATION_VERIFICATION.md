# Security & Authorization Verification

- **Staff RBAC (`@RequirePermissions` + `@StaffAuth()`)**:
  - `GET /api/v1/billing/bills`, `GET /api/v1/billing/bills/:id`, `GET /api/v1/billing/receipts/:id`: require `billing:read` (Cashier, Manager, Owner). Waiter and Kitchen receive `403`.
  - `POST /api/v1/billing/sessions/:id/begin-checkout`, `POST /api/v1/billing/bills/:id/finalize`: require `billing:finalize`.
  - `POST /api/v1/billing/bills/:id/settle`: requires `billing:settle`.
  - Verified in `auth.unit.test.ts` (`11/11`, controller route auto-discovery) and `m2e.int.test.ts`.
- **Guest Authorization (`@GuestAuth()` + `ACTIVE` / `APPROVED` credential boundary)**:
  - `GET /api/v1/guest/bill` and `GET /api/v1/guest/receipt` require a valid `APPROVED` guest credential and scope strictly to the caller's `sessionId` and `restaurantId`.
  - `PROVISIONAL` guests receive `403`; cross-session/cross-restaurant billing access is rejected (`404`/`403`).
- **M2D-A01 Boundary Preserved**:
  - Generic waiter completion/dismissal of `BILL` service requests remains blocked (`403`); only `begin-checkout` resolves `BILL` requests.
- **CSRF & Idempotency**:
  - All state-changing staff endpoints enforce CSRF validation and `Idempotency-Key` semantics.
