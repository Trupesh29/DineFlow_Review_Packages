# Input provenance, checked before the first edit

| Item | Expected | Found |
|---|---|---|
| Branch, HEAD | Trupesh2, d4c46dd31eadd984859d4cf5938c61ce4b09edf3 | same |
| Tree, parent | 0fe43f00…d9c2, 397f6091…800f4c | same |
| CP05 candidate | 39 modified, 15 added, 0 deleted, `b8d60133a0a20c7d8c6403b2563bbf989e7817da106e4f5aa3e45c221d28b68e` | same, byte for byte against the sealed manifest |
| Staged | 0 | 0 |
| Refs, tags | 26, 11 | same |
| Earlier untracked files | 1,118, list hash 6944461c…28f2 | same |
| Sealed packages | 14 with 2,429 files | 14 with 2,429; 0 missing, 0 changed, 0 duplicate |
| Protected tables, historical databases, migrations | 95, 12, 10 | identical to the end of CP05 |

- **Snapshot of the original candidate:** all 54 files byte for byte, the tracked diff and a manifest in `evidence/original-candidate/`.
- **Packages:** `evidence/packages-before.json` (`node tools/packages-strict.mjs`).
- **Baselines:** `evidence/protected-before.json`, `files-before.json`, `resources-before.json`, `provenance-before.txt`.

**Hashing.** `sha256Bytes` is the hash of the bytes on disk. `sha256Lf` is taken after CRLF is replaced by LF. The candidate fingerprint is the hash of the sorted lines `sha256Lf  path` of all changed files, joined by LF without a final newline, as in CP05.
