# DineFlow — Demo Startup, Reset & Troubleshooting Guide

## Prerequisites

1. Docker running with PostgreSQL container `dineflow-postgres-test` listening on `127.0.0.1:5435`.
2. Workspace dependencies installed (`pnpm install`) and built (`pnpm build`).
3. Port `8080` free (or set `$env:M2G_DEMO_PORT = "8081"` if `8080` is occupied).

## Startup Sequence

```powershell
pnpm demo:ramanam:start
```

What happens automatically:
1. Provisions a unique ownership-marked disposable DB on port `5435` (`dineflow_verify_m2g_demo_*`).
2. Runs `prisma:migrate:deploy` and Ramanam dataset seed (`DINEFLOW_DATASET=ramanam`).
3. Splits kitchen station scope (`kitchen-dosa@ramanam.demo` → `Dosa`; `kitchen@ramanam.demo` → `Idli & Steaming`, `Main Kitchen`, `Beverages`).
4. Starts built NestJS API (`apps/api/dist/main.js`) with CORS configured for `127.0.0.1`, `localhost`, and the detected non-virtual LAN IPv4 (or `DINEFLOW_DEMO_ORIGIN`).
5. Starts ephemeral `nginx:alpine` container proxying `/`, `/guest`, `/ops`, `/api`, and `/socket.io/`.
6. Prints live Waiter/Kitchen/Cashier/Owner URLs and the dynamically seeded `tbl_*` QR links for `T1`–`T8`.

## Clean Reset Between Rehearsals

To reset cleanly to a fresh seeded Ramanam state:

```powershell
pnpm demo:ramanam:stop
pnpm demo:ramanam:start
```

## Troubleshooting

- **Port `8080` already in use:** Run `pnpm demo:ramanam:stop` in case a previous demo runtime is active, or override port via `$env:M2G_DEMO_PORT="8090"`.
- **LAN phone cannot reach QR URL:** Check Windows Defender Firewall inbound rule for the chosen HTTP port (`8080`) on your Wi-Fi network profile and ensure `$env:DINEFLOW_DEMO_ORIGIN` matches your machine's active Wi-Fi IPv4 address (avoiding VirtualBox/WSL virtual adapters).
- **`An interactive Ramanam demo is already recorded as active`:** Always run `pnpm demo:ramanam:stop` before starting another demo session so owned resources are disposed safely.
