# Resources

| Resource | Before and after |
|---|---|
| Protected tables | 95 (39, 27, 27, 2) identical by two hash methods, structure included |
| Historical databases, applied migrations | 12 and 10 identical |
| Containers | 3 running, 3 stopped: identical |
| Volumes, networks | 19, 6: identical |
| Git | HEAD, 26 refs, 11 tags identical; nothing staged |
| Earlier untracked files | 1,118 identical; list hash 6944461c…28f2 |
| Sealed packages | 14 with 2,429 files: 0 missing, 0 changed, 0 duplicate |
| Repository | Only 3 tracked files, the gate registry and 2 new files differ from the CP05 candidate |

- All sessions for these comparisons were read-only.
- Own resources were disposable and are removed (`evidence/cleanup.json`). One database left by the lane I stopped was identified by its ownership marker, had no connections, and was removed by its exact name.
- Heavy suites ran one after another. Free disk stayed above 49 GiB on every drive.

Result: `evidence/reconciliation.json`.
