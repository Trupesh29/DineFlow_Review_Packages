# Resources before and after

| | Result |
|---|---|
| HEAD, tree, refs, 11 tags | unchanged (`ca2027e…`, `28be307…`); nothing staged |
| Protected databases | 95 tables, 12 older databases and 10 migrations identical, read in read-only sessions |
| Containers, volumes, networks | 6, 19, 6 identical; the same three running and three stopped |
| Older untracked files | 1,118, unchanged, list hash `6944461c…` |
| Dependencies, lockfile, schema, migrations | unchanged; `apps/api/package.json` differs only in its test list |
| Own server, volume, network, temporary databases | removed, none left |

**Package count.** You name 20 packages with 4,508 files. The folder holds 29 M3 packages with 5,041. The difference is exactly the nine packages of CP01, CP02 and M3_PRE (533 files), which the freeze did not count. All 29 are complete and unchanged. With this one there are 30, or 21 in your way of counting.

**Left out of this package:** application logs (private), routine screenshots of the M2 tests, and the file lists inside the two resource snapshots.
