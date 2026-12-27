# M1C — Test & Verification Results

| Check | Command | Outcome |
|---|---|---|
| Typecheck | `pnpm typecheck` | **PASS** (all 7 packages) |
| Lint | `pnpm lint` | **PASS** (0 errors) |
| Production Builds | `pnpm build` | **PASS** (`contracts`, `api-client`, `ui`, `api`, `guest`, `operations`) |
| Unit & Component Tests | `pnpm test` | **PASS** (`api` 10/10, `guest` 1/1, `operations` 1/1) |
| PostgreSQL Integration & Security | `pnpm test:int` | **PASS** (`health.int` 3/3, `auth.int` 7/7 on `127.0.0.1:5435`) |
| Same-Origin Nginx + Playwright E2E | `python .../run_m1c_e2e.py` | **PASS** (`1/1` across login, reload, RBAC 403, logout, identity switch, mobile, guest isolation) |
| Remote CI | `.github/workflows/ci.yml` | **NOT RUN** (local-only commits) |
