# DineFlow — Documentation Index

## Authoritative Specifications
- **Canonical Functional & Technical Blueprint:** [blueprint/v0.2/](blueprint/v0.2/README.md) (`DECISIONS.md`, `PRD.md`, `TRD.md`, `ARCHITECTURE.md`, `DATABASE.md`, `API_CONTRACTS.md`, `DESIGN.md`, `DESIGN_TOKENS.css`, `UX_WORKSPACES.md`, `SCOPE.md`, `REVIEW.md`, `IMPLEMENTATION_PLAN.md`, `AGENTS.md`)
- **Approved M2 Operating Policies (`G03`–`G05`):** [G03 Guest Access](decisions/G03_GUEST_ACCESS.md) · [G04 Financial Lifecycle](decisions/G04_FINANCIAL_POLICY.md) · [G05 Exception & Recovery](decisions/G05_EXCEPTION_POLICY.md)
- **Approved M3 Guest Access (`G06` decision record, supersedes `G03` on admission):** [G06 Direct Claim](decisions/G06_DIRECT_CLAIM.md)
- **M0 Execution Baseline:** [planning/M0_EXECUTION_BASELINE.md](planning/M0_EXECUTION_BASELINE.md)
- **M2 Implementation Blueprint (`M2A`–`M2H`):** [planning/M2/](planning/M2/README.md)
- **Authoritative Demonstration Dataset:** [Ramanam — Authentic South Indian](datasets/ramanam/README.md) (single active restaurant dataset across development, demonstrations, and automated verification; Saffron House is retired)

## Design References
- **61-Board Frontend Visual Handoff:** [design/frontend-handoff/README.md](design/frontend-handoff/README.md) (embedded `blueprint/` is a historical snapshot; `docs/blueprint/v0.2/` is canonical)
- **Offline Visual Atlas:** [design/visual-atlas.html](design/visual-atlas.html)
- **Frontend Experience Roadmap:** [design/experience-design/](design/experience-design/)

## Architecture Governance
- [Repository Structure](architecture/REPOSITORY_STRUCTURE.md)
- [Dependency Rules](architecture/DEPENDENCY_RULES.md)
- [Feature Development Guide](architecture/FEATURE_DEVELOPMENT_GUIDE.md)
- [File Naming Conventions](architecture/FILE_NAMING_CONVENTIONS.md)

## Milestones & Evidence
- [M1A — Compatibility Spike Index](milestones/M1A/README.md)
- [M1B — Engineering Foundation](milestones/M1B/M1B_FOUNDATION_REPORT.md)
- [M1C — Identity, Security & Frontend Foundation](milestones/M1C/M1C_IMPLEMENTATION_REPORT.md)
- [M1D — Foundation Verification & Packaging](milestones/M1D/M1D_FOUNDATION_AUDIT.md)
- [M1 Final Acceptance & Foundation Freeze (`m1-foundation-verified`)](milestones/M1_FINAL_ACCEPTANCE/M1_FOUNDATION_FREEZE.md)
- [Repository Architecture Refinement](milestones/REPOSITORY_REFINEMENT/REPOSITORY_AUDIT.md)

## Milestone Progress

| Phase | Status | Notes |
| --- | --- | --- |
| **M0 — Pre-Development Intelligence** | Completed | Canonical blueprint `v0.2` & 61-board visual handoff |
| **M1 — Engineering Foundation (`M1A`–`M1D`)** | Completed & Independently Verified | Tag `m1-foundation-verified` (`6fea9d5e71eb1c3b348e765544a32836a7f35d9e`) |
| **M2A — Restaurant Domain Foundation** | Independently Verified | Commits `798be45`, `b6c23c3`; `F-03` closed |
| **M2B — Dining Sessions & Guest Access** | Verified & Frozen | Tag `m2b-verified` (`4814721a135a618fd0ff2e1e2066804fd9c5f3fc`) |
| **M2C — Ordering Engine & Staff POS** | Verified & Frozen | Tag `m2c-verified` (`b5f3fd73618dd7c5d27e1aee6d29f6cd6d02597c`) |
| **M2D — Kitchen, Serving & Service Requests** | Verified & Frozen | Tag `m2d-verified` (`ca21679b778e5d7c023dc20e9fc489c93efd31b9`) |
| **R03 — Integrated Stabilization** | Verified & Frozen | Tag `r03-verified` (`df56bec5a9f49ccd086b772e6ed2e4e7fff35577`) |
| **M2E — Billing & Settlement** | Verified & Frozen | Tag `m2e-verified` (`cd5ba1a3816d53c452b88ef05b960cc1f9656fdb`) |
| **M2F — Exceptions & Closure** | Verified & Frozen | Tag `m2f-verified` (`90210fbeebe683865931c1b26960edf82fb1b00c`) |
| **M2G — End-to-End Restaurant Integration** | Verified & Frozen | Tag `m2g-verified` (`6a4a8da890d3a818154bc6830bd54cfe97249bd4`) |
| **M2H — Complete M2 Acceptance Infrastructure** | Independently Verified & Locally Frozen | `m2h-verified` at accepted candidate `a781987bf0d9f4871066c6e7a63ba2244891cc6d`; [freeze decision](milestones/M2H/M2H_FOUNDATION_FREEZE.md) |
| **M2 — Consolidated Complete Dining Lifecycle** | Accepted & Locally Frozen | `m2-verified` at the same accepted candidate; [pre-M3 publication audit](milestones/M2H/PRE_M3_PUBLICATION_AUDIT.md) remains separate |
