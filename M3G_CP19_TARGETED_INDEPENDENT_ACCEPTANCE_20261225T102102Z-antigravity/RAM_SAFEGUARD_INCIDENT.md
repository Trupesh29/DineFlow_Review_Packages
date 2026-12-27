# IA05 — Mandatory RAM Safeguard Incident (`0.17 GiB` Sample)

## Measured Evidence (`M3G_CP19_C04_20261225T091839Z-claude/evidence/gates/m2-full/resources.jsonl`)
- **Total samples:** `331` (5-second cadence)
- **Samples `< 1.0 GiB`:** `5` | **Samples `< 0.7 GiB`:** **`1`**
- **Timeline around minimum:**
  - `09:49:27.435Z`: `2.13 GiB`, CPU `24%`
  - `09:49:32.646Z`: `1.62 GiB`, CPU `36%`
  - `09:49:37.575Z`: `0.73 GiB`, CPU `100%`
  - **`09:49:42.822Z`: `0.17 GiB`, CPU `100%`**
  - `09:49:47.553Z`: `0.73 GiB`, CPU `100%`
  - `09:49:52.546Z`: `3.11 GiB`, CPU `54%`
  - `09:49:57.546Z`: `3.35 GiB`, CPU `16%`

## Analysis
- **Duration bound:** Strictly **< 10 seconds** (single 5s sample below `0.7 GiB`).
- **Why watcher did not abort:** Approved policy (`OD-M3G-07` / `WORKLOAD_AND_THRESHOLDS.csv`) aborts when free memory stays **`< 0.7 GiB for 30 s`**.
- **Consequences:** Zero OOM events, zero test failures, zero skips, zero corrupted reports, protected DBs untouched (`dbDiffs: []`).

## Recommended Owner Disposition
- **Option (a) — Recommended:** Explicitly ratify this single historical `< 10 s` dip in C04 as non-invalidating for internal CP19 closure. Retain strict `0.7 GiB` abort floor (and external fail-closed watcher) for CP20/CP21.
- **Option (b):** Require a full C04 rerun on a higher-headroom environment before committing.
