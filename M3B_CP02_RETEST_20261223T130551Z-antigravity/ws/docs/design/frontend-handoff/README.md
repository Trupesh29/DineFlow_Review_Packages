# DineFlow — Frontend Visual Handoff v0.2

**Start here.** This package reconstructs the confirmed Phase 13A–13H conversation designs as 61 static visual boards. It accompanies the original Project Blueprint v0.2 (included unchanged in `blueprint/`). It does not authorize implementation or change the product scope.

## Which file to use

- `index.html`: offline visual atlas. Open in a browser, choose a phase, search board IDs, click an image for full-size inspection.
- `screens/`: 61 full-resolution Chromium PNG captures; attach the relevant PNGs directly to coding agents that can inspect images.
- `reference/`: corresponding HTML/CSS layout specimens, machine-readable `manifest.json`, browser capture measurements in `render-check.json`. Reference code is static presentation, not production React or a functioning app.
- `SCREEN_SPEC.md`: text index with visual/behavior notes, priorities and edge states for every board.
- `AGENT_HANDOFF.md`: exact prompt and delivery procedure for Antigravity, Codex or Claude Code.
- `M0_KICKOFF.md`: decisions to resolve before coding.
- `blueprint/`: original 14-file technical/product package. Read its decision register and scope before building.

## Authority

User-approved D01–D12, D14–D20 and approved design system are binding. D13 cloud-first remains an assumption. Proposed decisions P01–P22 and open gates G01–G08 retain their original status; this package does not approve them. Functional conflicts resolve to the blueprint's explicit scope, security, API and database contracts, not a mock screenshot. If a conflict persists, report it and obtain approval.

## Coverage

| Phase | Approved direction | Boards |
|---|---|---:|
| 13A | Hybrid Hospitality Menu | 9 |
| 13B | Adaptive Hybrid Workspace | 11 |
| 13C | Hybrid Station Ticket System | 5 |
| 13D | Adaptive Financial Command Center | 7 |
| 13E | Hybrid Intelligence Workspace | 16 |
| 13F | Connected Hospitality Intelligence | 6 |
| 13G | Modern Hospitality × Operational Precision | 5 |
| 13H | Scope, consistency and cross-role flow | 2 |

## Visual fidelity and limitations

These are newly reconstructed reference compositions from the actual conversation, not exports of the original chat widgets. All restaurant names, money, timestamps and stats are illustrative snapshots, not one shared dataset. Static controls do not execute business operations. Full-page mobile captures show placement of cart/navigation; production must implement safe-area-aware sticky behavior. Plate artwork is original illustrative placeholder art, not food photography. Icons and the preliminary D mark are layout specimens; use Lucide and approved assets in production. Fonts use system fallbacks during capture because actual Manrope/Playfair Display assets have not been supplied/validated. The screenshots do not establish accessibility compliance, responsive coverage at every viewport, business logic, live API integration, or restaurant usability. Some boards show multiple explicitly labeled state specimens, not simultaneous production states. Visual references are not pixel-perfect mandates: preserve hierarchy, composition, semantic colors, context and interactions; correct accessibility and layout defects with documented rationale.

## Verification performed

All 61 boards rendered in Chromium via Playwright at their documented viewport sizes, full-page PNG output. No page-level horizontal overflow found at those capture sizes. Representative screenshots visually inspected; no functional workflow tests, font/asset validation, or complete accessibility tests performed. See `reference/render-check.json`. All actual implementation acceptance tests remain NOT RUN.

Generator and capture scripts are archival provenance; they use the creation environment paths and require path edits/Chromium/Playwright if rerun elsewhere. They are not application source.
