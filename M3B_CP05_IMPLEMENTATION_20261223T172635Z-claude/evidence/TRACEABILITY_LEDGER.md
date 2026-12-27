# Ledger written before the first repository edit
Written: 2026-12-23T17:38:09Z. HEAD d4c46dd31eadd984859d4cf5938c61ce4b09edf3. Tracked changes at this moment: 0.

Check ids are those of the sealed review file `M3B_CP05_BLUEPRINT_REVIEW_20261223T170956Z-antigravity/VERIFICATION_MATRIX.csv` (55 + C5-ADD-01, C5-ADD-02).

| Decision | Planned files | Red evidence (d4c46dd) | Checks |
|---|---|---|---|
| D5-6 R-01 | apps/api/src/testing/menu-fixture.ts (new, not built); m2a, m2c, m2e restore; money files check the seed state | red/full-largest-first (157/166), red/full-smallest-first (165/166), r01-* | RED-01..03, R01-01..07 |
| D5-12 m2e | m2e.int.test.ts:602 | red/r05-targeted: [400, 17000n] | R01-01.. REG-02 |
| D5-10/11 W3 | 22 test files, 63 tests; apps/api/src/testing/guest-admission.ts (new, not built) | n/a (route still open) | MIG-01..04, G06-02 |
| D5-1 route | orders.controller.ts, orders.service.ts, contracts/orders, api-client | red/r05-targeted: 4 failures | RED-05, LEG-01..05 |
| D5-2/3 guest | orderSubmission.ts, CartDrawer.tsx, EarlierOrderNotice.tsx, tests | n/a | LEG-04, LEG-06, MIG-03 |
| D5-4 staff | WaiterOrderInboxPanel.tsx | red/r04-staff-guidance: 6 failures | RED-04, PEND-01..06 |
| D5-5 preflight | scripts/verification/m3/claim-transition-preflight.mjs + test | source-confirmed gap | PRE-01..04 |
| D5-7 G06 | docs/decisions/G06_DIRECT_CLAIM.md, docs/blueprint/v0.2/DECISIONS.md, SGP_DEMO_STORYBOARD.md, requirement pointers | file absent | G06-01..04, ADD-02 |
| D5-9 gate | scripts/verification/m3 registry + runner + test | source-confirmed gap: folder holds only the preflight | GATE-01, 02, ADD-01, RES-01, 02 |
| D5-8 | none (stays for M3C) | - | PRIV-01 |

Other shared changes found in the affected suites, NOT edited (no failure shown in either order; seeds put staff-station assignments back):
m2a and m2d/realtime change kitchen station assignments; auth toggles users active; several files add tables, users and a second restaurant with unique names.
