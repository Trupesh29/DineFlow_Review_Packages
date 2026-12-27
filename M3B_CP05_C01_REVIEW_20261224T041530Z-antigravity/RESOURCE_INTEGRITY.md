# M3B CP05 + CP05-C01 — Resource Integrity

## 1. Repository (`F:\DineFlow`) — Unchanged
- **Branch:** `Trupesh2` | **HEAD:** `d4c46dd31eadd984859d4cf5938c61ce4b09edf3` | **Staged:** `0` | **Tags:** `11`
- **Candidate Fingerprint (before & after):** `0a858fc0b6904e2e8d9b4166b1b40a87c15973b34fb333dc5b01e7cf5e9738c5` (`MATCH: true`, `57/57` exact on both `sha256Bytes` and `sha256Lf`)
- **Historical Untracked Paths:** `1,118`, hash `6944461c0855610e5806decabffce10fa41881d30da9f612da4967bbb6fa28f2` (`MATCH: true`)
- **All 15 Sealed Packages Verified:** **`3,160 / 3,160`** (`bad=0`, `miss=0`, `dup=0`).

## 2. Protected Databases (95 Tables + 12 Historical DBs + 10 Migrations)
- **Before review:** `evidence/cp05-db-before.json` (`2026-12-24T04:15:48.297Z`, exit `0`, `ro: on` on all 3 servers, **`diffs: []`**).
- **After review:** `evidence/cp05-db-after.json` (`2026-12-24T04:41:58.249Z`, exit `0`, `ro: on` on all 3 servers, **`diffs: []`**).
- **Counts:** `dineflow_ramanam` `39`, `dineflow_dev` `27`, `dineflow_test` `27`, `dineflow_m1a_spike` `2` (`95` total), `12` historical DBs, `10` `APPLIED_CHECKSUM_MATCH` migrations.

## 3. Disposable Resources, Docker & Disk
- **Removed cleanly twice (`env-down.log`, `env-down-2.log`):** `dineflow-m3b-cp05-2faf328f-pg`, volume, network (`remaining: {"containers":[],"volumes":[],"networks":[]}`).
- **Docker Inventory (unchanged):** `3` running protected DBs + `3` stopped historical containers (`dineflow-r04env-pg-0656`, `dineflow-r04k-pg-0541`, `dineflow-local-proxy`), `19` volumes, `6` networks.
- **Disk Free Space:** `C: 52.76 GiB` (min `8`), `D: 56.94 GiB` (min `5`), `F: 47.25 GiB` (min `10`).
