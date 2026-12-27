# DineFlow — M2 Implementation Blueprint Index

**Status:** Historical implementation blueprint; M2H and consolidated M2 independently accepted and locally frozen on `a781987bf0d9f4871066c6e7a63ba2244891cc6d`. See the [freeze decision](../../milestones/M2H/M2H_FOUNDATION_FREEZE.md).
**Baseline Foundation:** M1 Verified (`m1-foundation-verified` @ `6fea9d5e71eb1c3b348e765544a32836a7f35d9e`, verification run `20261213T064238Z-cfb1eb97`)  
**Policy Authorities:** [G03 Guest Access](../../decisions/G03_GUEST_ACCESS.md) · [G04 Financial Lifecycle](../../decisions/G04_FINANCIAL_POLICY.md) · [G05 Exception & Recovery](../../decisions/G05_EXCEPTION_POLICY.md)

---

## Document Map

| Document | Purpose |
| --- | --- |
| [M2_IMPLEMENTATION_PLAN.md](M2_IMPLEMENTATION_PLAN.md) | Phased M2A–M2H execution plan, target schedule, exit gates, risks, and deferrals |
| [M2_SCOPE_AND_REQUIREMENTS.md](M2_SCOPE_AND_REQUIREMENTS.md) | Included/excluded boundaries, cross-domain defaults, and traceable `M2-REQ-*` / `G03–G05` matrix |
| [M2_DOMAIN_MODEL.md](M2_DOMAIN_MODEL.md) | Domain bounded contexts, module ownership, and reporting/financial semantics |
| [M2_DATABASE_SPECIFICATION.md](M2_DATABASE_SPECIFICATION.md) | Mermaid ERD, Prisma model additions, constraints, partial unique indexes, migrations, seeds, and `F-03` closure |
| [M2_STATE_MACHINES.md](M2_STATE_MACHINES.md) | Complete state-transition tables for all 8 independent lifecycles |
| [M2_API_CONTRACTS.md](M2_API_CONTRACTS.md) | `/api/v1` REST endpoints, schemas, auth classifications, scopes, idempotency, and error codes |
| [M2_PERMISSION_MATRIX.md](M2_PERMISSION_MATRIX.md) | Role-to-permission matrix, guest credential capabilities, and resource-scope rules |
| [M2_TRANSACTION_AND_REALTIME_DESIGN.md](M2_TRANSACTION_AND_REALTIME_DESIGN.md) | Concurrency locks, guest token promotion exchange, transactional outbox, and Socket.IO design |
| [M2_FRONTEND_MAPPING.md](M2_FRONTEND_MAPPING.md) | Mapping of M2 screens to the 61-board visual handoff (`docs/design/frontend-handoff/`) |
| [M2_ACCEPTANCE_TESTS.md](M2_ACCEPTANCE_TESTS.md) | Unit, live PostgreSQL integration, and 14+ Playwright E2E scenarios (`pnpm verify:m2`) |
| [M2A_IMPLEMENTATION_CHECKLIST.md](M2A_IMPLEMENTATION_CHECKLIST.md) | Concrete step-by-step readiness and execution checklist for M2A |

---

## Governance Rules

1. **No code or schema edits** are authorized by this documentation package until explicit milestone authorization (`M2A` first).
2. **Preserve M1 foundation:** Do not rewrite existing migrations (`20261212183405_m1b_foundation_init`, `20261212184924_m1c_identity_rbac_sessions`), `pnpm verify:m1`, or `m1-foundation-verified`.
3. **Visual Authority:** All UI work must adhere to `docs/design/frontend-handoff/SCREEN_SPEC.md` and `packages/design-tokens/tokens.css` (`--df-*`).
