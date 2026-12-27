# Final Directory Tree

```text
F:/DineFlow/
├── .github/
│   └── workflows/
│       └── ci.yml
├── apps/
│   ├── api/
│   │   ├── prisma/
│   │   │   ├── migrations/
│   │   │   │   ├── 20261212183405_m1b_foundation_init/
│   │   │   │   │   └── migration.sql
│   │   │   │   ├── 20261212184924_m1c_identity_rbac_sessions/
│   │   │   │   │   └── migration.sql
│   │   │   │   └── migration_lock.toml
│   │   │   └── schema.prisma
│   │   ├── src/
│   │   │   ├── common/
│   │   │   │   ├── filters/
│   │   │   │   │   └── http-exception.filter.ts
│   │   │   │   ├── middleware/
│   │   │   │   │   └── request-id.middleware.ts
│   │   │   │   └── pipes/
│   │   │   │       └── zod-validation.pipe.ts
│   │   │   ├── config/
│   │   │   │   └── env.ts
│   │   │   ├── database/
│   │   │   │   ├── database.module.ts
│   │   │   │   ├── prisma.service.ts
│   │   │   │   └── seed.ts
│   │   │   ├── modules/
│   │   │   │   ├── auth/
│   │   │   │   │   ├── decorators/
│   │   │   │   │   │   └── decorators.ts
│   │   │   │   │   ├── guards/
│   │   │   │   │   │   └── auth.guards.ts
│   │   │   │   │   ├── security/
│   │   │   │   │   │   └── login-rate-limiter.ts
│   │   │   │   │   ├── tests/
│   │   │   │   │   │   ├── auth.int.test.ts
│   │   │   │   │   │   └── auth.unit.test.ts
│   │   │   │   │   ├── auth.constants.ts
│   │   │   │   │   ├── auth.controller.ts
│   │   │   │   │   ├── auth.module.ts
│   │   │   │   │   └── auth.service.ts
│   │   │   │   ├── health/
│   │   │   │   │   ├── tests/
│   │   │   │   │   │   ├── health.int.test.ts
│   │   │   │   │   │   └── health.unit.test.ts
│   │   │   │   │   ├── health.controller.ts
│   │   │   │   │   └── health.module.ts
│   │   │   │   └── operations/
│   │   │   │       ├── operations.module.ts
│   │   │   │       └── ops-workspace.controller.ts
│   │   │   ├── realtime/
│   │   │   │   └── socket-auth.ts
│   │   │   ├── app.module.ts
│   │   │   └── main.ts
│   │   ├── package.json
│   │   ├── prisma.config.ts
│   │   ├── tsconfig.build.json
│   │   └── tsconfig.json
│   ├── guest/
│   │   ├── src/
│   │   │   ├── app/
│   │   │   │   ├── App.test.tsx
│   │   │   │   ├── App.tsx
│   │   │   │   └── providers.tsx
│   │   │   ├── features/
│   │   │   │   ├── guest-access/
│   │   │   │   │   └── pages/
│   │   │   │   │       └── GuestTablePage.tsx
│   │   │   │   └── public-site/
│   │   │   │       └── pages/
│   │   │   │           └── PublicRootPage.tsx
│   │   │   ├── layouts/
│   │   │   │   └── GuestShellLayout.tsx
│   │   │   ├── lib/
│   │   │   │   └── api.ts
│   │   │   ├── styles/
│   │   │   │   └── globals.css
│   │   │   └── main.tsx
│   │   ├── index.html
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── tsconfig.tsbuildinfo
│   │   ├── vite.config.ts
│   │   └── vitest.config.ts
│   └── operations/
│       ├── src/
│       │   ├── app/
│       │   │   ├── App.test.tsx
│       │   │   ├── App.tsx
│       │   │   └── providers.tsx
│       │   ├── features/
│       │   │   └── auth/
│       │   │       ├── context/
│       │   │       │   └── AuthContext.tsx
│       │   │       ├── guards/
│       │   │       │   └── ProtectedRoute.tsx
│       │   │       └── pages/
│       │   │           ├── ForbiddenPage.tsx
│       │   │           └── LoginPage.tsx
│       │   ├── layouts/
│       │   │   └── WorkspaceShellFrame.tsx
│       │   ├── lib/
│       │   │   └── api.ts
│       │   ├── styles/
│       │   │   └── globals.css
│       │   ├── workspaces/
│       │   │   ├── cashier/
│       │   │   │   └── CashierWorkspace.tsx
│       │   │   ├── kitchen/
│       │   │   │   └── KitchenWorkspace.tsx
│       │   │   ├── owner/
│       │   │   │   └── OwnerWorkspace.tsx
│       │   │   └── waiter/
│       │   │       └── WaiterWorkspace.tsx
│       │   └── main.tsx
│       ├── index.html
│       ├── package.json
│       ├── tsconfig.json
│       ├── tsconfig.tsbuildinfo
│       ├── vite.config.ts
│       └── vitest.config.ts
├── docs/
│   ├── architecture/
│   │   ├── DEPENDENCY_RULES.md
│   │   ├── FEATURE_DEVELOPMENT_GUIDE.md
│   │   ├── FILE_NAMING_CONVENTIONS.md
│   │   └── REPOSITORY_STRUCTURE.md
│   ├── blueprint/
│   │   ├── v0.1/ (10 files)
│   │   └── v0.2/ (14 files)
│   ├── decisions/
│   ├── design/
│   │   ├── experience-design/ (8 files)
│   │   ├── frontend-handoff/ (146 files)
│   │   └── visual-atlas.html
│   ├── evidence/
│   ├── milestones/
│   │   ├── M1A/
│   │   │   └── README.md
│   │   ├── M1B/
│   │   │   └── M1B_FOUNDATION_REPORT.md
│   │   ├── M1C/
│   │   │   ├── screenshots/
│   │   │   │   ├── m1c-cashier-desktop.png
│   │   │   │   ├── m1c-kitchen-desktop.png
│   │   │   │   ├── m1c-login-desktop.png
│   │   │   │   ├── m1c-login-mobile.png
│   │   │   │   ├── m1c-owner-desktop.png
│   │   │   │   ├── m1c-waiter-desktop.png
│   │   │   │   └── m1c-waiter-mobile.png
│   │   │   ├── M1C_AUTH_ARCHITECTURE.md
│   │   │   ├── M1C_DATABASE_MIGRATION.md
│   │   │   ├── M1C_FRONTEND_VERIFICATION.md
│   │   │   ├── M1C_IMPLEMENTATION_REPORT.md
│   │   │   ├── M1C_M1D_RECOMMENDATION.md
│   │   │   ├── M1C_RBAC_MATRIX.md
│   │   │   ├── M1C_SECURITY_POLICY.md
│   │   │   └── M1C_TEST_RESULTS.md
│   │   └── REPOSITORY_REFINEMENT/
│   ├── planning/
│   │   └── M0_EXECUTION_BASELINE.md
│   ├── research/
│   └── README.md
├── engineering/
│   └── spikes/ (58 files)
├── infrastructure/
│   └── nginx.conf
├── packages/
│   ├── api-client/
│   │   ├── src/
│   │   │   ├── client/
│   │   │   │   └── api-client.ts
│   │   │   ├── errors/
│   │   │   │   └── api-error.ts
│   │   │   └── index.ts
│   │   ├── package.json
│   │   └── tsconfig.json
│   ├── contracts/
│   │   ├── src/
│   │   │   ├── auth/
│   │   │   │   └── index.ts
│   │   │   ├── common/
│   │   │   │   └── index.ts
│   │   │   ├── health/
│   │   │   │   └── index.ts
│   │   │   └── index.ts
│   │   ├── package.json
│   │   └── tsconfig.json
│   ├── design-tokens/
│   │   ├── package.json
│   │   └── tokens.css
│   └── ui/
│       ├── src/
│       │   ├── feedback/
│       │   │   ├── StateBanner.tsx
│       │   │   └── StatusPill.tsx
│       │   ├── primitives/
│       │   │   ├── Button.tsx
│       │   │   └── Panel.tsx
│       │   └── index.ts
│       ├── package.json
│       └── tsconfig.json
├── scripts/
├── tests/
│   └── e2e/
│       ├── auth-m1c.spec.ts
│       └── foundation.spec.ts
├── tools/
│   └── ai-skills/
│       ├── idea-to-build-v2-skill.zip
│       ├── Trupesh Builder Skill.zip
│       └── ui-ux-pro-max-skill-main.zip
├── .env.example
├── .gitignore
├── .node-version
├── .nvmrc
├── AGENTS.md
├── compose.yaml
├── eslint.config.mjs
├── package.json
├── playwright.config.ts
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
├── README.md
└── tsconfig.base.json
```
