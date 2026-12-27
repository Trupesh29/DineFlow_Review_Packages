# M3B CP04 Freeze — Resource Integrity

## 1. Protected Databases (95 Tables + 12 Historical DBs + 10 Migrations)
- **Before commit:** `evidence/db-before.json` (`2026-12-23T16:50:42.158Z`, exit `0`, `ro: on` on all 3 servers, **`diffs: []`**).
- **After commit:** `evidence/db-after.json` (`2026-12-23T16:51:30.194Z`, exit `0`, `ro: on` on all 3 servers, **`diffs: []`**).
- **Counts:** `dineflow_ramanam` `39`, `dineflow_dev` `27` (`5434`), `dineflow_test` `27` (`5435`), `dineflow_m1a_spike` `2` (`5433`) — `95` protected tables, `12` historical DBs, `10` `APPLIED_CHECKSUM_MATCH` migrations.

## 2. Docker, Disk & Sealed Packages
- **Running protected containers:** `dineflow-postgres-dev`, `dineflow-postgres-test`, `dineflow-m1a-postgres`.
- **Stopped historical containers preserved:** `dineflow-r04env-pg-0656`, `dineflow-r04k-pg-0541`, `dineflow-local-proxy`.
- **Volumes / Networks:** `19` volumes, `6` networks. Zero disposable resources created or remaining.
- **Disk free space:** `C: 53.37 GiB` (min `8`), `D: 56.94 GiB` (min `5`), `F: 49.64 GiB` (min `10`).
- **Git clean postcommit:** `0` tracked modified, `0` staged, `11` annotated tags unchanged, `1,118` historical untracked files intact (`6944461c0855610e5806decabffce10fa41881d30da9f612da4967bbb6fa28f2`).
- **All 10 sealed input packages verified pre & post commit:** `1,636 / 1,636` OK, `0` bad.
