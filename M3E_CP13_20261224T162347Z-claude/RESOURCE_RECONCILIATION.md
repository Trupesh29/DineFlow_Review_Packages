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
| containers, volumes and networks identical | yes |
| every earlier review package as before; only the two known mismatches | yes |
| the eleven migrations are untouched | yes |
| no API code, contract, schema, lockfile or dependency changed | yes |
| schema.prisma, lockfile and dependencies untouched | yes |

Protected tables compared: 95. M3 packages: 46, 7217 indexed files, 7215 exact.

The two known mismatches, left as found: `mismatch M3C_FINAL_FREEZE_20261224T112136Z-antigravity/RESOURCE_RECONCILIATION.md`, `mismatch M3D_COMBINED_INDEPENDENT_20261224T144924Z-antigravity/EXECUTIVE_RESULT.md`.

This run's own server, volume and network were removed (`evidence/cleanup.json`).
