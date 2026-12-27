# Resource reconciliation

| Resource | Before 15:21 and after 15:31 UTC |
|---|---|
| Branch, HEAD, tree, parent | Trupesh2, 04330d63…, 8bf598e5…, b2ae0314…: as expected and unchanged |
| Changed or staged files | 0 |
| Older untracked files | 1,118 names, 6944461c…: unchanged (names, not contents) |
| Tags | 11, be16d318…: unchanged |
| Protected databases | 95 tables (39, 27, 27, 2), 12 older test databases, 0 sequences: identical, also to the end of the M3D author run |
| Real Ramanam | Ten migrations; the M3D one not applied |
| Docker | 3 running, 3 stopped containers, 19 volumes, 6 networks: unchanged |

Databases were read twice, in sessions that default to read-only (confirmed `on` for each server), counts and hashes only. No build, test, migration, install, container start or database write took place.
