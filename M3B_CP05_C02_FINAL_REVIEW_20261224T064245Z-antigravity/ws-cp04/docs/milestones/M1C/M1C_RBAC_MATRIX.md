# M1C — RBAC & Resource-Scope Matrix

Global `StaffAuthGuard` + `PermissionsGuard` deny access by default (`@Public()` only on `/health/live`, `/health/ready`, `/auth/login`).

| Role | Permissions | Home Route | Station Scope |
|---|---|---|---|
| `WAITER` | `sessions:open`, `orders:confirm` | `/waiter` | — |
| `KITCHEN` | `kitchen:read`, `kitchen:operate` | `/kitchen` | Assigned `KitchenStaffAssignment` stations only (`403 STATION_FORBIDDEN` otherwise) |
| `CASHIER` | `billing:read`, `billing:settle` | `/cashier` | — |
| `MANAGER` | `sessions:open`, `orders:confirm`, `kitchen:read`, `kitchen:all_stations`, `billing:read`, `billing:settle`, `analytics:read` | `/owner` | All restaurant stations |
| `OWNER` | All Manager permissions + `admin:manage` | `/owner` | All restaurant stations |

**Future M2+ Integration:** Order, table, kitchen, and billing controllers will apply `@RequirePermissions(...)` plus `restaurantId === staff.restaurantId` and `KitchenStaffAssignment` checks inside transactions.
