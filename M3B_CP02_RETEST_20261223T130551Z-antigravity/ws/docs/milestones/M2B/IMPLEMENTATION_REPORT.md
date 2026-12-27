# M2B — Implementation Report

**Milestone:** `M2B — Dining Sessions & Guest Access`  
**Date:** December 13, 2026  
**Baseline Commits:** `5f98e23` (`B-R01`–`B-R07` refinements), `b93eb15` (M2B implementation), `6cd8282` (`test:int` serialization)  
**Preserved M1 Tag:** `m1-foundation-verified` (`6fea9d5e71eb1c3b348e765544a32836a7f35d9e`)

---

## 1. Implemented Entities & Endpoints
- **Prisma & Migration (`20261213140000_m2b_sessions_guest_credentials_bill`):** `DiningSession`, `WaiterAssignment`, `GuestBootstrap`, `GuestCredential`, `Bill` (minimum draft), `IdempotencyRecord`, `OperationalEvent`, `EventOutbox`, `AuditActorType.GUEST`.
- **Staff Endpoints:** `GET /api/v1/staff/floor`, `POST /api/v1/staff/sessions`, `GET /api/v1/staff/sessions/:id` (`sessions:open`); `POST /api/v1/staff/sessions/:id/approve-guest`, `POST /api/v1/staff/sessions/:id/replace-guest`, `POST /api/v1/staff/sessions/:id/revoke-guest` (`orders:confirm`).
- **Public & Guest Endpoints:** `GET /api/v1/guest/tables/:qrId`, `GET /api/v1/guest/menu` (`@Public()`); `POST /api/v1/guest/sessions/bootstrap`, `POST /api/v1/guest/sessions/replacement-request`, `POST /api/v1/guest/session/recover` (`@Public()` with bootstrap/CSRF); `GET /api/v1/guest/session` (`@GuestAuth('ANY_VALID')`); `POST /api/v1/guest/session/promote` (`@GuestAuth('PROVISIONAL')`).
- **Deferred to M2C:** `POST /guest/orders/initial`, `POST /guest/orders`, `POST /guest/orders/:id/withdraw`, first-order submission, and cart checkout.
