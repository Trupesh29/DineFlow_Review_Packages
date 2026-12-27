# DineFlow — Root AI & Engineering Working Agreement

Authoritative specifications live in [docs/blueprint/v0.2/AGENTS.md](docs/blueprint/v0.2/AGENTS.md), [docs/blueprint/v0.2/DECISIONS.md](docs/blueprint/v0.2/DECISIONS.md), and [docs/planning/M0_EXECUTION_BASELINE.md](docs/planning/M0_EXECUTION_BASELINE.md). Architecture governance lives in [docs/architecture/REPOSITORY_STRUCTURE.md](docs/architecture/REPOSITORY_STRUCTURE.md) and [docs/architecture/DEPENDENCY_RULES.md](docs/architecture/DEPENDENCY_RULES.md).

## Mandatory Architecture & Engineering Rules

1. **Permanent project root:** All DineFlow work must remain inside `F:\DineFlow`. Never create separate DineFlow directories outside `F:\DineFlow`.
2. **Domain-oriented backend modules:** Organize `apps/api/src/modules/` by business domain (`auth`, `health`, `operations`, etc.), keeping the modular monolith intact.
3. **Feature-first frontend organization:** Organize `apps/guest/src/features/` and `apps/operations/src/features/` by domain feature.
4. **Role-specific workspace composition:** Compose Waiter, Kitchen, Cashier, and Owner/Manager experiences in `apps/operations/src/workspaces/<role>/`.
5. **Clear shared-package responsibilities:** Keep `design-tokens`, `ui`, `contracts`, and `api-client` cleanly separated; no premature `restaurant-ui` or extra state libraries.
6. **No random root-level files:** Keep root limited to essential workspace configs, `README.md`, `AGENTS.md`, `compose.yaml`, and top-level directories.
7. **No speculative or empty placeholder architecture:** Introduce future modules/features only in their authorized milestones.
8. **No circular dependencies:** Follow the layered dependency direction in `docs/architecture/DEPENDENCY_RULES.md`.
9. **No unauthorized dependency upgrades:** Preserve verified lockfile versions unless changes are justified and approved.
10. **No modification of historical database migrations:** Never rewrite previously applied migration SQL.
11. **No duplicate authoritative documentation:** `docs/blueprint/v0.2/` is canonical; `docs/design/frontend-handoff/blueprint/` is a historical reference snapshot.
12. **Consistent test and milestone documentation locations:** Place milestone evidence in `docs/milestones/<MILESTONE>/` and E2E tests in `tests/e2e/`.
13. **Mandatory verification after structural or code changes:** Actually run `typecheck`, `lint`, `build`, `test`, `test:int`, and E2E checks using the established verification harness (`pnpm verify:m1` / `scripts/verification/verify-m1.mjs`) and report honestly.
14. **Mandatory adherence to approved visual handoff:** Preserve `docs/design/frontend-handoff/` directions and canonical `--df-*` tokens.
15. **No new functionality without milestone authorization:** Respect explicit milestone boundaries; never commit `.env`, secrets, `node_modules/`, or `dist/`.
16. **Permanent demonstration restaurant rule:** Ramanam — Authentic South Indian is the single active restaurant dataset for DineFlow. All normal development, demonstrations, regression tests, integration tests, browser verification and product acceptance must use the existing Ramanam dataset. Saffron House is retired and must not be reintroduced as an active seed or regression dependency. Synthetic engineering fixtures are permitted only inside isolated disposable test databases when required to preserve test coverage. Historical evidence and records remain immutable. Preserve the original DineFlow design system, architecture and approved business policies.
