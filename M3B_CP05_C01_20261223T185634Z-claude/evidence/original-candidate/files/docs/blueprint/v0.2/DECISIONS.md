# DineFlow — Decision register

Status: CONFIRMED = explicitly selected by user; ASSUMED = interpreted from context; PROPOSED = recommended for review; OPEN = unresolved. This is a living register, not permission to implement all proposals.

## Confirmed direction

| ID | Decision | Status |
|---|---|---|
| D01 | DineFlow, single-restaurant dine-in operating platform | CONFIRMED |
| D02 | One family representative orders for the group; no collaborative cart | CONFIRMED |
| D03 | Customer QR orders require staff acceptance before kitchen dispatch | CONFIRMED |
| D04 | Permanent table QR; no customer login, PIN or OTP | CONFIRMED |
| D05 | Configurable kitchen stations and item-level preparation | CONFIRMED |
| D06 | Primary waiter per session with shared assistance and escalation | CONFIRMED |
| D07 | Traditional cashier settlement (cash or externally paid UPI/card); no integrated gateway | CONFIRMED |
| D08 | Manual dish availability; no ingredient or recipe inventory | CONFIRMED |
| D09 | Rule-based intelligence; no ML, LLM, or predictive claims | CONFIRMED |
| D10 | Name DineFlow; Modern Hospitality visual direction | CONFIRMED |
| D11 | Two specialized web apps, guest and operations, shared backend | CONFIRMED |
| D12 | TypeScript + NestJS backend | CONFIRMED |
| D13 | Cloud-first deployment with local Docker environment | ASSUMED — user's “okay do” with cloud option selected; confirm if different |

| D14 | Guest: Hybrid Hospitality Menu | CONFIRMED |
| D15 | Waiter: Adaptive Hybrid Workspace | CONFIRMED |
| D16 | Kitchen: Hybrid Station Ticket System | CONFIRMED |
| D17 | Cashier: Adaptive Financial Command Center | CONFIRMED |
| D18 | Owner: Hybrid Intelligence Workspace | CONFIRMED |
| D19 | Public website: Connected Hospitality Intelligence | CONFIRMED |
| D20 | Shared Modern Hospitality Design System from Phase 13G | CONFIRMED — design direction/tokens, not implementation or verified accessibility |

## Proposed engineering baseline

| ID | Proposal | Rationale / constraint |
|---|---|---|
| P01 | React, TypeScript, Vite, pnpm monorepo; TanStack Query; Zustand for cart; PostgreSQL + Prisma | Shared tooling, relational integrity; pin versions after compatibility check |
| P02 | Modular monolith, REST commands, Socket.IO invalidations, durable outbox, periodic reconciliation | No distributed architecture needed initially |
| P03 | Staff activates table, assigns primary waiter, records party size; one active visit per table | Clear ownership; no automatic opening by public QR |
| P04 | Provisional QR credential can browse, submit a first order and view only that submission; staff verifies actual table/device before granting full session access | Mitigate copied QR while preserving no PIN; risk remains. Staff can explicitly approve a device after in-person verification even if waiter placed first order |
| P05 | One approved ordering credential at a time; staff-authorized replacement revokes previous one | One-person ordering behavior; no forced collaborative cart |
| P06 | Authorized waiter POS submits and accepts in one action; QR order requires separate acceptance | Avoid duplicate staff approval; same validation/transaction |
| P07 | One task per order line, all units ready/served together; one station per line | Limits complexity; no per-unit partial fulfillment or cross-station recipe dependency |
| P08 | One bill per session; one full settlement; equal split display only if later approved | No partial or mixed payments, refunds or payment reversals in initial build |
| P09 | Cancel a submitted order before acceptance; cancel accepted line before preparation with authorized reason; after preparation starts, manager exception workflow required and deferred until specified | Avoid silent financial/food changes; no deletion of history |
| P10 | Bill request is a service task; cashier starts closing/review, resolves pending orders/tasks, finalizes; reopen unpaid checkout only with authorization and audit | Prevent races between new charges and payment |
| P11 | Paid table stays occupied until departure; close session then mark cleaning; staff marks available separately | Realistic table turnover |
| P12 | Restaurant Pulse, actionable alerts and operational reports; Day Close, briefing and feedback after core | Quality before breadth |
| P13 | Single-instance API initially, PostgreSQL outbox/scheduler, no Redis unless measured need | Avoid unnecessary infrastructure |
| P14 | Staff/guest opaque secure cookie sessions, CSRF protection, same-origin reverse proxy | Revocation and simple deployment; role and room checks mandatory |
| P15 | Design palette Burgundy #7A2E2E, Terracotta #C66A3D, Ivory #F9F5EF, Charcoal #292521, Sage #52765C; Manrope + selective Playfair Display | Approved design-system direction; canonical tokens in DESIGN.md; brand assets and runtime QA remain open |

