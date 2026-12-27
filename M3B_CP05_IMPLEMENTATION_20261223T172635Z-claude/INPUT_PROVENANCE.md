# Input provenance

| Item | Expected | Found |
|---|---|---|
| Branch, HEAD | Trupesh2, d4c46dd31eadd984859d4cf5938c61ce4b09edf3 | same |
| Tree | 0fe43f00b7d94b92fa05879f87a01b89659bd9c2 | same |
| Parent | 397f6091f7710143020a668afdac48d2c8800f4c | same |
| Modified, staged at entry | 0, 0 | 0, 0 |
| Tags | 11 | 11 |
| Earlier untracked files | 1,118, list hash 6944461c…28f2 | same |
| Sealed packages | 13 with 1,692 files | 13 with 1,692, 0 bad, before and after |
| Protected tables | 95 | 95, identical to the record |

Raw output: `evidence/provenance-before.txt`, `packages-before.txt`, `protected-before.json`, `files-before.json`, `resources-before.json`.

The 57 checks come from the sealed review file `M3B_CP05_BLUEPRINT_REVIEW_20261223T170956Z-antigravity/VERIFICATION_MATRIX.csv`; the 63 tests from the sealed planning file `LEGACY_TEST_MIGRATION.csv`; the 31 gate tests from `M3A_20261223T093930Z-claude/REQUIREMENTS_REGISTRY.json` plus M3-I-SYNC-03. The ledger `evidence/TRACEABILITY_LEDGER.md` was written before the first repository edit.
