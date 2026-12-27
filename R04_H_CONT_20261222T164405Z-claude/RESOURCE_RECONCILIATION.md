# Resource reconciliation

Snapshots `evidence/preflight/before.json` and `after.json`; comparison
`compare-before-vs-after.json`.

| Item | Result |
|---|---|
| `dineflow_ramanam`, `dineflow_dev`, `dineflow_test`, `dineflow_m1a_spike`: rows, columns, indexes, constraints, sequences, relation/schema/database/default ACLs, triggers, functions, enums | identical |
| 12 other pre-existing databases (verify DBs) on the three clusters: data and catalog | identical |
| Cluster roles and database lists | identical |
| Containers (4), volumes (17), networks (6), loopback listeners 5433/5434/5435 | identical |
| 10 tags; all refs except the correction branch | identical (branch `595dec4` → `72d1af4`) |
| 120 historical evidence hashes | 0 mismatches |
| 1118 pre-existing untracked files (names and sha256) | identical |
| 176 dist files | restored from the earlier `dist-backup`; identical to preflight |
| Packages R04P01, R04_DIAGNOSIS, R04_H (all files) | identical |

**Owned resources, all removed:** diagnostic disposable DBs and nginx containers (harness-lib
registry; `cleanup.ok` in each `evidence/diag/*/manifest.json`), the owned regression runtime
(`cleanupOk true`), gate resources (gate reconciliation PASS), the temporary git worktree for
`9ce0f7c` (`git worktree remove` failed on Windows long paths; the directory was then removed with
`rmdir`, and the main workspace was re-verified), the repro spec folders (copies in
`evidence/repro/`), and the regression runtime's credentials directory.

The baseline difference already documented stands: the original R04P01 audit runtime is gone
(previous package, INCIDENT_R04_RUNTIME_REMOVAL.md). Nothing was reconstructed.

No Docker, network or firewall setting was changed. Diagnostic listeners were loopback only; the
official gate and `verify:m2f:ramanam` use the harness's own bindings.
