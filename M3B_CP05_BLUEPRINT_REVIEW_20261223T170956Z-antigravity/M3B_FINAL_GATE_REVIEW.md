# M3B Final Gate Review (`M3-RES-02` / `M3-G-RES-02`)

- **Confirmed gap:** `scripts/verification/m3/` contains only `claim-transition-preflight.mjs` and `claim-transition-preflight.test.mjs`. No M3B gate registry or runner exists.
- **Authority:** `M3-RES-02` (P1, mandatory, M3B): *"M3 extends the M2 harness; missing, stale or skipped evidence fails the run."*
- **Evaluation of D5-9 Option A (Recommended):**
  - Small registry of the frozen M3B tests + runner invoking each suite in isolated disposable resources, checking exact ran-vs-registered match, failing closed on missing, skipped, stale, or failed checks, and failing on leftover disposable resources.
  - **Future negative controls required at implementation/acceptance (all `NOT_RUN` now):** planted missing test, planted skipped test, planted stale artifact, planted failure, and planted leftover resource must each force non-zero exit.
- **Distinction from M3G:** Does **not** replace full M1/M2 gates or `RAM-UPG-F01` load repeats (M3G).
- **Historical evidence preserved (not re-executed):** CP04 red-first `22 failed | 31 passed (53)`, standalone `53/53`, independent `460/460` race repeats, release E2E `6/6`, claim E2E `9/9`, adapted `T1–T8` `8/8` exact financial match, and independent full API integration **`157/166` (exit `1`, never labeled green)**.
