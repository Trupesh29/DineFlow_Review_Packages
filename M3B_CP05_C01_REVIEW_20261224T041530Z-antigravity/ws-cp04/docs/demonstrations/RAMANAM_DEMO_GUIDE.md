# DineFlow — Ramanam Interactive Demonstration Guide

**Platform:** DineFlow  
**Demonstration Restaurant:** Ramanam — Authentic South Indian (`slug: ramanam`)  
**Dataset Baseline:** 16 menu categories, 106 menu entries (104 fixed-price, 2 `PRICE_REQUIRED`), 9 modifier groups (25 options), 20 source-mapped dish photographs, 4 kitchen stations (`Dosa`, `Idli & Steaming`, `Main Kitchen`, `Beverages`), 8 tables across 2 dining areas (`T1`–`T5` Main Hall, `T6`–`T8` Courtyard).

---

## 1. Environment Safety Guarantees

- `pnpm demo:ramanam:start` provisions an isolated, ownership-marked disposable PostgreSQL database on `127.0.0.1:5435` (`dineflow_verify_m2g_demo_<suffix>`), applies Prisma migrations, seeds the Ramanam dataset, binds a secondary Dosa-only kitchen staff account (`kitchen-dosa@ramanam.demo`) alongside primary station accounts, starts the built API (`apps/api/dist/main.js`), and launches an ephemeral Nginx same-origin reverse proxy on `http://127.0.0.1:8080`.
- Protected persistent databases (`dineflow_ramanam`, `dineflow_dev`, `dineflow_test`, `dineflow_m1a_spike`) are **never** mutated by demo sessions.
- `pnpm demo:ramanam:stop` verifies the cryptographic SHA-256 database-resident ownership marker before dropping the demo database, stops the API process, removes the ephemeral Nginx container, and clears `.verification-cache/m2g-demo-state.json`.

## 2. Quick Start & Clean Shutdown

```powershell
# Build apps if source changed
pnpm build

# Start interactive Ramanam demo environment
pnpm demo:ramanam:start

# Shut down cleanly and destroy disposable demo DB/container
pnpm demo:ramanam:stop
```

To expose table QR URLs on a specific LAN address for mobile demonstrations on local Wi-Fi:

```powershell
$env:DINEFLOW_DEMO_ORIGIN = "http://<HOST-LAN-IP>:8080"
pnpm demo:ramanam:start
```

## 3. Portals & Navigation

| Portal | URL | Purpose |
|---|---|---|
| Guest Public Landing | `http://127.0.0.1:8080/` | Restaurant landing & menu overview |
| Guest Table QR Route | `http://127.0.0.1:8080/guest/table/<qrIdentifier>` | Table menu, cart submission, order tracking, service requests & bill |
| Operations Login | `http://127.0.0.1:8080/ops/login` | Unified staff authentication entry point |
| Waiter Workspace | `/ops/waiter` | Live floor, QR Inbox, Staff POS, Serving queue & Service Requests |
| Kitchen Display | `/ops/kitchen` | Station-scoped ticket queue (`QUEUED` → `PREPARING` → `READY`, Block/Unblock) |
| Cashier Workspace | `/ops/cashier` | Checkout command center, Finalization, Cash/UPI/Card settlement & Receipts |
| Owner / Manager Hub | `/ops/owner` | Tables & QR, Menu catalog, Stations & Staff, Audit, and Billing exceptions |
