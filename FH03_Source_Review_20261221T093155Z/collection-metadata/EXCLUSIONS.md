# Exclusions and Omissions

## Security & Environment Exclusions
- `.env` — Excluded to prevent exporting local environment secrets/credentials. (`.env.example` is included.)
- `.git/` — Excluded repository history and objects.
- `node_modules/`, `dist/`, `build/`, `.vite/`, `coverage/`, `.verification-cache/` — Excluded dependencies, build outputs, and caches.
- `apps/api/src/generated/prisma/` — Excluded generated Prisma client artifacts.
- `apps/*/tsconfig.tsbuildinfo` — Excluded generated TypeScript incremental build state.
- `schema-before.json` and `schema-after.json` (in `FH03_FRESH_REVIEW`, `CONTROLLED_RISK_ACCEPTANCE`, `FH01_EXTENDED`, `CODEX_FINAL_CORRECTION`, and `M2H_INDEPENDENT_ACCEPTANCE`) — Excluded 476 KB PostgreSQL catalog/schema dumps per the rule against exporting schema dumps. Summary comparison files (`schema-comparison.json`, `lock-schema-hashes.json`, `schema-reconciliation.json`) are included.

## Scope & Size Exclusions
- `Ramanam_Menu.pdf` (~10.26 MB) and `apps/guest/public/images/ramanam/*.jpg` — Excluded static binary media unrelated to F-H03.
- `docs/milestones/M2H/evidence/m2h-acceptance-prior-*.log` (~12 MB across 20+ prior run logs) — Excluded bulky prior acceptance logs to keep the review package focused; current `m2h-acceptance.log`, `m2h-smoke.log`, `m2h-targeted.log`, manifests, and JSON summaries are included.
- Non-foundation M2 E2E specs (`tests/e2e/m2*.spec.ts`, `tests/e2e/m2g/*`) and unrelated API domain modules (`billing`, `kitchen`, `menu`, `operations`, `orders`, `outbox`, `restaurant`, `service`, `sessions`, `realtime`) — Omitted as outside the F-H03 foundation/readiness/auth/proxy scope.

## Index Coverage Notice
- Original `EVIDENCE_INDEX.json` files inside `docs/milestones/M2H/` and `docs/milestones/M2H_INDEPENDENT_ACCEPTANCE/` were copied **without modification** to preserve evidence integrity. Because `schema-before.json`, `schema-after.json`, and `m2h-acceptance-prior-*.log` were excluded, those `EVIDENCE_INDEX.json` files reference some paths not present in `repository-copy/`.
