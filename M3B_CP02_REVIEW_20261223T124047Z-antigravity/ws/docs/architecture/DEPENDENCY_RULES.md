# DineFlow — Dependency Direction Rules

1. **Layered Dependency Flow:**
   - `apps/*/src/app` & `apps/operations/src/workspaces` → `apps/*/src/features` & `apps/*/src/layouts`
   - `apps/*/src/features` → `packages/ui`, `packages/api-client`, `packages/contracts`, `packages/design-tokens`
   - `packages/api-client` → `packages/contracts`
   - `packages/ui` → `packages/design-tokens` (CSS)
2. **Forbidden Dependencies:**
   - Shared packages (`packages/*`) MUST NEVER import from `apps/*`.
   - `apps/guest` MUST NEVER import from `apps/operations` (and vice versa).
   - No circular dependencies between features or modules.
   - Production apps/packages MUST NEVER import from `engineering/spikes/*`.
3. **Database & Contracts:**
   - Frontend apps consume `packages/contracts` and `packages/api-client`; never import Prisma entities into frontend code.
