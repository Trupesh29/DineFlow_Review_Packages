# DineFlow — Feature Development Guide

1. **Before Coding:** Read `AGENTS.md`, `docs/blueprint/v0.2/DECISIONS.md`, `PRD.md`, `SCOPE.md`, `API_CONTRACTS.md`, and relevant `docs/design/frontend-handoff/` boards. Confirm milestone authorization.
2. **Backend Modules (`apps/api/src/modules/<domain>/`):** Create `<domain>.module.ts`, `<domain>.controller.ts`, `<domain>.service.ts`, and `tests/` (`*.unit.test.ts`, `*.int.test.ts`). Add `dto/`, `policy`, `mapper`, or `repository` only when domain complexity justifies them.
3. **Frontend Features (`apps/*/src/features/<feature>/`):** Keep route wiring in `src/app/`, reusable feature logic in `src/features/<feature>/`, and role-specific composition in `apps/operations/src/workspaces/<role>/`.
4. **Verification:** Run `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm test`, `pnpm test:int`, and relevant Playwright E2E tests after every milestone.
