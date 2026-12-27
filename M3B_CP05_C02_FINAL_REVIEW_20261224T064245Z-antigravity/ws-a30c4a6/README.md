# DineFlow

DineFlow is a sixth-semester SGP restaurant operating platform built as a domain-oriented modular monolith with two independent React applications (`apps/guest` and `apps/operations`), a NestJS + Prisma + PostgreSQL backend (`apps/api`), and shared workspace packages (`packages/*`).

## Project Status

- **M0 (Planning & Design):** Completed
- **M1 (Engineering Foundation, `M1A`–`M1D`):** Completed and independently verified (`M1 VERIFIED — FOUNDATION READY`, tag `m1-foundation-verified` at `6fea9d5e71eb1c3b348e765544a32836a7f35d9e`; see [M1_FOUNDATION_FREEZE.md](docs/milestones/M1_FINAL_ACCEPTANCE/M1_FOUNDATION_FREEZE.md))
- **Repository Architecture:** Approved
- **M2H and consolidated M2:** Independently accepted and locally frozen on application/test candidate `a781987bf0d9f4871066c6e7a63ba2244891cc6d` (tree `073a7a579953442a29c322191efa550532a17cc6`); local annotated tags `m2h-verified` and `m2-verified` target that candidate. See the [M2H and M2 freeze decision](docs/milestones/M2H/M2H_FOUNDATION_FREEZE.md). The subsequent documentation-only freeze commit is distinct from the accepted application identity. Physical phone/LAN rehearsal `M2-UX-02` remains `MANUAL_PENDING` and nonmandatory for software freeze; `G05-REQ-11` is an approved M4 deferral.

See [R03_FOUNDATION_FREEZE.md](docs/milestones/R03_INTEGRATED_REVIEW/R03_FOUNDATION_FREEZE.md) for the acceptance checkpoint, retained verification evidence, operating instructions, and documented limitations.

---

## Architecture

- **Backend (`apps/api`):** NestJS 12 modular monolith (ESM, TypeScript 6, Prisma 7 with `@prisma/adapter-pg`, Argon2id password hashing, opaque SHA-256 hashed DB sessions, session-bound CSRF, RBAC + station/restaurant scope guards, Socket.IO foundation).
- **Guest Frontend (`apps/guest`):** React 19 + Vite 8 + Tailwind CSS 4 + TanStack Query 5 (`/` public route + `/guest/*` customer routes).
- **Operations Frontend (`apps/operations`):** React 19 + Vite 8 + Tailwind CSS 4 + TanStack Query 5 (`/ops/*` staff sign-in and role-specific workspaces for Waiter, Kitchen, Cashier, and Owner/Manager).
- **Shared Packages (`packages/`):** `design-tokens`, `ui`, `contracts`, `api-client`.
- **Visual Direction:** Modern Hospitality (`docs/design/frontend-handoff/`).

---

## Repository Structure

```text
F:\DineFlow\
├── apps/
│   ├── api/                 # NestJS modular monolith + Prisma schema & migrations
│   ├── guest/               # Guest & public frontend
│   └── operations/          # Staff operations frontend
├── packages/
│   ├── api-client/          # Typed HTTP client & CSRF/error handling
│   ├── contracts/           # Shared TypeScript contracts
│   ├── design-tokens/       # Canonical --df-* CSS tokens
│   └── ui/                  # Shared accessible UI primitives
├── infrastructure/          # Local Nginx reverse proxy & infra configs
├── engineering/             # Isolated M1A compatibility spike
├── docs/                    # Canonical blueprint (v0.2), design handoff, milestones
├── scripts/                 # Reusable engineering & verification scripts
├── tests/e2e/               # Playwright end-to-end tests
├── compose.yaml             # Local PostgreSQL dev (5434) & test (5435) containers
└── package.json             # Root workspace scripts
```

---

## Prerequisites

- **Node.js:** `24.13.1` or `24.24.0` LTS (`>=24.13.1 <25`, see `.nvmrc` / `.node-version`)
- **pnpm:** `11.29.1` (`packageManager` pinned in `package.json`)
- **Docker Desktop** with Docker Compose v2 and WSL 2 backend (for PostgreSQL 17 and Nginx E2E verification)
- **OpenSSL `>= 3.0`** on the host, for the M1 HTTPS verification stage. It generates a disposable one-day self-signed certificate offline, and Node validates it independently. Resolution order: `DINEFLOW_VERIFY_OPENSSL` (absolute path) → `openssl` on `PATH` → Git for Windows (`C:\Program Files\Git\usr\bin\openssl.exe`, verified with OpenSSL 3.5.5). LibreSSL and OpenSSL 1.x are rejected. If OpenSSL is missing, `verify:m1` / `verify:m2` fail in preflight; nothing is skipped.

---

## Environment Setup

1. Copy `.env.example` to `.env` (never commit `.env`):
   ```powershell
   Copy-Item .env.example .env
   ```
2. Install dependencies strictly from the lockfile:
   ```powershell
   pnpm install --frozen-lockfile
   ```
3. Build shared contracts and generate the Prisma client:
   ```powershell
   pnpm --filter @dineflow/contracts build
   pnpm --filter @dineflow/api prisma:generate
   ```

---

## Database Startup & Migrations

PostgreSQL runs in isolated Docker containers defined in `compose.yaml`:
- **Ramanam development DB:** `127.0.0.1:5434` (`dineflow_ramanam`)
- **Integration Test DB:** `127.0.0.1:5435` (`dineflow_test`)

The legacy `dineflow_dev` database remains preserved, but the local application does not select it as a fallback.

