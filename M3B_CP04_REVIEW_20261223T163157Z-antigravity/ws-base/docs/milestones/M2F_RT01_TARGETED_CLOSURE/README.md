# M2F — RT-01 Targeted Correction & Acceptance Closure

- **Branch:** `feat/m2f-exceptions-closure`
- **Prior Independent Baseline (Evidence):** `d1801dbbe892fb703c556c9f67eb99432f24c0ad` (candidate `d76dc461f0fe04b995425c45e79cfb48706b9bdd`)
- **Immutable Verified Application/Test SHA:** `cc690527704acbe8f393d636a50b92e90abab09c`
- **Restaurant Identity:** Ramanam — Authentic South Indian (`DINEFLOW_DATASET=ramanam`)
- **Verdict:** **M2F TARGETED CLOSURE PASS — READY FOR INDEPENDENT ACCEPTANCE**

## Package Contents

- [CORRECTION_REPORT.md](CORRECTION_REPORT.md) — Executive summary, root causes fixed, scope boundaries, and final closure verdict
- [FINDINGS_CLOSURE_MATRIX.md](FINDINGS_CLOSURE_MATRIX.md) — Closure status for `RT-01`, `F01`, `F02`, `A10`, preserved `F03`/`F04`/`F05`, and non-started `M2G`
- [COMMAND_LEDGER.md](COMMAND_LEDGER.md) — Sequential command ledger on immutable commit `cc690527704acbe8f393d636a50b92e90abab09c`
- [DETERMINISTIC_INTERLEAVING_PROOF.md](DETERMINISTIC_INTERLEAVING_PROOF.md) — Single-instance adapter boundary, handshake fencing linearization proof, and deterministic barrier test results
- [F01_F02_STATE_AND_EVENT_PROOF.md](F01_F02_STATE_AND_EVENT_PROOF.md) — Complete sorted scoped row snapshot comparisons and realtime positive/negative controls
- [A10_BROWSER_PRIVACY_PROOF.md](A10_BROWSER_PRIVACY_PROOF.md) — Extended Ramanam browser privacy verification (receipt/bill/orders/requests/cart, React Query cache inspection, in-flight stale GET guard, `goBack`/`goForward`/`pageshow`, forced WS reconnect, and `320px`/`390px` viewport checks)
- [SOURCE_ATTRIBUTION.md](SOURCE_ATTRIBUTION.md) — Exact commit lineage and changed files reconciled against Git
- [RESOURCE_SAFETY.md](RESOURCE_SAFETY.md) — Pre/post database fingerprints, Docker resource checks, and host listener comparison
- [screenshots/](screenshots/) — Passing `verify:m2f:ramanam` screenshots from run `20261217T064332Z-df733c68`
- [evidence/](evidence/) — Pre-run inventory, post-run inventory, host snapshots, and comparison JSON
