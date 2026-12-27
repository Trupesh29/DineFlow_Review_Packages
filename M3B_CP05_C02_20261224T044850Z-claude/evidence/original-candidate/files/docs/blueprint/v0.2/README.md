# DineFlow — Project blueprint

**Version:** 0.2 | **Date:** 12 December 2026 | **Stage:** planning, not implementation | **Academic context:** sixth-semester SGP

DineFlow is a session-centric restaurant operating platform connecting customer QR ordering, waiter POS, kitchen stations, staff coordination, cashier settlement and operational analytics. Product tagline candidate: *Every table. Every order. One flow.*

## How to use this package

Read this file first. If giving the package to an AI coding agent, extract the directory, place it in the project repository (or provide it as context), and instruct the agent to read `AGENTS.md`, `PRD.md`, `DECISIONS.md` and the relevant technical documents. Do not ask the agent to build all modules in one prompt. First review the open decisions, then authorize one milestone at a time.

| File | Purpose |
|---|---|
| [DECISIONS.md](DECISIONS.md) | Confirmed choices, proposed defaults and unresolved gates |
| [PRD.md](PRD.md) | Product scope, roles, requirements and acceptance criteria |
| [TRD.md](TRD.md) | Engineering requirements, security, rules, analytics and test targets |
| [ARCHITECTURE.md](ARCHITECTURE.md) | System topology, transaction/realtime architecture and deployment |
| [DATABASE.md](DATABASE.md) | Logical schema, constraints, data lifecycle and migrations |
| [API_CONTRACTS.md](API_CONTRACTS.md) | Draft REST and event contracts |
| [DESIGN.md](DESIGN.md) | Modern Hospitality design system and role-specific UX |
| [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) | Phased vertical-slice roadmap, gates and SGP evidence |
| [SCOPE.md](SCOPE.md) | Release boundaries, priorities and approval gates |
| [UX_WORKSPACES.md](UX_WORKSPACES.md) | Six approved experience directions, screen contracts and responsive patterns |
| [REVIEW.md](REVIEW.md) | Multidisciplinary audit, corrections and readiness verdict |
| [DESIGN_TOKENS.css](DESIGN_TOKENS.css) | Reference token stylesheet, not integrated application code |
| [AGENTS.md](AGENTS.md) | AI engineering working agreement and handoff prompt |
| [G03 Guest Access](../../decisions/G03_GUEST_ACCESS.md) | **APPROVED** G03 Progressive Guest Authorization policy (supersedes 2h idle timeout proposal); admission superseded by decision record G06 |
| [G06 Direct Claim](../../decisions/G06_DIRECT_CLAIM.md) | **APPROVED** Start Ordering without phone verification; a different matter from the open gate G06 in DECISIONS.md |
| [G04 Financial Policy](../../decisions/G04_FINANCIAL_POLICY.md) | **APPROVED** G04 Controlled Financial Lifecycle & 5% Demo Tax policy (supersedes no-tax proposal) |
| [G05 Exception Policy](../../decisions/G05_EXCEPTION_POLICY.md) | **APPROVED** G05 Controlled Exception & Recovery policy (supersedes manager-only pre-prep cancel) |
| [M2 Implementation Blueprint](../../planning/M2/README.md) | Implementation-ready M2A–M2H specification, schema, state machines, APIs, and tests |

## Authority and evidence

The original source is the supplied `SGP_Restaurant_Project_AI_Context_Report(2).md` (12 Dec 2026), followed by the user's explicit selections in our brainstorming conversation. The source report summarizes four reference videos; this package does not independently validate the videos or competitor behavior. User-approved product choices take precedence over earlier recommendations. Phase 13A–13G selections and design-system approval supersede earlier UI candidates. SCOPE.md defines proposed release priorities; UX_WORKSPACES.md defines approved directions and proposed screen contracts; DESIGN.md and DESIGN_TOKENS.css define the approved design baseline. REVIEW.md records corrections and remaining risks. Detailed engineering contracts remain proposals, not tested implementation. If documents appear inconsistent, stop at the affected decision and resolve it; do not silently invent requirements. `DECISIONS.md` records the remaining review gates.

## Starting instruction for a coding assistant

> Read the DineFlow blueprint, especially AGENTS.md, DECISIONS.md and PRD.md. Explain the product and identify unresolved decisions and technical risks. Review any existing repository before changing it. Propose the smallest complete vertical slice and its acceptance tests. Do not implement until I authorize the milestone. Preserve the confirmed operating model and Modern Hospitality design direction. Do not claim work or tests that have not been performed.

No application implementation, deployed services, measured results, approved tax configuration or actual restaurant trial is included in this package.
