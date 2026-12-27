# M2H — Resource Safety Policy & Reconciliation

Observed artifact: [evidence/resource-reconciliation.json](evidence/resource-reconciliation.json) (acceptance run `20261220T172029Z-580e7800`).

## Ownership & Protected Resources

All mutating verification runs provision uniquely named disposable PostgreSQL databases on `127.0.0.1:5435` (and M1A disposable DBs on `dineflow-m1a-postgres`) with a per-run 64-hex cryptographic ownership proof persisted in `_dineflow_verify._dineflow_verify_ownership`. Cleanup refuses to drop any target without matching marker verification.

### Protected Databases Fingerprinted (89 Tables Total, 0 Diffs)

| Container | Database | Protected Tables Fingerprinted | Before = After |
|---|---|---:|---|
| `dineflow-postgres-dev` | `dineflow_ramanam` | 33 | Yes (0 diffs) |
| `dineflow-postgres-dev` | `dineflow_dev` | 27 | Yes (0 diffs) |
| `dineflow-postgres-test` | `dineflow_test` | 27 | Yes (0 diffs) |
| `dineflow-m1a-postgres` | `dineflow_m1a_spike` | 2 | Yes (0 diffs) |

### Preexisting Cluster Databases (All Preserved)

- `dineflow-postgres-dev`: `dineflow_dev`, `dineflow_ramanam`, `postgres`
- `dineflow-postgres-test`: `dineflow_test`, `postgres`, plus the 10 preexisting `dineflow_verify_*` DBs (`int` × 4, `m2fr` × 2, `ram` × 2, `ui` × 2)
- `dineflow-m1a-postgres`: `dineflow_m1a_spike`, `dineflow_verify_m1a_20261213t132527z_02ea452a`, `dineflow_verify_m1a_20261216t151000z_f05real1`, `postgres`

### Historical Files & Verified Tags

- **Historical files checked:** `120` before, `120` after, `0` mismatches.
- **Verified annotated tags (8/8 intact before and after):**
  - `m1-foundation-verified`: tag `fc3d8ec935be64ece8761cc64e2f9cdc8a4fabfd` → commit `6fea9d5e71eb1c3b348e765544a32836a7f35d9e`
  - `m2b-verified`: tag `4c9beb5cbf423d732b9a6f96f1c891fc90574e2c` → commit `4814721a135a618fd0ff2e1e2066804fd9c5f3fc`
  - `m2c-verified`: tag `d3c10fda2dfca34792c5943b0791afa5257b67d7` → commit `b5f3fd73618dd7c5d27e1aee6d29f6cd6d02597c`
  - `m2d-verified`: tag `258a4bc5ee040c8563b47a33397cd0a6448c7dfe` → commit `ca21679b778e5d7c023dc20e9fc489c93efd31b9`
  - `r03-verified`: tag `fd142c8e89901c9c9c7176a872c463094b043ad0` → commit `df56bec5a9f49ccd086b772e6ed2e4e7fff35577`
  - `m2e-verified`: tag `e936ca65b629fc736c5519a75da27e45c9bd8c38` → commit `cd5ba1a3816d53c452b88ef05b960cc1f9656fdb`
  - `m2f-verified`: tag `80fb0bbc415fcbbd8fcc9614acc2fa53476b97b7` → commit `90210fbeebe683865931c1b26960edf82fb1b00c`
  - `m2g-verified`: tag `c54a7c52523b697f254ee0857cc6edc5626b8a10` → commit `6a4a8da890d3a818154bc6830bd54cfe97249bd4`

### Storage Preflight (`2026-12-20T17:20:29.507Z`)

| Drive | Free | Total | Min Required | Status |
|---|---:|---:|---:|---|
| `C:\` | `52.52 GB` | `274.52 GB` | `8 GB` | `PASS` |
| `D:\` | `58.04 GB` | `100.10 GB` | `5 GB` | `PASS` |
| `F:\` | `54.85 GB` | `100.10 GB` | `10 GB` | `PASS` |

## Scope Limitation

Dual-method SQL row/content hashes prove zero data/row mutations on protected tables, and historical file checksums prove immutable historical artifacts; row hashes alone do not verify external DDL, sequence, or privilege metadata.
