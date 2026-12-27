# M1A — Environment Audit

Date: 2026-12-12 | Host: Windows (native Node/pnpm) + Docker Desktop (WSL 2 Linux backend) | Location: `F:\DineFlow\engineering\spikes\m1a`

## Tooling & Runtime Status

| Item | Status | Observed Output / Version | Path / Notes |
|---|---|---|---|
| Git | PASS | `git version 2.53.0.windows.3` | `C:\Program Files\Git\cmd\git.exe` |
| Node.js | PASS | `v24.13.1` | `C:\Program Files\nodejs\node.exe` (single installation; `24.24.0` LTS Dec 9 2026 security release noted for M1B/Docker) |
| npm | PASS | `11.8.0` | `C:\Program Files\nodejs\npm.cmd` |
| pnpm | PASS (installed) | `11.29.1` | Installed via `npm.cmd install -g pnpm@11.29.1` (`C:\Users\trupe\AppData\Roaming\npm\pnpm.cmd`) |
| Docker Desktop | PASS | `Docker version 29.5.3, build d1c06ef` | Linux daemon running |
| Docker Compose | PASS | `Docker Compose version v5.1.4` | Compose v2+ compatible |
| WSL 2 | PASS | Default `Ubuntu` (v2); `docker-desktop` Running (v2) | Verified via `wsl --status` & `wsl --list --verbose` |
| Disk Space | PASS | `C:\` 22.76 GB free; `F:\` 53.11 GB free | Verified via `Get-Volume` |
| Ports | PASS (with note) | `3000`, `5174`, `5433` free; **`5173` occupied** | External `relay` app bound to `0.0.0.0:5173` / `[::1]:5173`; spike preview used `5175` for Guest |
| Existing Containers | PRESERVED | `healthlens_postgres`, `datavision-*` untouched | Isolated Compose project `dineflow-m1a-spike` on `127.0.0.1:5433` |
