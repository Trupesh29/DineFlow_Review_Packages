# DineFlow — M2A Implementation Readiness Checklist

**Phase:** `M2A — Restaurant Domain Foundation` (Target: Dec 15–16, 2026)  
**Precondition:** Owner sign-off on M2 documentation package. Do not start until authorized.

---

## 1. Database & Prisma (`apps/api/prisma/`)
- [ ] Extend `Restaurant` with `demoCgstBps` (`250`), `demoSgstBps` (`250`), `taxPolicyLabel`.
- [ ] Add `@@unique([id, restaurantId])` on `User` and `KitchenStation`.
- [ ] Close **F-03**: Add `restaurantId` and composite FKs `(userId, restaurantId)` and `(stationId, restaurantId)` on `KitchenStaffAssignment`; backfill in migration from `kitchen_stations.restaurant_id`.
- [ ] Add M2A models: `DiningArea`, `RestaurantTable`, `MenuCategory`, `MenuItem`, `MenuVariant`, `ModifierGroup`, `ModifierOption` with all `CHECK` and composite FK constraints.
- [ ] Create additive migration `m2a_restaurant_menu_tables_f03` (never touch M1 migrations).
- [x] Extend `apps/api/src/database/seed.ts` for Ramanam (2 areas, 8 tables `T1`–`T8`, 4 stations `Dosa`/`Idli & Steaming`/`Main Kitchen`/`Beverages`, 16 categories, 106 menu items, modifier groups/options).

## 2. Shared Contracts (`packages/contracts/`)
- [ ] Add Zod DTOs for `RestaurantConfig`, `DiningArea`, `RestaurantTable`, `KitchenStation`, `MenuCategory`, `MenuItem`, `MenuVariant`, `ModifierGroup`, `ModifierOption`.
- [ ] Add new M2 permission constants to `auth.constants.ts` / `@dineflow/contracts` (or prepare `M2A` permissions: `tables:mark_clean` etc.).

## 3. Backend Modules (`apps/api/src/modules/`)
- [ ] Create `RestaurantModule` (`modules/restaurant/`): CRUD for areas, tables, QR rotation, stations, and `PUT /admin/users/:id/stations` (`F-03` transactional check).
- [ ] Create `MenuModule` (`modules/menu/`): CRUD for categories, items, variants, modifiers, station routing validation, and `POST /admin/menu/items/:id/availability`.
- [ ] Register controllers with explicit `@RequirePermissions('admin:manage')` (or `kitchen:operate` for availability) so M1 `DiscoveryService` passes.

## 4. Frontend (`apps/operations/src/workspaces/owner/`)
- [ ] Add minimal Owner configuration views mapped to `E12`–`E16` (`Tables & QR`, `Stations & Staff`, `Menu Catalog`) using `--df-*` tokens and `@dineflow/api-client`.

## 5. M2A Verification Exit Gate
- [ ] `pnpm --filter @dineflow/contracts build` + `pnpm --filter @dineflow/api prisma:generate` pass.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm build` pass.
- [ ] Unit + PostgreSQL integration tests pass (including `F-03` cross-restaurant rejection test).
- [ ] `pnpm verify:m1` passes with zero regressions.
