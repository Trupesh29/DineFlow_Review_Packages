# M3B CP03 Freeze — Resource Integrity

## 1. Protected Databases (95 Tables + 12 Historical DBs + 10 Migrations)
- **Before commit:** `evidence/db-before.json` (`2026-12-23T15:27:17.242Z`, exit `0`, `ro: on` on all 3 servers, **`diffs: []`**).
- **After commit:** `evidence/db-after.json` (`2026-12-23T15:27:59.010Z`, exit `0`, `ro: on` on all 3 servers, **`diffs: []`**).
- **Counts:** `dineflow_ramanam` `39`, `dineflow_dev` `27` (`5434`), `dineflow_test` `27` (`5435`), `dineflow_m1a_spike` `2` (`5433`) — `95` protected tables, `12` historical verification DBs, `10` `APPLIED_CHECKSUM_MATCH` migrations.

## 2. Docker & Disk Inventory
- **Running protected containers:** `dineflow-postgres-dev`, `dineflow-postgres-test`, `dineflow-m1a-postgres`.
- **Stopped historical containers preserved:** `dineflow-r04env-pg-0656`, `dineflow-r04k-pg-0541`, `dineflow-local-proxy`.
- **Disposable resources:** Removed cleanly during independent review (`remaining: {"containers":[],"volumes":[],"networks":[]}`); none created during freeze.
- **Disk free space:** `C: 53.52 GiB` (min `8`), `D: 56.94 GiB` (min `5`), `F: 51.66 GiB` (min `10`).

## 3. Repository & Sealed Packages
- **Git clean postcommit:** `0` tracked modified, `0` staged, `11` annotated tags unchanged, `1,118` historical untracked files intact (`6944461c0855610e5806decabffce10fa41881d30da9f612da4967bbb6fa28f2`).
- **Sealed packages revalidated pre & post commit:**
  - `M3B_CP03_20261223T131701Z-claude`: `865/865` OK, `0` bad.
  - `M3B_CP03_REVIEW_20261223T150824Z-antigravity`: `213/213` OK, `0` bad.
- **Secret/binary scan (23 candidate files):** `0` binaries, `0` real secrets (`2` expected placeholder/synthetic test URL matches in `.env.example` and `claim-transition-preflight.test.mjs`).
