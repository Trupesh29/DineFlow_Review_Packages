# M3D Evidence Integrity Review

## 1. M3C Freeze Package Mismatch (`M3C_FINAL_FREEZE_20261224T112136Z-antigravity`)
- **File:** `RESOURCE_RECONCILIATION.md`
- **Index expected SHA-256:** `bc7948f1fea80a13dab4de188c33aa7ba2e6fe5e80061be783f0e10263ebd917` (`1,201` bytes)
- **Current raw SHA-256:** `6fd5ac07ac3adebedebb8fb2b5fb6115d0d4725c57e331d145634807f2ff6d38` (`1,237` bytes, `+36` bytes)
- **Timestamps:** `EVIDENCE_INDEX.json` `mtime`: `2026-12-24T11:23:11.306Z` | `RESOURCE_RECONCILIATION.md` `mtime`: `2026-12-24T11:29:12.868Z` (~6 minutes post-seal; timestamps are NOT proof of actor).
- **In-memory exact reconstruction:** Stripping exactly `4` leading ASCII spaces from each of the `9` non-empty lines (`9 × 4 = 36` bytes) reproduces **`bc7948f1fea80a13dab4de188c33aa7ba2e6fe5e80061be783f0e10263ebd917`** byte-for-byte.
- **Impact assessment:** Pure post-seal formatting/indentation change (**zero semantic change; zero product acceptance impact**). Evidence immutability incident only. Historical file and index were **NOT** edited or resealed.
- **Recommended owner disposition:** Acknowledge as benign post-seal indentation incident in the M3D decision record without mutating the historical M3C freeze package.

## 2. Three R04-Era Discrepancies (Independently Verified on Disk)
1. **`R04_HANDOFF_ENV_20261223T065624Z-claude` (`idxSha: abfe5c0a0d8006d3a711d4ac4fd5d887e804a880ae3f9c0da6756a2d3fb189ee`):** `22` entries, `0` missing, **`7` bad hashes** (samples: `backups/SHA256SUMS`, `ENVIRONMENT_READINESS_PLAN.md`, `logs/env-actions.log` — expected drift from living test-environment logs/backups updated during the owner-approved physical phone test & closeout).
2. **`R04_DIAGNOSIS_20261222T141310Z-codex` (`idxSha: ecd61b6069d9ac448c7a0d94d3b0dc2daca8fa13bafb85c2d8c09fb3513ab281`):** Uses a non-`files[]`/`entries[]` index schema (not corrupted; schema difference from M3 convention).
3. **`PUB_R04_PRIVATE_PUSH_20261223T090030Z` (`idxSha: 60b6ce7288a8971c13179a2afbd1284f2d0766a89df82342f13646da624fc091`):** Uses a non-`files[]`/`entries[]` index schema (not corrupted; schema difference from M3 convention).

## 3. Cumulative M3 Package Inventory
- **35 M3 packages, 5,876 indexed entries:** `5,875` exact SHA-256 matches, `1` indentation mismatch (`M3C_FINAL_FREEZE/RESOURCE_RECONCILIATION.md` above), `0` missing, `0` duplicates.
