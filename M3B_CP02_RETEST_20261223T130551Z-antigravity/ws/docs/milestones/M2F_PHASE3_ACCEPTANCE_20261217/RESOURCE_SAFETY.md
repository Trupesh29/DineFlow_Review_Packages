# Protected Resources and Cleanup

## Inventory boundary

The first read-only inventory preceded mutation-capable verification at `2026-12-17T05:02:41.741Z`; the final inventory followed all executed checks at `2026-12-17T05:26:21.461Z`. It lists all databases on the three DineFlow PostgreSQL containers, fingerprints rows in protected persistent databases, and records container identities, state/ports, volumes, networks, and host listeners/processes.

Files:

- [Before inventory](evidence/phase3-before-inventory.json)
- [Final after inventory](evidence/phase3-final-after-inventory.json)
- [Before host listeners](evidence/host-preflight.json)
- [Final host listeners](evidence/host-phase3-final-after.json)
- [Comparison](evidence/resource-comparison-phase3-final-after.json)

The comparison found no added or removed database, protected table fingerprint difference, container identity/state/port difference, volume/network difference, or host listener/process difference. All pre-existing disposable databases remained listed. `dineflow_ramanam`, `dineflow_dev`, `dineflow_test`, and `dineflow_m1a_spike` fingerprints matched their initial values.

## Owned run resources

| Run | Owned database | Cleanup |
|---|---|---|
| `20261217T050900Z-04725319` | `dineflow_verify_m2f3_20261217t050900z_047` | DB removed; absent on post-cleanup query |
| `20261217T050945Z-c9272f18` | `dineflow_verify_m2f3_20261217t050945z_c92` | DB removed; absent on post-cleanup query |
| `20261217T051116Z-bbb2b7a8` | `dineflow_verify_m2f3_20261217t051116z_bbb` | DB removed; absent on post-cleanup query |
| `20261217T051156Z-6484f1de` | `dineflow_verify_m2f3_20261217t051156z_648` | DB removed; absent on post-cleanup query |
| `20261217T051447Z-5fc09e5c` | `dineflow_verify_m2fi_20261217t051447z_5fc09` | DB removed; absent on post-cleanup query |
| `20261217T051739Z-892dba73` | `dineflow_verify_m2fr_20261217t051739z_892dba73` | API process, owned Nginx container and DB removed; runner reports PASS |
| `20261217T052454Z-6dbbef0c` | `dineflow_verify_m2fd_20261217t052454z_6dbbe` | DB removed; absent on post-cleanup query |

No ownership secret or proof hash was recorded. Cleanup was driven by `ResourceRegistry` and verified against the resident marker before dropping each database. The existing historical disposable databases were preserved.

## Repository and artifact safety

`git diff --quiet` was clean on tracked application source after verification. Existing user-owned untracked files and evidence directories were left untouched. The new M2F verifier's original evidence remains in its unique `docs/evidence/verification-runs/M2F_RAMANAM/20261217T051739Z-892dba73/` run directory; the focused acceptance package contains a copy of only its manifest, Playwright status, and screenshots, each SHA-256 recorded.

No tag, source commit, migration, persistent seed, push, merge, or hosted CI action was performed.
