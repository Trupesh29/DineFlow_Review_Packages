# M3B CP05 — Requirements & G06 Reconciliation

- **Authoritative `G06` draft verified present:** `M3A_20261223T093930Z-claude/G06_DIRECT_CLAIM_PROPOSED.md` (hash-verified in 12-package check).
- **Naming collision confirmed:** `docs/blueprint/v0.2/DECISIONS.md:58` defines **`G06`** as the open hosting/library-version gate. Recommend keeping `docs/decisions/G06_DIRECT_CLAIM.md` (per `D-10`) and adding an explicit cross-reference note in both documents distinguishing **Decision Record `G06`** (guest admission) from **Open Gate `G06`** (hosting/versions).
- **`G03` preservation:** `docs/decisions/G03_GUEST_ACCESS.md` remains **completely untouched**.
- **Rule 13 reconciliation:** Updating `G06` rule 13 row to match `D5-1` (`410 CLAIM_REQUIRED`, no replay on retired submission route; reconcile route retained until M3C) cleanly resolves the conflict between earlier `M3-I-ACC-06` text and the CP03/CP04 owner records.
- **Storyboard:** `docs/demonstrations/SGP_DEMO_STORYBOARD.md` updates to `Start Ordering` and `Accept order` only.
- **Legacy documents untouched:** `v0.1`, `frontend-handoff`, `planning/M2`, milestone evidence, and sealed packages remain immutable.
