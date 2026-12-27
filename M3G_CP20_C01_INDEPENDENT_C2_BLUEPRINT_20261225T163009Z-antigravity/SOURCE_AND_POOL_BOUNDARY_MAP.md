# Source and Pool Boundary Map

## Exact `FOR UPDATE` Count in `F:\DineFlow\apps\api\src` (Non-test, Non-generated)
*(Author estimate was "~34 places lock a visit"; actual total `FOR UPDATE` occurrences across all tables is **56** in production code + 1 in `race-harness.ts`.)*

| File | `FOR UPDATE` Count | Domain |
|---|---:|---|
| `modules/billing/billing.service.ts` | 16 | Bill finalization, checkout, settlement, reversal, adjustment, receipt |
| `modules/sessions/sessions.service.ts` | 9 | Visit open, claim, release, replacement, close, turnover |
| `modules/kitchen/kitchen.service.ts` | 6 | Kitchen task start, ready, bump, availability |
| `modules/orders/orders.service.ts` | 6 | Guest & POS order creation, pending-order cap check |
| `modules/service/service.service.ts` | 6 | Service requests create, acknowledge, complete, reassign, cancel |
| `modules/menu/menu.service.ts` | 5 | Menu availability / pricing updates |
| `modules/orders/order-acceptance.service.ts` | 3 | Waiter accept / reject pending orders |
| `modules/restaurant/restaurant.service.ts` | 3 | QR rotation / table updates |
| `modules/orders/pending-order.ts` | 1 | Pending order helper |
| `modules/outbox/outbox.dispatcher.ts` | 1 | Outbox dispatch claim |
| **Total (production)** | **56** | — |

## Auth Guard Admission Boundary (`apps/api/src/modules/auth/guards/auth.guards.ts`)
- **`GuestAuthGuard` (lines 204–321):**
  - Reads `req.headers.cookie` → `cookies[GUEST_SESSION_COOKIE]` (**zero DB**).
  - Computes `tokenHash = this.authService.hashToken(rawToken)` (**zero DB** — pure SHA-256).
  - **First DB call** is line 240: `this.prisma.guestCredential.findUnique({ where: { tokenHash }, include: { session: true } })`.
  - **Ideal C2-a insertion point:** Immediately after computing `tokenHash` and confirming `MUTATING_METHODS.has(req.method.toUpperCase())` (and origin check), **before** line 240!
- **`StaffAuthGuard` (lines 103–175):**
  - Reads `req.headers.cookie` → `cookies[STAFF_SESSION_COOKIE]` (**zero DB**).
  - **First DB call** is line 145: `this.authService.validateSessionToken(rawToken)`.
  - **Ideal C2-a+S insertion point:** Immediately after extracting `rawToken` and hashing it (`this.authService.hashToken(rawToken)`), confirming `MUTATING_METHODS.has(req.method.toUpperCase())` (and origin check), **before** line 145!

## Pool Configuration (`apps/api/src/database/prisma.service.ts`)
- Current baseline: `new pg.Pool({ connectionString, connectionTimeoutMillis: 3000 })` (default `max: 10`).
- Conditional C1 patch: adds `lock_timeout: 2000`.
- Prisma `$transaction` options: `maxWait: 10_000`, `timeout: 15_000`.
- External watcher/CLI/migrations: separate connections, unaffected by API `pg.Pool` `lock_timeout`.
