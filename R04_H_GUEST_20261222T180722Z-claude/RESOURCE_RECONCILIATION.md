# Resource reconciliation

`preflight.mjs compare before after`: protected databases (4), other databases (12), roles, clusters, containers (4), volumes (17), networks (6), listeners, tags (10), historical files (120, 0 mismatches), untracked files (1118), `dist` (176 files) and four earlier packages unchanged. The only difference is the branch ref:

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
  "refs/heads/fix/r04-h-correction commit 72d1af49202b814451f3815f0b3b934964ded3cd ",
  "refs/heads/fix/r04-h-correction commit 72869fe98764a0dceffd66388afac14b12538239 "
 ],
 "historicalMismatches": [],
 "untracked": [],
 "dist": {},
 "packages": {}
}
```

Git-ignored gate evidence under `docs/evidence/verification-runs/` was added by the gate and kept. Owned resources removed: browser runtime container, volume and processes; latency-run databases and nginx containers; the stopped launch's container and source copy.

Retained: `F:\DineFlow-Audit-Runtime\R04HG_20261222T180722Z-r04hg` (logs and closed state, no secrets file).
