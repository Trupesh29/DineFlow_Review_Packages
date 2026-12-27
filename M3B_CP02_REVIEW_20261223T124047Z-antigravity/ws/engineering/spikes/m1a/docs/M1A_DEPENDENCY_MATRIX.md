# M1A — Dependency Compatibility Matrix

## Runtime & Infrastructure
- **Node.js:** `24.13.1` (local) — recommend upgrading or pinning `node:24.24.0-alpine` in Docker/CI for Dec 9 2026 CVEs (`CVE-2026-143941`..`143948`).
- **pnpm:** `11.29.1` (`packageManager: "pnpm@11.29.1"`, `strict-peer-dependencies=true`, `allowBuilds` in `pnpm-workspace.yaml` allowing `@prisma/engines`, `prisma`, `esbuild` and blocking `@scarf/scarf`).
- **PostgreSQL:** `postgres:17-alpine` (`postgres@sha256:f9cf3e1f0066f0eb0c48707d864f0ac5941e9ff454a072077d97a4d278d07d73`), bound to `127.0.0.1:5433:5432`.

## Exact Pinned Direct Dependencies

| Package | Version | Scope | Notes |
|---|---|---|---|
| `typescript` | `6.0.3` | Root / all | Stable 6.x; requires explicit `"vite"` in frontend `devDependencies` for `vite/client` types |
| `@nestjs/core`, `common`, `platform-express`, `websockets`, `platform-socket.io`, `testing` | `12.6.3` | `api-test` | ESM (`"type": "module"`, `NodeNext`) + `reflect-metadata@0.2.2` + `rxjs@7.8.2` |
| `@nestjs/swagger` | `12.1.3` | `api-test` | OpenAPI `/docs` and `/docs-json` verified |
| `prisma`, `@prisma/client`, `@prisma/adapter-pg` | `7.10.1` | `api-test` | Pinned to `7.10.1` (avoided `8.0.0-rc.43`); uses `prisma.config.ts` + `PrismaPg` |
| `pg` / `@types/pg` | `8.23.1` / `8.20.0` | `api-test` | Driver pool for `@prisma/adapter-pg` |
| `socket.io` / `socket.io-client` | `4.8.4` | `api-test`, `operations-test` | Verified real-time invalidation & reconnect |
| `react`, `react-dom` | `19.3.1` | `guest-test`, `operations-test` | Paired with `@types/react@19.3.3`, `@types/react-dom@19.3.0` |
| `vite`, `@vitejs/plugin-react` | `8.4.2`, `6.3.1` | `guest-test`, `operations-test` | Production builds with `/guest/` and `/ops/` bases |
| `tailwindcss`, `@tailwindcss/vite` | `4.3.5` | `guest-test`, `operations-test` | CSS `@import "tailwindcss";` + `@dineflow/design-tokens-test/tokens.css` |
| `react-router` | `8.5.4` | `guest-test`, `operations-test` | Requires `@types/react >=19.2.0` |
| `@tanstack/react-query` | `5.108.7` | `guest-test`, `operations-test` | Authoritative refetch & invalidation |
| `zustand` | `5.1.0` | `guest-test` | Local draft state |
| `zod` | `4.6.7` | `contracts-test` | Shared runtime validation & inferred types |
| `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom` | `5.1.2`, `16.3.3`, `6.6.3`, `26.1.0` | All | Unit, DB integration, component tests |
| `@playwright/test` | `1.66.0` | Root | Cross-app Chromium E2E |
