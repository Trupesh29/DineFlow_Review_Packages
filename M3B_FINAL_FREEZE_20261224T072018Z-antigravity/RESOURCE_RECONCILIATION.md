# M3B — Protected Resource Reconciliation

- **Before commit:** `evidence/db-before.json` (`2026-12-24T07:20:36.263Z`, exit `0`, `ro: on` on all 3 servers, **`diffs: []`**).
- **After commit:** `evidence/db-after.json` (`2026-12-24T07:21:26.530Z`, exit `0`, `ro: on` on all 3 servers, **`diffs: []`**).
- **Counts:** `95` protected tables (`ramanam` `39`, `dev` `27`, `test` `27`, `m1a` `2`), `12` historical DBs, `10` matching migrations.
- **Docker:** `3` running protected DBs + `3` stopped historical containers (`dineflow-r04env-pg-0656`, `dineflow-r04k-pg-0541`, `dineflow-local-proxy`), `19` volumes, `6` networks. Zero disposable resources created.
- **Disk Free Space:** `C: 49.83 GiB`, `D: 56.94 GiB`, `F: 45.97 GiB` (min `8 / 5 / 10 GiB`).
- **Git clean postcommit:** `0` tracked modified, `0` staged, `11` historical tags unchanged, `1,118` historical untracked paths preserved.
