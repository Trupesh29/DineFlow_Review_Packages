# Demonstration Setup & Dataset Selection

## Dataset Selection (`DINEFLOW_DATASET`)

- **`ramanam` (default for CLI seed):** Loads `Ramanam — Authentic South Indian` (`slug: ramanam`, 16 categories, 106 items, 4 stations, 8 tables, `*@ramanam.demo`).
- **`ramanam` (only supported dataset):** Loads **Ramanam — Authentic South Indian** (`slug: ramanam`, `*@ramanam.demo`) across development, demonstrations, and automated verification. Any other `DINEFLOW_DATASET` value fails explicitly.

## Safe Seeding Commands (Local Development)

```powershell
# Activate Ramanam demonstration data in an approved local/disposable database
$env:DEMO_SEED_ENABLED = "true"
$env:DEMO_STAFF_PASSWORD = "<your-dev-password>"
$env:DINEFLOW_DATASET = "ramanam"
$env:DATABASE_URL = "postgresql://dineflow:dineflow@127.0.0.1:5434/dineflow_dev?schema=public"
pnpm --filter @dineflow/api prisma:seed
```

- Repeated runs are idempotent: existing restaurant settings, manual price edits, rotated QR codes, and password hashes are preserved.
- Seeding Ramanam into `dineflow_ramanam` (or disposable test DBs) uses `@ramanam.demo` staff accounts and does not alter unrelated historical database records.
- Never run `DEMO_SEED_ENABLED=true` in `NODE_ENV=production`.
