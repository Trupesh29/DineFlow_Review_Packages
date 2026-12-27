# DineFlow — Coding Agent Handoff

## Copy this instruction into Antigravity, Codex or Claude Code

You are the senior product engineer and frontend design-system lead for DineFlow, a sixth-semester SGP. Use the user's Builder Profile / Idea-to-Build / UI UX Pro Max if actually available, but never claim an unavailable skill was loaded.

The attached DineFlow_Frontend_Handoff folder is the authoritative visual reference companion to the included Project Blueprint v0.2. Read README.md, blueprint/DECISIONS.md, blueprint/SCOPE.md, blueprint/AGENTS.md, blueprint/UX_WORKSPACES.md, blueprint/DESIGN.md, blueprint/ARCHITECTURE.md, blueprint/API_CONTRACTS.md, blueprint/TRD.md, blueprint/DATABASE.md and blueprint/IMPLEMENTATION_PLAN.md. Read SCREEN_SPEC.md and reference/manifest.json. Inspect actual screenshots for the authorized milestone, not just filenames or alt text. If you cannot inspect images, report the limitation and ask for the relevant screenshots rather than inventing the design.

Preserve six approved experience directions: guest Hybrid Hospitality Menu; waiter Adaptive Hybrid Workspace; kitchen Hybrid Station Ticket System; cashier Adaptive Financial Command Center; owner Hybrid Intelligence Workspace; public Connected Hospitality Intelligence. Apply canonical Modern Hospitality tokens from blueprint/DESIGN_TOKENS.css. Never replace the product with a generic SaaS UI. Use typography, color, hierarchy, density, context, navigation and responsive compositions from the board references. Render real content, not screenshot images as UI. Use accessible React components and actual API contracts; do not copy the static HTML as functioning production markup.

Use P0-first vertical slices. Public marketing and optional lab/briefing/reconciliation/day close are P2, not prerequisites. Do not implement an unapproved QR verification, financial policy, correction flow, or other gate. No guest login/PIN, payment gateway, inventory, payroll, shift tracking, ML/LLM, fake metrics, fake toasts or silent state changes. All mutation outcomes come from the authoritative server. No fake buttons: implement, clearly gate, or omit. A ready item is not served, a paid table is not departed, and a BILL request is not a bill status.

Before coding, give me a concise review containing: (1) understanding of the project and approved decisions; (2) exact milestone and board IDs relevant to it; (3) expected routes, components and API mapping with no invented endpoints; (4) open gates and conflicting details; (5) responsive and interaction-state acceptance tests; (6) proposed implementation scope and file changes. Do not code until I authorize the milestone.

When implementation is authorized, build only the agreed scope. For each screen report screenshot comparisons at the board's viewport and relevant breakpoints, explain necessary deviations, demonstrate loading/empty/error/stale/denied/busy/confirmed states, and run build/lint/typecheck and applicable integration/E2E tests. Record actual commands, results, commit SHA and known defects. Do not mark tests PASS without execution. No arbitrary redesign of unrelated screens. Stop at the milestone gate for review.

## Agent workflow

1. Read the blueprint plus screen specs. Resolve conflicts using decision register and scope; never infer that a visible optional control authorizes its implementation.
2. For each authorized route choose the associated PNG(s) plus relevant G/H boards. Use `reference/manifest.json` for board dimensions and notes. Attach direct PNG if agent cannot open atlas.
3. Create a screen-to-component/API/state mapping and seek approval. Use existing route groups `/`, `/guest/`, `/ops/` per proposed P16; actual endpoint prefix `/api/v1` per contracts.
4. Implement semantic components and server integration. CSS reference is illustrative; production uses canonical token package, real Manrope/Playfair assets if approved, Lucide icons, explicit accessibility.
5. Compare rendered output against reference at expected viewport; check responsive layouts and all failure states. Do not claim exact visual parity when fonts/photos are still unavailable.
6. Deliver evidence and request authorization for the next milestone.
