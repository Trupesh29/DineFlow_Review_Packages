# M3D Evidence Integrity Review

- **41 historical M3 packages checked (`6,888` entries):** `6,887` exact SHA-256 matches, `0` missing, `0` duplicates, `1` known benign mismatch:
  - `M3C_FINAL_FREEZE_20261224T112136Z-antigravity/RESOURCE_RECONCILIATION.md`: expected `bc7948f1fea80a13dab4de188c33aa7ba2e6fe5e80061be783f0e10263ebd917` (`1,201` B), actual `6fd5ac07ac3adebedebb8fb2b5fb6115d0d4725c57e331d145634807f2ff6d38` (`1,237` B). Stripping 4 leading spaces from 9 non-empty lines reproduces the original digest in memory. Historical file untouched.
- **Author packages verified:** `M3D_COMBINED_AUTHOR_20261224T140119Z-claude` (`425` entries, `6d96d94a9203cb665c1aa13baa4aa615fe186314b3cff8bcbae7c91e3c925b17`), `CP08` (`98`), `CP09` (`173`), `CP10` (`169`), `CP11` (`133`).
- **Known R04-era qualifications preserved:** `R04_HANDOFF_ENV_20261223T065624Z-claude` (`7/22` living test-env logs/backups), `R04_DIAGNOSIS_20261222T141310Z-codex` & `PUB_R04_PRIVATE_PUSH_20261223T090030Z` (alternate index schemas).
