# M2C — Ordering Engine & Staff POS Implementation Report

**Application Commit:** `1b89385066ba3657d7920797ce04fc2d3792edf9`  
**Milestone Baseline:** `70900c9` (`m2b-verified`, `m1-foundation-verified` preserved)  
**Main Demonstration Restaurant:** Ramanam — Authentic South Indian (`slug: ramanam`, `dineflow_ramanam` on PostgreSQL port `5434`)

---

## 1. Gate 0 — Ramanam Readiness Evidence

Before M2C implementation, Gate 0 verified:
- **Git HEAD:** `70900c9ecb2f6201d255bd8afe6ffef2e4c06a67` (`m1-foundation-verified`, `m2b-verified` intact).
- **Runtime Database:** `dineflow_ramanam` on `127.0.0.1:5434` (`Ramanam` · `ramanam` · `Authentic South Indian`).
- **Dataset Baseline:** `16` categories, `106` menu entries (`104` `FIXED`, `2` `PRICE_REQUIRED`), `9` modifier groups, `25` modifier options, `20` mapped dish photographs, `4` kitchen stations, `8` tables, `2` dining areas.
- **Pre-M2C Runtime Verification:** `pnpm verify:ramanam` run `20261213T193412Z-0a714649` (`ALL_BROWSER_CHECKS_PASSED`).

## 2. Database Migration & Persistence

- **Migration:** `apps/api/prisma/migrations/20261213190000_m2c_ordering_engine/migration.sql` (applied to `dineflow_ramanam` and verified on fresh & disposable databases).
- **Entities Introduced:** `Order`, `OrderItem`, `OrderItemModifier`, `KitchenTask`, `BillItem`.
- **Enums Introduced:** `OrderSource` (`QR`, `POS`), `OrderDecisionStatus` (`PENDING`, `ACCEPTED`, `REJECTED`, `WITHDRAWN`, `EXPIRED`), `KitchenTaskStatus` (`QUEUED`, `PREPARING`, `READY`, `CANCELLED`).
- **Constraints:** Same-restaurant composite foreign keys (`(id, restaurant_id)`), `orders_source_actor_chk`, bounded positive quantities (`1..50` DB check, `1..20` Zod), non-negative monetary checks, `@unique` `order_item_id` on `kitchen_tasks` and `bill_items`.

## 3. Implemented API Endpoints & Permissions

| Endpoint | Auth / Permission | Purpose |
|---|---|---|
| `POST /api/v1/guest/orders/quote` | `@Public()` | Authoritative quotation + 5% demo tax estimate |
| `POST /api/v1/guest/orders/initial` | `@Public()` (bootstrap + CSRF + origin + rate limit) | Atomic `PENDING` order + `PROVISIONAL` credential |
| `POST /api/v1/guest/orders` | `@GuestAuth('APPROVED')` | Additional `PENDING` QR order |
| `GET /api/v1/guest/orders` | `@GuestAuth('ANY_VALID')` | Scoped order history (`PROVISIONAL`: own pending only; `APPROVED`: session history) |
| `POST /api/v1/guest/orders/:id/withdraw` | `@GuestAuth('ANY_VALID')` | Withdraw own `PENDING` order |
| `GET /api/v1/staff/menu` | `orders:confirm` | Active restaurant menu + tax policy for Staff POS |
| `POST /api/v1/staff/sessions/:id/pos-quote` | `orders:confirm` | Authoritative Staff POS quotation |
| `GET /api/v1/staff/orders` | `orders:confirm` | Pending inbox + session order history |
| `GET /api/v1/staff/orders/:id` | `orders:confirm` | Order detail |
| `POST /api/v1/staff/orders/:id/accept` | `orders:confirm` | Atomic acceptance + `KitchenTask(QUEUED)` + `BillItem` + draft `Bill` update |
| `POST /api/v1/staff/orders/:id/reject` | `orders:confirm` | Reject `PENDING` order with reason |
| `POST /api/v1/staff/sessions/:id/pos-orders` | `orders:confirm` | Staff POS atomic create-and-accept |

## 4. Scope Boundaries Respected

No M2D+ functionality (`PREPARING`/`READY` transitions, serving confirmation, service requests, Socket.IO gateway broadcast, checkout/finalization, payments, receipts, post-acceptance cancellations, or analytics) was implemented.
