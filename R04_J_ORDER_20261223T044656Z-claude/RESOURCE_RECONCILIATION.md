# Resource reconciliation

`preflight.mjs compare before after`: protected databases (4), other databases (12), roles, clusters, containers (4), volumes (17), networks (6), listeners, tags (10), historical files (120, 0 mismatches), untracked files (1118), `dist` (176 files) and seven earlier packages, including Codex's, unchanged. The only difference is the branch ref:

```json
{
 "protected": [],
 "otherDatabases": [],
 "roles": [],
 "clusters": [],
 "containers": [],
 "volumesRemoved": [],
 "volumesAdded": [],
 "networksChanged": [],
 "listeners": [],
 "tags": [],
 "refs": [
  "refs/heads/fix/r04-h-correction commit 08d8c29645e43e13444621644b77205d09763489 ",
  "refs/heads/fix/r04-h-correction commit 469ebadd5271a622ea0c83f8c7517f015b1380f7 "
 ],
 "historicalMismatches": [],
 "untracked": [],
 "dist": {},
 "packages": {}
}
```

The gate added git-ignored evidence under `docs/evidence/verification-runs/`, which is kept. Owned disposable databases, containers, volumes and browser runtimes were removed.

Retained: `F:\DineFlow-Audit-Runtime\R04J_20261223T044656Z-r04j` (logs and closed state, no secrets file).
