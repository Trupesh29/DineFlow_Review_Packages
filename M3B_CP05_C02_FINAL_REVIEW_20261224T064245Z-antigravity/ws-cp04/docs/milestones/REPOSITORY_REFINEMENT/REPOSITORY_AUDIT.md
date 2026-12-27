# Repository Audit (Pre-Refinement)

- **Root Clutter:** `DineFlow_Blueprint_v0.1/`, `DineFlow_Blueprint_v0.2/`, `DineFlow_Frontend_Handoff/`, `Frontend Experience Design/`, `DineFlow_Frontend_Visual_Atlas.html`, `DineFlow_M0_Execution_Baseline.md`, and 3 skill `.zip` files lived directly at `F:\DineFlow\`.
- **Backend Organization:** `apps/api/src/` placed `auth/`, `health/`, `ops/`, and `common/` flatly without explicit NestJS feature modules (`AuthModule`, `HealthModule`, `OperationsModule`, `DatabaseModule`).
- **Frontend Organization:** `apps/guest/src/` and `apps/operations/src/` used generic `App.tsx` / `pages/RoleShells.tsx` instead of `app/`, `features/`, `workspaces/`, and `layouts/`.
- **Shared Packages:** `packages/contracts`, `packages/api-client`, and `packages/ui` each held a single `src/index.ts(x)` file.
- **Pre-Refactor Baseline:** `typecheck` PASS, `lint` PASS, `build` PASS, `test` 12/12 PASS, `test:int` 10/10 PASS.
