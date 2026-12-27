# Resource and Cleanup Report

## Protected inventory

Read-only inventory snapshots were recorded before execution and after standalone Stage 7, the full M1 attempt, the M1A forged-context probes, and all final probes. [`inventory-comparison-final.json`](evidence/inventory-comparison-final.json) reports:

- No protected fingerprint differences.
- No database inventory differences.
- The same four pre-existing containers before and after.
- Persistent `dineflow_m1a_spike.test_records` remains `4|10396bd7724d3e1e2b0051882ad20561`.
- Ramanam remains the only active demonstration dataset. Its seven migration records and 106 seeded menu items were unchanged.

The snapshots also fingerprinted `dineflow_dev` and `dineflow_test`. No protected database was reset, migrated, reseeded, truncated or dropped.

## Run-owned resources

| Workflow | Newly owned resources | Cleanup result |
|---|---|---|
| `pnpm test:int` | `dineflow_verify_int_20261216t130028z_9d7d902e` | Removed by harness |
| Alternative integration | `dineflow_verify_int_20261216t130726z_b8bfeb02` | Removed by harness; manifest `ok: true` |
| Populated upgrade | `dineflow_verify_m2fupg_20261216t131303z_d2debdc9` | Removed by registry |
| M2E browser | `dineflow_verify_m2er_20261216t131659z_860f6595`, API process and nginx container | Removed; manifest `ok: true` |
| M2F browser | `dineflow_verify_m2fr_20261216t132117z_a4895741`, API process and nginx container | Removed; manifest `ok: true` |
| M1 Stage 7 | `dineflow_verify_m1a_20261216t132320z_ecda4f4b` and four processes | Removed; manifest `ok: true` |
| Full M1 attempt | Node 24.24.0 ephemeral container | Stopped and auto-removed; manifest cleanup `ok: true`; no DB/network created |
| M1A guard timeout probe | `dineflow_verify_m1a_20261216t140616z_a2074a58` | Removed by registry |
| M1A guard negative cases | `dineflow_verify_m1a_20261216t150104z_3499a43e` | Real marker restored, then DB removed; registry `ok: true` |
| Stale close/browser probes | Unique `dineflow_verify_m2fr_*` databases and `dineflow-m2f-stale-*` nginx containers | All removed by registry, including failed discovery/eligibility attempts |

Older pre-existing disposable databases remain present and were not deleted. The full M1 `clean-src-20261216T132925Z-82f8d2d8` staging directory was absent after execution. Shared pnpm caches were left untouched.

## Repository preservation

No application source, historical migration, dependency manifest, Git tag or existing milestone evidence was changed. `Ramanam_Menu.pdf` and unrelated pre-existing untracked R03 evidence remain untouched. The audit did not push remotely or run hosted CI.
