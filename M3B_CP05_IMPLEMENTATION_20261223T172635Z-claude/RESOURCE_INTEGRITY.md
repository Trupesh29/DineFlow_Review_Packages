# Resources

| Resource | Before and after |
|---|---|
| Protected tables | 95 (39, 27, 27, 2): identical by two hash methods, structure included |
| Historical databases | 12: identical |
| Migration checksums of the original database | 10: identical |
| Containers | 3 running, 3 stopped: identical |
| Volumes, networks | 19, 6: identical |
| Git | HEAD, 26 refs, 11 tags identical; nothing staged |
| Earlier untracked files | 1,118 identical |
| Sealed packages | 13 with 1,692 files, 0 bad |

- Every database session for these comparisons was opened read-only.
- Tests used own, marked, disposable databases on the test server and one own server on a random port. All removed: `evidence/cleanup.json`.
- The candidate was built and tested only in copies outside the repository. The repository itself holds only the source changes.
- Disk stayed far above the required minimum.

Result: `evidence/reconciliation.json` (`node tools/close.mjs reconcile`). Raw: `evidence/protected-*.json`, `files-*.json`, `resources-*.json`, `provenance-*.txt`, `packages-*.txt`.
