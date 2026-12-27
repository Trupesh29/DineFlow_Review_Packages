# IA05 Watchdog Enforcement Discrepancy & CP20 Prerequisite

## Owner Ratification (One-Time Retrospective Only)
The owner approved **IA05 Option (a)** strictly as a **one-time retrospective acceptance** of the C04 historical `0.17 GiB` sample (`2026-12-25T09:49:42.822Z`, 1 of 331 samples, bounded `< 10 s`, zero OOM/failures/skips, `dbDiffs: []`). **This is NOT authorization for future memory dips.**

## Recorded Watchdog Enforcement Discrepancy
- `WORKLOAD_AND_THRESHOLDS.csv` specifies stopping when free memory is **`< 0.7 GiB for 30 s`**.
- During C04, a single 5-second sample reached `0.17 GiB` (`09:49:42.822Z`, neighbors `0.73` → `0.17` → `0.73` → `3.11 GiB`), so the 30-second sustained condition was not reached — leaving a **single-sample blind spot** below the absolute `0.7 GiB` safety floor.
- **Mandatory requirement before CP20 execution:** External tooling (NOT repository code) must enforce and validate the **`0.7 GiB` abort threshold** before running `W0–W9`, with a negative control proving the watcher actually aborts when breached.