```powershell
# Start PostgreSQL containers
pnpm db:up

# Apply committed migrations to the explicit DATABASE_URL target
pnpm --filter @dineflow/api prisma:migrate:deploy
```

---

## Demo Seed Commands

The demonstration seed uses **Ramanam** (`Authentic South Indian`, `DINEFLOW_DATASET=ramanam`) as the single active restaurant dataset and demonstration staff accounts (`waiter@ramanam.demo`, `kitchen@ramanam.demo`, `cashier@ramanam.demo`, `manager@ramanam.demo`, `owner@ramanam.demo`).

It refuses to run if `NODE_ENV=production`, if the database name is not an approved local target (`dineflow_dev`, `dineflow_ramanam`, `dineflow_test`, `dineflow_m1d_verify`), if `DEMO_SEED_ENABLED` is not `'true'`, or if `DEMO_STAFF_PASSWORD` is missing or shorter than 8 characters:

```powershell
$env:DEMO_SEED_ENABLED = "true"
$env:DEMO_STAFF_PASSWORD = "<choose-a-local-dev-password>"
pnpm --filter @dineflow/api build
pnpm --filter @dineflow/api prisma:seed
```

---

## Starting Services Locally

With the root `.env` configured for `dineflow_ramanam`, start the API, Guest Vite app, Operations Vite app, and same-origin development proxy together:

```powershell
pnpm dev:local
```

Open Guest at `http://127.0.0.1:8080/` and Operations at `http://127.0.0.1:8080/ops/login`. The command reads the ignored root `.env`, validates the local Ramanam target, fails if a required port is occupied, and starts all services. Press `Ctrl+C` in that terminal to stop the services it started. `pnpm dev:api`, `pnpm dev:guest`, and `pnpm dev:ops` remain available for individual development; they do not start the same-origin proxy.

### Same-Origin Production Access

In production / E2E verification, `infrastructure/nginx/` serves:
- `/` and `/guest/` → `apps/guest/dist`
- `/ops/` → `apps/operations/dist`
- `/api/v1/` and `/socket.io/` → `apps/api` (`3000`)

---

## Verification & Test Commands

```powershell
# Complete M1 acceptance & regression harness (Preflight, Node 24.24.0 Alpine, Backend, Disposable DBs, HTTP/HTTPS Proxy + Playwright, M1A Realtime)
# Writes isolated run evidence to docs/evidence/verification-runs/M1/<run-id>/ without mutating dineflow_dev or historical evidence.
pnpm verify:m1

# Unified M2 acceptance verification controller (default profile: acceptance; supports smoke|targeted|acceptance|full)
# Writes isolated run evidence to docs/evidence/verification-runs/M2/<run-id>/ with provenance, registry coverage & reconciliation.
pnpm verify:m2
pnpm verify:m2 -- --profile full
pnpm verify:m2 -- --profile smoke
pnpm verify:m2 -- --profile targeted --domain finance,exceptions

# Run an individual resumable stage (1=Preflight, 2=Node 24.24.0, 3=Backend, 4=Disposable DB, 5=Browser/Proxy, 7=M1A)
pnpm verify:m1 -- --stage 5

# Foundation quick verification (contracts, prisma generate, typecheck, lint, build, unit tests)
node scripts/verify-foundation.mjs

# Individual checks
pnpm typecheck
pnpm lint
pnpm build
pnpm test          # Unit & component tests (API, Guest, Operations)
pnpm test:int      # PostgreSQL integration tests (uses port 5435)
pnpm test:e2e      # Playwright E2E suite (requires built apps + API + Nginx on :8080)
```

---

## Troubleshooting

- **`DEMO_SEED_ENABLED` / `DEMO_STAFF_PASSWORD` error:** Ensure both environment variables are explicitly set before running `seed.ts`.
- **Port 5434 or 5435 already in use:** Check `docker ps` and stop conflicting local PostgreSQL services; do not modify `engineering/spikes/m1a` (port `5433`).
- **Prisma client not found:** Run `pnpm --filter @dineflow/api prisma:generate` after `pnpm install --frozen-lockfile`.
- **Windows `argon2` native binding error:** Ensure Node 24 LTS (`>=24.13.1 <25`) is active and `pnpm install --frozen-lockfile` completed without blocked `argon2` build scripts (`pnpm-workspace.yaml` `allowBuilds` permits `argon2`).
- **Interrupted `pnpm verify:m1` run recovery:** Before removing any run-owned disposable databases (`dineflow_verify_*_<run_id>`), confirm all processes owned by that run have stopped (and remove only containers/networks belonging to that `<run-id>`). Never drop `dineflow_dev` or `dineflow_m1a_spike`.

---

## Canonical Documentation

- [Project Rules & Working Agreement](AGENTS.md)
- [Blueprint v0.2 Decisions](docs/blueprint/v0.2/DECISIONS.md)
- [Architecture Specification](docs/blueprint/v0.2/ARCHITECTURE.md)
- [Database Specification](docs/blueprint/v0.2/DATABASE.md)
- [API Contracts](docs/blueprint/v0.2/API_CONTRACTS.md)
- [Frontend Handoff & Screen Spec](docs/design/frontend-handoff/SCREEN_SPEC.md)
- [Repository Architecture Governance](docs/architecture/REPOSITORY_STRUCTURE.md)


## Current Development Status

- M0–M2: Verified and frozen.
- R04: Integrated product stabilization completed.
- GitHub synchronization: Completed.
- Development branch: Trupesh.
- Next milestone: M3 — Professional Guest Experience & Staff POS.
