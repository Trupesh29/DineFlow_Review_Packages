# Before and after

| Check | Result |
|---|---|
| protected databases identical (95 tables) | yes |
| the new migration is not applied to the real Ramanam database | yes |
| sessions on them were read-only | yes |
| exactly the named files changed in this phase | yes |
| candidate is exactly the named cumulative list | yes |
| 1118 earlier untracked files unchanged | yes |
| nothing staged | yes |
| HEAD, tree, refs and tags unchanged | yes |
| containers, volumes and networks identical | **NO** |
| every earlier review package as before; only the two known mismatches | yes |
| the eleven migrations are untouched | yes |
| no contract, migration or schema file changed | yes |
| schema.prisma, lockfile and dependencies untouched | yes |

Protected tables: 95. Earlier packages: 72, 12291 files, 12289 exact, 2 known.

**The one NO:** containers, a network and a port of `F:\DataObservability` were started and stopped by someone else meanwhile (`evidence/resource-diff.json`). Everything of DineFlow is the same. My own server, volume and network are removed. The throw-away copy with the candidate is kept for C2.
