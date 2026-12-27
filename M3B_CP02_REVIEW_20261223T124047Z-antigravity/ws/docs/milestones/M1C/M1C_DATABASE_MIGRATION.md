# M1C — Database Migration & Demo Seed

- **Migration:** `20261212184924_m1c_identity_rbac_sessions` (preserves M1B `20261212183405_m1b_foundation_init`).
- **Applied to:** `dineflow_dev` (`127.0.0.1:5434`) and `dineflow_test` (`127.0.0.1:5435`). M1A DB (`5433`) untouched.
- **Entities:** `restaurants`, `roles`, `permissions`, `role_permissions`, `users`, `user_roles`, `kitchen_stations`, `kitchen_staff_assignments`, `staff_sessions`, `audit_logs`.
- **Demo Seed (`apps/api/src/database/seed.ts`):** Refuses `NODE_ENV=production`. Seeds **Saffron House** (`INR`, `Asia/Kolkata`), `Tandoor` & `Beverages` stations, and 5 accounts (`waiter@saffronhouse.demo`, `kitchen@saffronhouse.demo` → `Tandoor`, `cashier@saffronhouse.demo`, `manager@saffronhouse.demo`, `owner@saffronhouse.demo`) using `DEMO_STAFF_PASSWORD` (dev fallback `DineFlowDemo!2026`).
