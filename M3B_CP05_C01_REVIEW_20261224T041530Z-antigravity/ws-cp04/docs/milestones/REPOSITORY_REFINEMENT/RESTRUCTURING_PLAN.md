# Restructuring Plan

1. Relocate all blueprints, visual handoff, visual atlas, M0 baseline, and milestone reports under `docs/`, and skill ZIPs under `tools/ai-skills/`.
2. Refactor `apps/api/src/` into `modules/{auth,health,operations}`, `common/{filters,middleware,pipes}`, `database/database.module.ts`, `config/`, and `realtime/`.
3. Refactor `apps/guest/src/` into `app/`, `features/{public-site,guest-access}`, `layouts/`, `lib/`, and `styles/`.
4. Refactor `apps/operations/src/` into `app/`, `features/auth/`, `workspaces/{waiter,kitchen,cashier,owner}`, `layouts/`, `lib/`, and `styles/`.
5. Organize `packages/{contracts,api-client,ui}` internally while keeping public package exports unchanged.
6. Add `docs/architecture/` governance docs and update root `AGENTS.md` and `README.md`.
7. Re-run all builds, unit/integration tests, and Playwright E2E without altering contracts, DB migrations, or UI behavior.
