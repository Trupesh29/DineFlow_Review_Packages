# Workflow and Repository Safeguards Review

## `.github/workflows/ci.yml` Inspection
- **Triggers:** `push: branches: [main]` and `pull_request:`. **No `tags:` trigger, no `workflow_dispatch:`, no deploy step.**
- **Job (`verify` on `ubuntu-latest`):** Starts `postgres:17-alpine` service (`5435`), installs `pnpm 11.29.1` + Node `24.24.0`, builds packages, runs `prisma:generate`, `prisma:migrate:deploy`, `typecheck`, `lint`, `build`, `pnpm test`, and `pnpm test:int`.
- **Compatibility Finding:** `pnpm test:int` executes `scripts/verification/run-int-tests.mjs`, which invokes `docker exec dineflow-postgres-test psql ...`. On GitHub Actions `ubuntu-latest` with `services: postgres:`, that container name does not exist, so `ci.yml` will fail at `pnpm test:int` if triggered by a push to `main` or a PR.
- **Safe Immediate Scope:** Pushing `feat/m2f-exceptions-closure` + annotated tags (`m2h-verified`, `m2-verified`) does **not** match any `ci.yml` trigger and runs **`0` workflows**.

## Observed vs Owner-Reported GitHub Settings (`gh` CLI Not Installed)
| Setting | Status | Source |
| --- | --- | --- |
| Repository visibility: **Public** | Verified / Owner-reported | Public `git ls-remote` works unauthenticated + owner brief. |
| Default branch: **`main`** (`4847e4e1...`) | **Observed** | `git ls-remote --symref origin HEAD` |
| GitHub Actions disabled | **Owner-reported** | Cannot query Actions API locally (`gh` not installed). |
| Actions storage exhausted & `$0` paid budgets | **Owner-reported** | Note: GitHub Git publication limits (`50/100 MiB`) are separate from Actions storage; LFS/repo limits still apply. |
| `main` protection (no delete / force-push), secret & push protection | **Owner-reported / Unverified** | Owner must confirm in GitHub UI `Settings` before pushing `main`. |
