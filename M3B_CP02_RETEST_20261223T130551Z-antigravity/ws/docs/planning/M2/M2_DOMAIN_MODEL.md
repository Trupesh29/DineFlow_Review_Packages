# DineFlow — M2 Domain Model & Bounded Contexts

---

## 1. Modular Monolith Organization (`apps/api/src/modules/`)

Extending the M1 foundation (`auth`, `health`, `operations`), M2 organizes backend domain logic into cohesive modules inside the single NestJS process without circular dependencies:

| Module | Directory | Owns | Consumes (via NestJS DI) |
| --- | --- | --- | --- |
| **Auth** *(M1)* | `modules/auth` | Staff sessions, RBAC, CSRF, `AuditLog` writer | `DatabaseModule` |
| **Restaurant** *(M2A)* | `modules/restaurant` | `Restaurant`, `DiningArea`, `RestaurantTable`, `KitchenStation`, station assignments (`F-03`), tax/operating settings | `AuthModule` |
| **Menu** *(M2A)* | `modules/menu` | `MenuCategory`, `MenuItem`, `MenuVariant`, `ModifierGroup`, `ModifierOption`, availability & quotation calculator | `RestaurantModule` |
| **Sessions** *(M2B)* | `modules/sessions` | `DiningSession`, `WaiterAssignment`, `GuestCredential`, physical table status transitions, promotion exchange | `RestaurantModule`, `AuthModule` |
| **Orders** *(M2C)* | `modules/orders` | `Order` submissions, `OrderItem` snapshots, `OrderItemModifier` snapshots, guest/POS order intake, accept/reject/cancel | `SessionsModule`, `MenuModule`, `KitchenModule` (write port), `BillingModule` (write port) |
| **Kitchen** *(M2D)* | `modules/kitchen` | `KitchenTask` lifecycle, station-scoped queue queries, blocked-prep reporting | `RestaurantModule` |
| **Service** *(M2D)* | `modules/service` | `ServiceRequest` lifecycle (`WATER`/`NAPKINS`/`ASSISTANCE`/`BILL`), waiter serving confirmation (`servedAt`/`servedById`) | `SessionsModule`, `KitchenModule` |
| **Billing** *(M2E–F)* | `modules/billing` | `Bill`, `BillItem`, `BillAdjustment`, `BillRevision`, `Payment`, `Receipt`, `ExceptionRecord`, integer paise & tax calculator | `SessionsModule` |
| **Realtime & Outbox** *(M2D)* | `realtime/` & `modules/outbox` | `OperationalEvent`, `EventOutbox`, leased outbox dispatcher, Socket.IO gateway & room authorization | `AuthModule`, `SessionsModule`, `RestaurantModule` |

> **Cross-Domain Rule:** Transactional workflows (e.g., `acceptOrder`, `beginCheckout`, `closeSession`) execute inside a single `PrismaService.$transaction` passing the `Prisma.TransactionClient` (`tx`) across domain service methods—never via internal HTTP calls and never via asynchronous events for consistency-critical writes.

---

## 2. Financial & Reporting Semantics (`G04-REQ-13`)

Every read model, API DTO, and UI label must preserve these exact distinct definitions:

1. **Accepted Order Value:** Sum of `acceptedLineAmountMinor` across all accepted `OrderItem`s (before adjustments/waivers).
2. **Adjusted Food Subtotal (`S`):** `Accepted Order Value` minus approved `BillAdjustment` credits (`>= 0`).
3. **Demonstration Tax:** `CGST + SGST` calculated once at the consolidated bill level on `S` using half-up rounding (`250 bps + 250 bps = 5%` initial Ramanam demonstration policy). Explicitly non-fiscal.
4. **Finalized Bill Value:** `S + CGST + SGST` frozen on the active `BillRevision`.
5. **Actual Collected Amount:** Sum of `Payment.amountMinor` where `Payment.status = 'EFFECTIVE'` (never includes `cashTenderMinor`, never includes `REVERSED` payments, never includes unpaid bills).
6. **Outstanding Amount:** `Finalized Bill Value` (or current `Payable`) minus `Actual Collected Amount` for `FINALIZED` / `PAYMENT_REVERSED` / `UNPAID_EXCEPTION` bills.
7. **Reversed Settlement:** A historical `Payment` transitioned from `EFFECTIVE` to `REVERSED` under G05; its original record and `Receipt` remain preserved and excluded from `Actual Collected Amount`.
8. **No-Charge Visits:** Closed sessions with `closureOutcome = 'NO_CHARGE'` (abandoned before accepted orders or validly adjusted to `0`). Counted separately; never recorded as a `₹0` payment.
9. **No Profit Claims:** DineFlow M2 tracks revenue/collections only; ingredient costs and profit are out of scope.
