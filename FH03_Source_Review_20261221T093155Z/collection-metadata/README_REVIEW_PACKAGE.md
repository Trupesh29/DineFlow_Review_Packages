# DineFlow — F-H03 External Engineering Review Package

## Context
- **Repository:** `F:\DineFlow` (pnpm monorepo: NestJS API, React/TypeScript/Vite Guest & Operations apps, PostgreSQL/Prisma, Playwright)
- **Git Candidate:**
  - Branch: `feat/m2f-exceptions-closure`
  - HEAD: `73fb5ae4eab298fcf8003907d5d6981824b76068`
  - Tree: `c6381baafd99e0b6d7fa6a1fb8804ae37ee4470b`
- **Status:** M2A–M2G are frozen. M2H is implemented, but acceptance remains **FAIL / INCOMPLETE**.
- **F-H03 Summary:** Unexplained 60-second whole-test timeout in `tests/e2e/foundation.spec.ts:3`. Historical snapshot shows Operations login (`Sign in to DineFlow`), not the stalled action. No new runtime evidence or cause-specific correction was generated during this collection.

## Package Layout
- `repository-copy/` — Exact, unmodified copies of selected source, config, verification scripts, milestone reports, and historical evidence, preserving repository-relative paths.
- `collection-metadata/`
  - `README_REVIEW_PACKAGE.md` — This guide.
  - `COLLECTION_REPORT.md` — Collection summary, Git verification, and SHA-256 integrity results.
  - `FILE_MANIFEST.json` — Per-file inventory with byte sizes, source/destination SHA-256 hashes, and copy status.
  - `EXCLUSIONS.md` — Excluded/omitted files and rationale, plus notice on unedited `EVIDENCE_INDEX.json` coverage.

## Key Locations Inside `repository-copy/`
- **Failing Test & Playwright Config:**
  - `tests/e2e/foundation.spec.ts`
  - `playwright.config.ts`
  - Stage 5/6 sibling specs: `tests/e2e/auth-m1c.spec.ts`, `tests/e2e/responsive-m1d.spec.ts`, `tests/e2e/https-m1fc.spec.ts`
- **Verification Harness & Orchestration:**
  - `scripts/verification/verify-m1.mjs`
  - `scripts/verification/verify-m2.mjs`
  - `scripts/verification/harness-lib.mjs`
  - `scripts/verification/m2g/*` and `scripts/verification/m2h/*`
- **Frontend & Shared Packages:**
  - `apps/guest/src/` (`app/App.tsx`, `layouts/GuestShellLayout.tsx`, `lib/api.ts`, etc.)
  - `apps/operations/src/` (`app/App.tsx`, `features/auth/context/AuthContext.tsx`, `features/auth/pages/LoginPage.tsx`, `lib/api.ts`, etc.)
  - `packages/api-client/src/`, `packages/contracts/src/`, `packages/ui/src/`, `packages/design-tokens/tokens.css`
- **API Startup, Readiness, Auth & Proxy Templates:**
  - `apps/api/src/main.ts`, `apps/api/src/app.module.ts`, `apps/api/src/config/env.ts`
  - `apps/api/src/modules/health/`, `apps/api/src/modules/auth/`, `apps/api/src/common/`, `apps/api/src/database/`
  - `infrastructure/nginx.conf`, `infrastructure/verification/nginx-http.conf.template`, `infrastructure/verification/nginx-https.conf.template`, `compose.yaml`
- **M2H Reports & F-H03 Investigation Artifacts:**
  - `docs/milestones/M2H/FH03_FRESH_REVIEW/20261221T091422Z-codex/`
  - `docs/milestones/M2H/FH03_TARGETED_CORRECTION/20261221T090404Z-8e3f8ece/`
  - `docs/milestones/M2H/FH03_INDEPENDENT_DIAGNOSIS/20261221T085854Z-b3e6c1f8/`
  - `docs/milestones/M2H/CONTROLLED_RISK_ACCEPTANCE/20261221T073735Z-29f24c2c/`
  - `docs/milestones/M2H_INDEPENDENT_ACCEPTANCE/20261221T040802Z-codex-e8de1678/`
- **Historical Verification Runs:**
  - Failed M1 run: `docs/evidence/verification-runs/M1/20261221T075517Z-5f739dd7/`
  - Parent M2 run: `docs/evidence/verification-runs/M2/20261221T075432Z-d3872867/`
  - Earlier passing M1 run: `docs/evidence/verification-runs/M1/20261221T042536Z-1b5ad52b/`

## Redactions & Missing Items
- No redacted derivatives were needed; `.env` and PostgreSQL schema dumps (`schema-before.json`, `schema-after.json`) were excluded outright.
- Original `EVIDENCE_INDEX.json` files were copied unchanged and therefore reference excluded items (such as `schema-before.json` / `schema-after.json`).
