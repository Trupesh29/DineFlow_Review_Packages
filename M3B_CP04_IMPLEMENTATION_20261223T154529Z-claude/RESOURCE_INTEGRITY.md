# Resource integrity

| Item | Before | After |
|---|---|---|
| Commit, tree, branch, 11 tags, 26 refs | as required | same |
| Staged | 0 | 0 |
| Tracked changes | 0 | 5, all in the manifest |
| Untracked | 1,118 | 1,123: the same 1,118 with the same contents, plus 5 new files |
| Protected tables, read-only fingerprint | 95, no difference | 95, no difference |
| 12 historical databases, 10 migrations, 120 evidence files | recorded | same |
| Containers / volumes / networks | 6 / 19 / 6 | 6 / 19 / 6, same names |
| 8 sealed packages, 1,161 indexed files | no mismatch | no mismatch |

Fingerprints are fresh (`evidence/protected-before.json`, `protected-after.json`), taken with the approved tool in read-only sessions. Machine-readable: `RESOURCE_RECONCILIATION.json`.

**Created and removed by this run:** one container, one volume, one network (`dineflow-m3b-cp04-ec044fc1-*`) and one marked database on port 5435 for each API run. None remains.

**Left on disk:** this package, and scratch copies in the session's temporary folder. Free space stayed above 50 GiB on C, D and F.

**Secrets:** `tools/secret-scan.mjs` found no password and no cookie. The longer strings it lists are package names. The release reason in the tests is invented text.
