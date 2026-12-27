# M2G Resource Safety — Final Reconciliation

**Accepted source SHA:** `6a4a8da890d3a818154bc6830bd54cfe97249bd4`.

## Protected databases and historical files

A read-only consistent `REPEATABLE READ` comparison verified the connected database identities and all 89 protected tables. The current values match both historical serialization methods: 89/89 pre-method values, 89/89 post-method values, zero row-count/table mismatches. The original 57 exact-hash differences were caused by different JSON row serialization and aggregation delimiters; both methods were reproduced against the same current snapshots. A controlled disposable-row change was also detected in the earlier independent evidence.

All 120 paths in the independent historical SHA-256 manifest were rechecked after final execution: 120 matches, zero mismatches. The Ramanam menu PDF hash is unchanged.

The original 2026-12-17 database-list baseline predates the older M1A disposable database `dineflow_verify_m1a_20261216t151000z_f05real1`. That database is present in the immediate final-M1/M2G baseline captured at 2026-12-18 08:35 UTC; it was intentionally preserved. Current post-run database lists match that immediate baseline, and the database was not deleted or altered by these checks.

## Docker, listeners and tags

Between the immediate final-M1/M2G baseline and the post-verification snapshot, the same 4 containers, 3 images, 17 volumes, 6 networks and watched listeners remained. The comparison recorded no additions/removals or listener PID change. M2D, M2E, M2F, M2G master/responsive, M1 and alternate-order manifests list only run-owned cleanup and report success.

The seven previously verified annotated tags retained identical tag objects and peeled commit targets. The new annotated `m2g-verified` tag object `c54a7c52523b697f254ee0857cc6edc5626b8a10` peels to the exact accepted source SHA. `machine-evidence/tag-verification.json` records this and confirms every prior tag object/target. No prior tag was moved.

## Evidence

- `resource-after.json`: immediate post-final-M1/M2G baseline.
- `resource-after-final-runs.json`: read-only inventory after M2D/E/F, master, alternate-order and responsive checks.
- `fingerprint-after-final-runs.json`: both hash methods and current protected DB lists.
- `resource-reconciliation.json`: machine comparison result, PASS.
- `historical-file-checks-final.json`: 120/120 historical file checksum results.
- `machine-evidence/`: copied run manifests, reports and cleanup evidence.

The original audit's Docker daemon restart changed the generated default bridge-network ID and `com.docker.backend` PID between its earlier pre/post snapshots; named project resources remained. The final immediate-baseline comparison shows no such changes.
