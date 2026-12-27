# DineFlow — File Naming Conventions

- **Backend (NestJS):** `kebab-case` with role suffix: `<domain>.module.ts`, `<domain>.controller.ts`, `<domain>.service.ts`, `<domain>.guards.ts`, `<domain>.unit.test.ts`, `<domain>.int.test.ts`.
- **Frontend React Components / Pages / Workspaces:** `PascalCase.tsx` (`LoginPage.tsx`, `WaiterWorkspace.tsx`, `GuestShellLayout.tsx`).
- **Frontend Non-Component Utilities / Hooks:** `camelCase.ts` (`api.ts`, `providers.tsx`, `useAuth.ts`).
- **Documentation & Milestone Reports:** `UPPER_SNAKE_CASE.md` inside `docs/milestones/<MILESTONE>/` or `docs/architecture/`.
- **Migrations:** Immutable Prisma timestamped folders under `apps/api/prisma/migrations/`. Never edit applied migration SQL.
