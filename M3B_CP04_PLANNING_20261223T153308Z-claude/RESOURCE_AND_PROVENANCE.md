# Baseline, resources and provenance

## Baseline: identical before and after

| Item | Required | Before | After |
|---|---|---|---|
| Branch | `Trupesh2` | same | same |
| HEAD | `397f6091f7710143020a668afdac48d2c8800f4c` | same | same |
| Tree | `fe177c1f6002e7c65150b62e6a79e28bb5a624d5` | same | same |
| Parent | `a30c4a650020d1c03db7f77d5741faa18b54f2ea` | same | same |
| Tracked changes / staged | 0 / 0 | 0 / 0 | 0 / 0 |
| Tags | 11 | 11 | 11, same objects |
| Untracked files | 1,118 | 1,118 | 1,118 |
| Untracked path hash | `6944461c0855610e5806decabffce10fa41881d30da9f612da4967bbb6fa28f2` | same | same |

The path hash is SHA-256 of the sorted paths joined by newlines, without a final newline. Full output: `evidence/provenance-before.txt`, `evidence/provenance-after.txt`. It covers untracked **paths**, not a fresh hash of their contents.

## Sealed packages, every indexed file rehashed

| Package | Files | Mismatches |
|---|---|---|
| M3B_CP03_20261223T131701Z-claude | 865 | 0 |
| M3B_CP03_REVIEW_20261223T150824Z-antigravity | 213 | 0 |
| M3B_CP03_FREEZE_20261223T152704Z-antigravity | 7 | 0 |
| M3A_20261223T093930Z-claude | 45 | 0 |
| M3A_FREEZE_20261223T110544Z-antigravity | 7 | 0 |
| M3A_INDEPENDENT_20261223T105542Z-antigravity | 6 | 0 |

Output: `evidence/package-hashes.txt`. The review package also holds a working copy (`ws`) that its index does not list. I did not check or change it. My first attempt to list it stopped at a protected cache folder there; it only read.

The CP03 diff hash `feac13e2…` is taken from the freeze record. The current clean tree has no such diff, so it was not recomputed.

## Resources

- **Docker**, listed only: `dineflow-postgres-dev`, `dineflow-postgres-test`, `dineflow-m1a-postgres` running; `dineflow-r04env-pg-0656`, `dineflow-r04k-pg-0541`, `dineflow-local-proxy` stopped; 19 volumes, 6 networks. Same before and after.
- **Databases**: no connection was made. **No new fingerprint is claimed.** The last evidence for the 95 tables, 12 historical databases and 10 migrations is CP03's `RESOURCE_RECONCILIATION.json`.
- **Free space** in MiB, before to after: C 54,783 to 53,309; D 58,311 to 58,311; F 52,901 to 52,901. All are above the minimum of 8, 5 and 10 GiB. I wrote only small text files on C, so other programs caused that drop.

## What was written

- This package.
- Small helper scripts and notes in the session's temporary folder on C.

Nothing else. No code, test, migration, dependency, tracked document, configuration, commit, tag, push or deployment. No application test was run.

## Method

`git` ran with optional locks off. Quotations were compared with their source files by script, and every code citation was opened and checked against commit `397f6091`.
