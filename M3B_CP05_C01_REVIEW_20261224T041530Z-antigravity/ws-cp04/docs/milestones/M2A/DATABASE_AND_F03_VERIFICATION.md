# M2A — Database & F-03 Verification

**Migration:** `20261213121000_m2a_restaurant_menu_tables_f03` (additive; M1 migrations untouched).

## 1. F-03 Closure Evidence
1. **Pre-backfill inspection:** Queried `kitchen_staff_assignments` in both `dineflow_dev` (5434) and `dineflow_test` (5435); 1 valid same-restaurant row in each.
2. **Migration guard:** `DO $$ ... RAISE EXCEPTION` aborts migration if any `user.restaurant_id <> station.restaurant_id` exists.
3. **Composite FKs:** Added `@@unique([id, restaurantId])` on `User` and `KitchenStation`; added `restaurant_id NOT NULL` and composite FKs `(user_id, restaurant_id)` → `users(id, restaurant_id)` and `(station_id, restaurant_id)` → `kitchen_stations(id, restaurant_id)` on `kitchen_staff_assignments`.
4. **Verified Tests (`m2a.int.test.ts`):**
   - Service-level `PUT /api/v1/admin/users/:id/stations` with cross-restaurant station rejected (`404`).
   - Direct SQL `INSERT INTO kitchen_staff_assignments` with cross-restaurant `station_id` rejected by PostgreSQL FK constraint.

## 2. Same-Restaurant & Domain Constraints Verified
- `RestaurantTable` → `DiningArea(id, restaurantId)` composite FK + `CHECK (capacity > 0)` (verified `capacity = 0` rejected by DB).
- `MenuItem` → `MenuCategory(id, restaurantId)` and `KitchenStation(id, restaurantId)` composite FKs + `CHECK (base_price_minor >= 0)` (verified `-1` rejected by DB).
- `MenuVariant` (`price_minor >= 0`), `ModifierGroup` (`min_select >= 0 AND max_select >= min_select`), `ModifierOption` (`price_delta_minor >= 0`).
- **Demo Seed (`seed.ts`):** Verified idempotent double-seed in `dineflow_test` (`>= 2` areas, `>= 8` tables, `>= 3` stations, `>= 10` menu items) and seeded `dineflow_dev`.
