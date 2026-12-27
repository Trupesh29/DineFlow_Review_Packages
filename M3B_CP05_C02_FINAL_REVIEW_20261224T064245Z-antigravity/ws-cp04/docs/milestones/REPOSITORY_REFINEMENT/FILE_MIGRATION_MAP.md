# File Migration Map

| Old Location | New Location |
|---|---|
| `DineFlow_Blueprint_v0.1/` | `docs/blueprint/v0.1/` |
| `DineFlow_Blueprint_v0.2/` | `docs/blueprint/v0.2/` (canonical) |
| `DineFlow_Frontend_Handoff/` | `docs/design/frontend-handoff/` |
| `Frontend Experience Design/` | `docs/design/experience-design/` |
| `DineFlow_Frontend_Visual_Atlas.html` | `docs/design/visual-atlas.html` |
| `DineFlow_M0_Execution_Baseline.md` | `docs/planning/M0_EXECUTION_BASELINE.md` |
| `docs/milestones/M1B_FOUNDATION_REPORT.md` | `docs/milestones/M1B/M1B_FOUNDATION_REPORT.md` |
| `*.zip` (3 skill archives) | `tools/ai-skills/*.zip` |
| `apps/api/src/{auth,health,ops}/*` | `apps/api/src/modules/{auth,health,operations}/*` |
| `apps/api/src/common/*` | `apps/api/src/common/{filters,middleware,pipes}/*` |
| `apps/guest/src/{App.tsx,App.test.tsx,index.css}` | `apps/guest/src/{app/,features/,layouts/,styles/globals.css}` |
| `apps/operations/src/{auth/,pages/LoginPage.tsx,pages/RoleShells.tsx}` | `apps/operations/src/{app/,features/auth/,workspaces/{waiter,kitchen,cashier,owner}/,layouts/,styles/globals.css}` |
| `packages/{contracts,api-client,ui}/src/index.*` | Domain/layer subfolders re-exported from `src/index.ts` |
