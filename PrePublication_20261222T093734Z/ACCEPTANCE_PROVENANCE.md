# M2H & Consolidated M2 Acceptance Provenance

- **Accepted App/Test/Harness Commit:** `a781987bf0d9f4871066c6e7a63ba2244891cc6d` (tree `073a7a579953442a29c322191efa550532a17cc6`).
- **Documentation-Only Freeze Commit (`HEAD`):** `9ce0f7cb9c58f40bed19a528541814d0b3d4ce38` (tree `8023bcff56342fc6e915d89029cc731645b17080`; `git diff --name-status HEAD^..HEAD` touches only `8` markdown files).
- **Canonical Tags:** `m2h-verified` (`efbdde4b...`) and `m2-verified` (`3b1e9732...`) both point to `a781987b...` (verified). All `8` earlier milestone tags (`m1-foundation-verified`, `m2b-verified`, `m2c-verified`, `m2d-verified`, `r03-verified`, `m2e-verified`, `m2f-verified`, `m2g-verified`) are intact.
- **Official Full `pnpm verify:m2` Run (`docs/evidence/verification-runs/M2/20261222T080551Z-0543da88/manifest.json`):**
  - `status: "PASS"`, `acceptanceEligible: true`, `freezeEligibleByPolicy: true`, `mandatoryBlockingGapsCount: 0`.
  - Coverage: `49` `VERIFIED_FRESH`, `1` `VERIFIED_MIXED`, `1` `DEFERRED_APPROVED` (`G05-REQ-11`, M4), `1` `MANUAL_PENDING` (`M2-UX-02` physical phone/LAN, nonmandatory for software freeze).
  - Stages: `preflight` PASS, `m2_unit_and_negative_controls` PASS, `m1_foundation_complete` (`20261222T080557Z-70fb401e`) PASS, `altorder_integration` (`20261222T081717Z-e08c7694`) PASS, `m2g_concurrent_master` (`20261222T081841Z-467085d7`) PASS, `m2g_responsive_and_a11y` (`20261222T082126Z-f263c07e`) PASS, `m2f_upgrade` `REUSED_VALID` (`20261217T153140Z-fe12082c`), `m2d_browser` PASS, `m2e_browser` PASS, `m2f_browser` PASS, `m2g_isolated_scenarios` PASS, `post_run_reconciliation` PASS (`diffs: []`).
  - Financial ledger: `payableMinor: "256726"`, `effectivePaidMinor: "256726"`, `effectiveReceipts: 9`, `discrepancyMinor: "0"`.
- **Independent Review (`docs/milestones/M2H/INDEPENDENT_FINAL_ACCEPTANCE/20261222T084041Z-codex/`):** Verdict `INDEPENDENT ACCEPTANCE VERIFIED`, `64/64` indexed artifacts verified; Claude recovery `20261222T071513Z-claude` `17/17` verified.
- **Explicit Freeze Decision:** `docs/milestones/M2H/M2H_FOUNDATION_FREEZE.md` (`22 December 2026`: `M2H VERIFIED AND FROZEN — M2 ACCEPTED AND FROZEN`). Historical `54/56` old controlled-risk index gap (`schema-before.json`/`schema-after.json`), `M2-TD-01..04` P2 debt, `G05-REQ-11`, and `M2-UX-02` remain transparently recorded.