## Open gates (do not conceal)

- G01: Team size (3 members), semester deadline (February 25, 2027) confirmed; faculty rubric and deliverable requirements remain open for academic packaging.
- G02: Actual restaurant interviews/observations, operating hours, table count, service targets, station structure and usability evaluation. No measured market or field results yet.
- G03: **APPROVED** (Dec 13, 2026) — See [G03_GUEST_ACCESS.md](../../decisions/G03_GUEST_ACCESS.md). Approves `P04`/`P05`, physical correlation-reference verification, single approved browser per visit, atomic replacement, and **8-hour absolute approved lifetime** (supersedes earlier 2h idle-timeout proposal). Residual static-QR risk remains explicitly disclosed. **Guest admission superseded on Dec 23, 2026 by decision record G06** — see [G06_DIRECT_CLAIM.md](../../decisions/G06_DIRECT_CLAIM.md): a guest presses Start Ordering, without phone verification (`P04`) or verified replacement (`P05`); staff still confirm every order. That record prevails over `API_CONTRACTS.md`, `TRD.md` and the other texts here on how a guest gets access.
- G04: **APPROVED** (Dec 13, 2026) — See [G04_FINANCIAL_POLICY.md](../../decisions/G04_FINANCIAL_POLICY.md). Approves INR integer paise, immutable price snapshots, **5% demonstration tax (250 bps Demo CGST + 250 bps Demo SGST, snapshotted at session open, half-up rounding)** (supersedes earlier no-tax `P20` proposal), manual `CASH`/`UPI_EXTERNAL`/`CARD_EXTERNAL` settlement, and immutable non-fiscal receipts.
- G05: **APPROVED** (Dec 13, 2026) — See [G05_EXCEPTION_POLICY.md](../../decisions/G05_EXCEPTION_POLICY.md). Approves **routine waiter pre-preparation line cancellation** (supersedes earlier manager-only `P09` proposal), manager-only post-start cancellation/waivers, checkout reopening & versioned bill revision, payment uncertainty blocking, erroneous settlement reversal, no-charge closure, and unpaid departure with later historical settlement.
- G06 (open gate, not to be confused with the approved *decision record* G06 on guest access named above; **still open**): Exact library versions, database migration features, hosting provider, costs, backup retention, acceptable recovery time and monitoring. Validate compatibility and deployment before claiming readiness.
- G07: Final logo, font files/licensing and rendering, copy, food photographs/licensing, full interface contrast and device validation, DineFlow name availability. No trademark/domain clearance performed.
- G08: Public website direction is confirmed, but its delivery priority is P2. Equal split display, feedback, daily briefing, Day Close, full reconciliation, advanced floor editing and Experience Lab require separate scope approval/capacity. Basic landing planned after core.

## Change process

Record date, decision ID, old/new choice, reason, affected requirements/data/API/design/tests, approval and migration risk. No silent stack, scope, authentication or financial changes. Resolve gates relevant to a milestone before coding that part; other planning may proceed.


## v0.2 review defaults (proposed, not newly approved business policy)

| ID | Default | Impact |
|---|---|---|
| P16 | Public landing in Guest build at `/`, guest QR under `/guest/table/:qrId`, staff under `/ops/`; route-level isolation | No third application; canonical topology in ARCHITECTURE.md |
| P17 | P0/P1/P2 release scope in SCOPE.md; public demo is isolated and P2 | Core before marketing polish |
| P18 | Fixed grid coordinates, no drag/resize editor; no shifts/payroll or claimed staff utilization | Avoid unmodeled data and scope inflation |
| P19 | Explicitly separate displayed order progress and physical table state; use canonical mapping in DESIGN.md | No ambiguous global state |
| P20 | Demo supports positive-total full payments only, no tax or discount until approved; exception cases block and direct manager review | No fiscal claims; no fictitious payment |
| P21 | Bill request uses one BILL service request, visible in cashier queue; resolve atomically on begin-checkout; staff and guest see same lifecycle | No duplicate competing checkout state |
| P22 | Reconnect snapshot, active-screen bounded refetch and authorization recheck; if settlement outcome uncertain, inspect same revision/key before retry | No false success |

G03–G05 are **APPROVED** as of December 13, 2026 (`docs/decisions/G03_GUEST_ACCESS.md`, `G04_FINANCIAL_POLICY.md`, `G05_EXCEPTION_POLICY.md`), superseding conflicting provisional proposals (`P09` manager-only pre-prep cancel, `P20` no-tax demo, and `M0_EXECUTION_BASELINE.md` 2h guest idle timeout). M2 implementation specification is consolidated in `docs/planning/M2/README.md`; code execution still requires explicit `M2A` authorization.
