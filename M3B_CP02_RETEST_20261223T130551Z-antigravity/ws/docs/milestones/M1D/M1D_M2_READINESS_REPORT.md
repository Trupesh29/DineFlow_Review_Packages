# M1D M2 Readiness Report

**Milestone:** M1D  
**Date:** December 13, 2026  

---

## 1. Foundation Readiness

- Monorepo structure, shared packages (`design-tokens`, `ui`, `contracts`, `api-client`), NestJS 12 modular monolith, Prisma 7 PostgreSQL migrations, Argon2id + DB-backed session authentication, RBAC + station/restaurant scope guards, Nginx same-origin routing, and Playwright E2E infrastructure are verified and frozen.

## 2. M2 Implementation Dependency Map

| M2 Capability | Foundation Dependencies Ready | Open Canonical Policy Gates (Require Approval Before M2) |
| --- | --- | --- |
| Physical Tables & Dining Sessions | `restaurants`, `RestaurantScopeGuard`, `AuthGuard` | **G03:** Static QR credential policy vs rotating/signed table token validation. |
| Guest Credential Access | `apps/guest` (`/guest/*`), Nginx `/guest/` & `/api/v1/` routing | **G03:** Guest session token format, lifetime, and table-join concurrency rules. |
| Menu Configuration & Customization | `packages/contracts`, `packages/ui`, `design-tokens` | None (blueprint `v0.2` Hybrid Hospitality Menu approved). |
| Order Placement & Kitchen Routing | `kitchen_stations`, `kitchen_staff_assignments`, `StationScopeGuard`, `realtime/socket-auth.ts` | **G05:** Order cancellation rules, abnormal visit handling, and outbox retry limits. |
| Demo Billing, Tax & Receipts | `Cashier` role & `/ops/cashier` workspace shell | **G04:** Exact demo tax/GST rate configuration, split-bill scope, and receipt format. |

## 3. Verdict

**M1D PASS — Engineering foundation verified; ready for M2 policy review.**
