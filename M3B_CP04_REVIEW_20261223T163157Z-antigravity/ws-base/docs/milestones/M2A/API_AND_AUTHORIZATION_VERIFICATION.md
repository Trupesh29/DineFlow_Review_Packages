# M2A — API & Authorization Verification

## 1. Implemented Endpoints
- **Restaurant & Admin (`admin:manage`):** `GET /api/v1/admin/config`, `PATCH /api/v1/admin/settings/tax`, `POST/PATCH /api/v1/admin/dining-areas[/:id]`, `POST/PATCH /api/v1/admin/tables[/:id]`, `POST /api/v1/admin/tables/:id/rotate-qr`, `POST/PATCH /api/v1/admin/stations[/:id]`, `PUT /api/v1/admin/users/:id/stations`.
- **Menu Admin (`admin:manage`):** `GET /api/v1/admin/menu`, `POST/PATCH /api/v1/admin/menu/categories[/:id]`, `POST/PATCH /api/v1/admin/menu/items[/:id]`, `POST /api/v1/admin/menu/items/:id/variants`, `PATCH /api/v1/admin/menu/variants/:id`, `POST /api/v1/admin/menu/items/:id/modifier-groups`, `POST /api/v1/admin/menu/items/:id/availability`.
- **Kitchen Scoped Availability (`kitchen:operate`):** `POST /api/v1/kitchen/menu/items/:id/availability` (station-scoped).

## 2. Permission & Security Verification (`m2a.int.test.ts`)
- Waiter denied `GET /api/v1/admin/config` (`403`).
- Kitchen user denied `PATCH /api/v1/admin/menu/items/:id` price update (`403`).
- Kitchen user permitted to toggle availability on assigned `Tandoor` item (`200`), denied on unassigned `Beverages` item (`403`).
- QR rotation increments `version` and generates new `tbl_*` opaque identifier.
- Menu price update atomically increments `pricingVersion` and records `AuditLog`.
- BigInt monetary values serialized as validated decimal strings (`"28000"`).
