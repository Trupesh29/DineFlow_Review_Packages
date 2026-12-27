# DineFlow — Repository Structure

- `F:\DineFlow\` — Permanent project root.
- `apps/api/` — NestJS 12 modular monolith (`src/modules/*`, `src/common/*`, `src/database/*`, `src/config/*`, `src/realtime/*`, `prisma/`).
- `apps/guest/` — React 19 + Vite 8 Guest & Public app (`src/app/`, `src/features/*`, `src/layouts/`, `src/styles/`, `src/lib/`).
- `apps/operations/` — React 19 + Vite 8 Operations app (`src/app/`, `src/features/*`, `src/workspaces/*`, `src/layouts/`, `src/styles/`, `src/lib/`).
- `packages/` — Shared foundations (`design-tokens`, `ui`, `contracts`, `api-client`).
- `infrastructure/` — Reverse-proxy and deployment configuration (`nginx.conf`).
- `engineering/spikes/` — Isolated technical experiments (`m1a/`), excluded from production `pnpm` workspace (`!engineering/**`).
- `docs/` — Canonical blueprint (`docs/blueprint/v0.2/`), design handoff (`docs/design/frontend-handoff/`), planning (`docs/planning/`), architecture (`docs/architecture/`), and milestones (`docs/milestones/`).
- `tests/e2e/` — Cross-application Playwright E2E tests.
- `scripts/` — Project-wide verification and utility scripts.
- `tools/ai-skills/` — Original AI skill archives (active skills live in `%USERPROFILE%\.gemini\config\skills\`).
