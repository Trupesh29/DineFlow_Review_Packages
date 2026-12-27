# Resources before and after

| | Result |
|---|---|
| HEAD, tree, refs, 11 tags | unchanged; nothing staged |
| CP06 candidate | 22 of its 25 files untouched, 3 changed again by CP07 |
| Protected databases | 95 tables (Ramanam 39, dev 27, test 27, M1A 2), 12 older databases, 10 migrations identical, read-only sessions |
| Containers, volumes, networks | 6, 19, 6 identical |
| Older untracked files | 1,118 unchanged, list hash `6944461c…` |
| Review packages | 30 M3 packages, 5,481 files, all intact before and after |
| Dependencies, lockfile, schema, migrations | unchanged |
| Own server, volume, network, temporary databases | removed, none left |

**Computer during the cycle:** 6 of 215 samples above 70 % CPU; every step waited for a quiet computer first. No test hit a time limit.

**Left out:** application logs (private), routine screenshots, the file lists inside the two resource snapshots, scratch copies.
