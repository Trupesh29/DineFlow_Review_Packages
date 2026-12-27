# Resource reconciliation

`preflight.mjs compare before after`: protected databases (4), other databases (12), roles, clusters, containers (4), volumes (17), networks (6), listeners, tags (10), historical files (120, 0 mismatches), untracked files (1118), `dist` (176 files) and five earlier packages unchanged. The only difference is the branch ref:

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
  "refs/heads/fix/r04-h-correction commit 72869fe98764a0dceffd66388afac14b12538239 ",
  "refs/heads/fix/r04-h-correction commit 08d8c29645e43e13444621644b77205d09763489 "
 ],
 "historicalMismatches": [],
 "untracked": [],
 "dist": {},
 "packages": {}
}
```

Git-ignored gate evidence under `docs/evidence/verification-runs/` was added by the gate and kept. Owned resources removed: disposable test databases, two browser runtimes, latency-run databases and nginx containers. No listener remains on the ports used.

Retained: `F:\DineFlow-Audit-Runtime\R04HI_20261222T185908Z-r04hi` (logs and closed state, no secrets file).
