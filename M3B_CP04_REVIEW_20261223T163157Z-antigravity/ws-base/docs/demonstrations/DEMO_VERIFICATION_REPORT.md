# DineFlow — M2G Demo Verification & Operational Readiness Report

**Status:** Interactive demo scripts verified live (`pnpm demo:ramanam:start` and `pnpm demo:ramanam:stop`)  
**Runtime Architecture:** Isolated disposable PostgreSQL database (`127.0.0.1:5435`) + Built NestJS API + Nginx reverse proxy (`127.0.0.1:8080`)

---

## 1. Executed Demo Verification

- Started interactive demo runtime cleanly (`runId: 20261217T130852Z-3b19182b`, disposable DB `dineflow_verify_m2g_demo_20261217t130852z_3b1918`).
- Verified live HTTP readiness across proxy endpoints:
  - `/api/v1/health/ready` → `200 OK`
  - `/ops/` → `200 OK`
  - `/` → `200 OK`
  - Guest table QR & public menu endpoints (`tbl_*` seeded Ramanam QR IDs) → `200 OK`
- Verified LAN IPv4 discovery skips virtual adapter ranges (`192.168.56.*`, `VirtualBox`, `WSL`, `Hyper-V`) and advertises host LAN IPv4 alongside `127.0.0.1:8080`.
- Verified clean shutdown (`pnpm demo:ramanam:stop`): container removed, detached Node API terminated, cryptographic ownership marker verified before dropping disposable DB (`errors=0`), and runtime state file deleted.

## 2. Explicit Physical-Device Verification Boundary

- Automated HTTP, database, and Playwright browser checks (`T1`–`T8`, concurrent 8-table Master Simulation, and `320px`–`1920px` Responsive QA) executed end-to-end on localhost same-origin proxy (`127.0.0.1:8080`) with mobile viewports (`320px`, `390px`) simulated via Chromium.
- **Not tested in this run:** Physical handheld phone camera QR scan over external Wi-Fi LAN (`http://<LAN-IP>:8080`), which remains dependent on local Wi-Fi AP isolation and host OS firewall allowance on presentation day.
