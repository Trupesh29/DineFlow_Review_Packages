# M3C Combined Independent Acceptance — Resource Reconciliation

- **Before DB check:** `evidence/db-before.json` (`95` tables, `12` test-container DBs, all 3 containers `default_transaction_read_only=on`, `diffs: []`).
- **After DB check:** `evidence/db-after.json` (`95` tables, `12` test-container DBs, `testDbListMatchesBefore: true`, `diffsVsBefore: []`).
- **Docker (protected):** `dineflow-postgres-dev` (5434), `dineflow-postgres-test` (5435), `dineflow-m1a-postgres` (5433) running; `3` historical stopped containers; `19` volumes; `6` networks.
- **Owned disposable resources:** `dineflow-m3b-cp05-e1010d5e-pg`, volume `dineflow-m3b-cp05-e1010d5e-data`, network `dineflow-m3b-cp05-e1010d5e-net` removed cleanly (`remaining: {containers:[], volumes:[], networks:[]}`).
- **Scratch workspace:** `F:\DineFlow-m3c-ind-scratch` removed cleanly.
- **Disk free (preflight):** `C: 48.42 GiB`, `D: 56.94 GiB`, `F: 45.68 GiB` (minima `8/5/10 GiB`).
- **RAM observed:** `0.96 GiB` free at preflight (caused 6 timeouts in `int-r1`), `1.81 GiB` free during standalone `int-grs-rerun` (`16/16` in `23s`).
- **Git & candidate (before & after):** `Trupesh2` at `ca2027e5718f7b664b32426f5fcdae943bf48c8e`, `26` modified + `3` added + `0` deleted + `0` staged, `11` annotated tags, `1,118` historical untracked (`6944461c0855610e5806decabffce10fa41881d30da9f612da4967bbb6fa28f2`), candidate fingerprint `58135f3dbfef3f6053fbab9c4f0dd2fcf1d56c187edb3ae173223046f1f2170c` (`matchesExpected: true`).
- **Sealed M3 packages:** `32/32` packages, `5,797/5,797` entries verified (`0` bad, `0` missing, `0` duplicates).
