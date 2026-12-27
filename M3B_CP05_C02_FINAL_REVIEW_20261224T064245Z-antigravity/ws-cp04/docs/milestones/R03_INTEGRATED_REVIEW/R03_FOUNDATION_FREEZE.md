# R03 Foundation Freeze

**Accepted:** 2026-12-14 (Asia/Kolkata)  
**Application checkpoint:** `df56bec5a9f49ccd086b772e6ed2e4e7fff35577`  
**Acceptance evidence checkpoint:** `cdd4ad1b229e2025ffc6fc68ef4550cdd389249f`  
**Local annotated tag:** `r03-verified` → `df56bec5a9f49ccd086b772e6ed2e4e7fff35577`

## Acceptance

R03 accepts the integrated M0–M2D foundation within the verified scope recorded in [11_STABILIZATION_AND_FINAL_ACCEPTANCE.md](11_STABILIZATION_AND_FINAL_ACCEPTANCE.md). The accepted application commit is an ancestor of the acceptance evidence checkpoint. The changes after the application checkpoint are documentation and retained evidence only; no application source, dependency manifest/lockfile, or tests changed after the accepted source checkpoint.

The final M1 verification run was `20261214T164727Z-6e06b7b8` on Node 24.24.0, with required stages and cleanup passing. Retained integration evidence records 36/36 passing, M2 browser 4/4 passing, the connected M2D Ramanam workflow passing, the M2D-before-M2C order probe passing 9/9, and owner responsive checks passing at 320, 390, 768, 779, 1024, 1440, and 1920 CSS pixels. See the final acceptance report for exact logs, manifests, screenshots, and database invariants.

The independently verified two-table M2D workflow retained separate draft bills and sessions in `CLOSING`: T1 total ₹745.50 and T2 total ₹178.50. Socket.IO browser frame traces, M1A reconnect/reload/API-restart persistence evidence, and post-run Ramanam database checks are preserved in the committed evidence tree. No M2E settlement was attempted.

## Finding disposition

- **R03-F001:** closed. The documented `pnpm dev:local` command was independently started from a fresh PowerShell process, reached Ramanam through the approved local target, and returned API/proxy readiness 200.
- **R03-F002:** bounded, non-blocking residual risk. The historical failure remains preserved and unreproduced; full integration runs passed. Three `pg@8` concurrent-query deprecation warnings remain documented and were not isolated.
- **R03-F003:** closed. Responsive browser evidence covers all seven required widths, with no document/body horizontal overflow and reachable catalog actions.

Previously verified M1–M2D milestones remain preserved. Existing local tags `m1-foundation-verified`, `m2b-verified`, `m2c-verified`, and `m2d-verified` remain unchanged.

## Local operation

From `F:\DineFlow`, start PostgreSQL with `pnpm db:up` if needed, then run `pnpm dev:local`. This selects `127.0.0.1:5434/dineflow_ramanam` and starts the API, Guest, Operations, and same-origin proxy. Press Ctrl+C in that PowerShell session to stop the app services it owns; database containers remain running.

## Accepted limitations and next boundary

The three documented `pg@8` warnings remain for monitoring. The Operations bundle advisory (536.94 KB), deferred public landing-page shell, performance benchmarking, and exhaustive cross-role failure injection are recorded limitations, not new R03 blockers. Remote CI was not run. The pre-existing untracked `Ramanam_Menu.pdf` is preserved and is not part of the acceptance change.

The next boundary is **M2E planning and implementation authorization**. This freeze does not authorize M2E implementation; obtain the separate owner-approved scope before starting it. Do not treat this record as authorization for settlement or payment behavior.
