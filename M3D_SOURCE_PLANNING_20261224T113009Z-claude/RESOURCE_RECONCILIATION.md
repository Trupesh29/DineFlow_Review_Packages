# Resource reconciliation

| Resource | Before (11:30:30Z) | After (11:37:10Z) |
|---|---|---|
| Branch, HEAD, tree | Trupesh2, b2ae0314…, 876fdd2b… | Same |
| Changed / staged files | 0 / 0 | Same |
| Untracked files | 1,118, list hash 6944461c… | Same |
| Refs / tags | 26 / 11, same hashes | Same |
| Containers | 3 running, 3 stopped | Same |
| Volumes / networks | 19 / 6 | Same |
| Review packages | 56 with an index, 8,675 entries | Byte-identical result |

Full text: `evidence/provenance-before.txt`, `evidence/provenance-after.txt`. The untracked comparison covers file names, not contents.

Databases: three opened (`dineflow_ramanam`, `dineflow_dev`, `dineflow_test`), only in read-only transactions, counts only. The M1A database and the stopped containers were not opened. No migration, test, build or install ran.

## Differences that existed before this work

| Package | Finding |
|---|---|
| `M3C_FINAL_FREEZE_20261224T112136Z-antigravity` | `RESOURCE_RECONCILIATION.md` differs from its index (indexed `bc7948f1…`, now `6fd5ac07…`). It was modified at 16:59:12 local; the index dates from 16:53:11. Removing four leading spaces from each line gives exactly the indexed hash, so only indentation was added after sealing. Not repaired; the package owner decides |
| `R04_DIAGNOSIS_20261222T141310Z-codex`, `R04_HANDOFF_ENV_20261223T065624Z-claude`, `PUB_R04_PRIVATE_PUSH_20261223T090030Z` | Older packages with missing, changed or unreadable index entries. Listed in `evidence/packages-before.json`; not examined here |

All other M3 packages match their indexes.
