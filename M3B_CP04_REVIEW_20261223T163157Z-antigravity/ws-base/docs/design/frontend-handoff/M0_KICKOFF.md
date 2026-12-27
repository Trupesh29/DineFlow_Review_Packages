# M0 — Pre-development Intelligence

Status: planning only. This document starts M0; no implementation approved. Preserve Phase 13H and all six directions.

## First input from project owner

Record team size, actual submission/demo deadline, member skill distribution, available devices, faculty rubric and report requirements. Do not reuse an earlier semester's team or invent dates.

## Decisions to resolve (recommended defaults, not approvals)

| Gate | Proposed resolution | Status |
|---|---|---|
| G01 academic | Team, deadline, rubric before schedule | Awaiting user |
| G02 domain | Interview or observe one accessible restaurant with consent; record real handoffs, exception cases, device constraints and thresholds | Plan only |
| G03 QR | Staff opens visit; permanent QR, provisional token own submission only; staff in-person verifies exact device; one approved credential; staff replacement revokes old; no PIN | Needs explicit approval; photographed QR risk remains |
| G04 finance | Isolated SGP demo uses positive-total full manual payment, no tax/discount until approved; non-fiscal receipt label; actual money/fiscal policies separate | Needs explicit approval |
| G05 exceptions | Block abnormal visits, post-start cancellations, mistaken settlements and unpaid departure; authorized review, no automatic write-off | Needs explicit approval |
| G06 tooling | Verify compatible supported versions of Node, pnpm, NestJS, React/Vite, Prisma/PostgreSQL; freeze lockfile after actual compatibility checks; choose cloud provider later | Not verified |
| G07 brand | Confirm fonts/licensing, food assets and name/logo; use clearly labeled demo assets | Pending |
| G08 stretch | P0 first, P1 target, P2 separate approval | Proposed sequencing |

## M1 plan for review (not execution)

- Establish version-controlled pnpm workspace: apps/guest, apps/operations, apps/api, packages/design-tokens, packages/ui, packages/contracts, packages/api-client; avoid premature restaurant-ui sharing.
- Pin compatible dependencies, local PostgreSQL and Docker Compose, env template, migrations, CI/lint/typecheck/test commands. No secrets committed.
- Minimal public/guest and staff shell, actual auth/authorization foundation, restaurant and table seed fixtures explicitly demo-only. Token package from canonical stylesheet.
- Review boards G00–G04 for foundation, A01/B01/B02/C01/D01/E01 for visual direction; do not implement all pages or public P2 during M1.
- Exit: clean reproducible setup, migrations, isolated frontend builds, scoped auth negative tests, no leaked secrets, evidence report with commands and outcomes.
- M2 blocked on G03–G05 relevant decisions; M1 foundation only with separate authorization.

## Academic evaluation

Plan controlled tasks: order entry, confirmation, finding ready item, service request, settlement. Compare task duration, errors, completion and usability ratings with baseline process, document sample and limits. Real multi-client tests for latency, duplicate requests and session isolation. No invented interview outcomes or percentage improvements.
