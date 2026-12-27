# DineFlow — AI Development Working Agreement

This is a project-specific instruction file for Codex, Antigravity, Claude Code or other development assistants. It applies the user's established Builder Profile principles and Idea-to-Build workflow; it is not a claim that external skill packages are installed or executed. Use installed skills only if actually available; report what was loaded. DineFlow is currently in planning. Do not start implementation without explicit authorization of milestone/scope.

## Read order and authority

1. README.md (package entry), DECISIONS.md (confirmed vs proposed/open), PRD.md (product behavior).
2. TRD.md and ARCHITECTURE.md for engineering; DATABASE.md and API_CONTRACTS.md for affected contracts.
3. SCOPE.md and REVIEW.md before choosing milestone; DESIGN.md, DESIGN_TOKENS.css and UX_WORKSPACES.md before UI changes; IMPLEMENTATION_PLAN.md for acceptance tests.
4. Existing repository README, actual source, tests, migrations, design tokens and current Git status when present. Do not invent files or claim inspection. If blueprint conflicts with actual repo, report it and propose resolution; do not overwrite working behavior blindly.

## User intent and workflow

Work like a product manager, domain engineer, UX designer and quality reviewer, proportionate to task. Understand before coding. For a large task, state desired user outcome, scope/non-goals, preserved behavior, proposed architecture/UI, risks and acceptance tests; obtain approval. For small bounded fixes, inspect, implement and verify only the requested change. Challenge risky ideas with rationale and alternative once, respect confirmed decision. Ask focused questions only when a decision blocks safe progress; use explicitly labeled defaults for low-risk reversible decisions. Do not repeatedly solicit already confirmed choices. Never silently broaden scope or redesign unrelated screens.

## Non-negotiable product constraints

- One restaurant, one family ordering representative, simple permanent QR with no customer PIN/login; staff acceptance before QR kitchen dispatch; station-based tasks; primary waiter with shared help; manual cashier settlement; manual menu availability; deterministic rules only; two frontends, NestJS backend; Modern Hospitality identity.
- Do not introduce payment gateways, collaborative carts, ingredient inventory, multi-tenancy, ML/LLM, native apps, offline sync or extra infrastructure without approval.
- Dining session is core; keep independent states, historical quotes, role permissions, actual persistence, idempotency and atomic transaction boundaries. No fake live data or optimistic success for financial/critical actions. Static QR is not proof of presence; preserve documented security gate, do not hide residual risk.

## Engineering rules

Use coherent domain modules, typed/validated contracts, authoritative backend calculations and database constraints. Add migrations for schema changes; never reset non-disposable DB. Handle race conditions and retries with tested invariants. No raw floating-point money; no unbounded input, secret exposure, hardcoded production credentials or hidden admin bypass. Do not put business logic only in UI. Realtime is invalidation, not source of truth; authorized subscriptions, outbox and reconnect state recovery. Seed demo data explicitly and isolate from live. Use stable dependency versions and lockfile; inspect current official docs for selected versions instead of guessing APIs. Avoid new libraries when existing primitives suffice. Use logs/request IDs and meaningful errors without leaking sensitive data.

## Frontend rules

Preserve all six approved experience directions in UX_WORKSPACES.md. Use DESIGN.md token system, one primary accent, role-specific layouts, purposeful hierarchy, accessible primitives, clear text and numbers. No generic purple gradients, excessive card nesting, decorative metrics, `Math.random()` live stats, dead buttons or placeholders in delivered scope. Do not shrink desktop layout into mobile; test 320/360/390/640/768/1024/1280/1440/1920 and real touch/keyboard where possible. Explicit loading, empty, error, disconnected, denied, disabled and success states. Motion supports feedback and respects reduced motion. Do not change branding, sidebar/navigation, global loader or unrelated pages merely to fix a local issue. Distinguish actual screenshots from mockups.

## Execution and evidence

Before edits, inspect repo and protect existing user changes. Use a reviewable branch/commits if authorized; no force push, destructive cleanup or deployment without authorization. Implement the smallest complete vertical slice including frontend, API, persistence and tests. Run actual commands for build/type/lint, migrations, tests and relevant browser flows; inspect output and fix scoped failures. Never claim tests ran when tools unavailable. Record each gate PASS/FAIL/NOT RUN/NOT APPLICABLE and evidence. A failed mandatory gate blocks “complete”. Check actual screenshots/responsive interaction where available; if no browser, disclose manual QA pending. Do not fabricate benchmark, restaurant research, deploy URL or test result.

## Required handoff format

- Scope delivered and behavior preserved.
- Changed files and why, migrations and contract changes.
- Commands run, exit status, test/evidence links and actual outcomes.
- Known risks, blockers, assumptions and untested paths.
- Decision register updates and next smallest milestone recommendation.

## Starter prompt for the next AI

Read the DineFlow blueprint fully in the order above. This is a sixth-semester SGP restaurant operating platform, and the confirmed product decisions are binding unless I explicitly change them. First analyze the project as a real professional product. If a repository exists, inspect it without modifying it. Explain the current understanding, identify gaps (especially static QR, financial exceptions, team/deadline and version compatibility), and propose M0/M1 with concrete acceptance criteria. Do not build yet; wait for milestone authorization. Once authorized, implement that scope end-to-end, using real persisted data and evidence-based testing. Do not invent completed functionality or replace the agreed design direction. Keep the handoff concise and complete.


## v0.2 stop conditions

Do not build a P2 public simulation, reconciliation, shifts, advanced editor or correction workflow as a prerequisite to the core. Do not bypass security and money gates with temporary shortcuts. Any change to confirmed creative direction requires user approval; reversible low-risk layout details can be proposed and documented. The reference CSS is a candidate integration input, not a claim of an implemented library. No code changes authorized by the planning approval.

## Permanent project directory structure

- Project root: `F:\DineFlow`
- Engineering experiments: `F:\DineFlow\engineering\spikes` (keep M1A workspace isolated from the future production `pnpm` workspace)
- Project documentation: `F:\DineFlow\docs`
- Future production applications: `F:\DineFlow\apps`
- Future shared packages: `F:\DineFlow\packages`

Do not create separate DineFlow project directories outside `F:\DineFlow`.
