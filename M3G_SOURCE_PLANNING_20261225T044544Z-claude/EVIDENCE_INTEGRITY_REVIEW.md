# Evidence integrity

Every indexed file of every earlier M3 package was hashed again, before and after writing.

| | Expected | Found |
|---|---|---|
| Packages | 60 | 60 |
| Entries | 9,925 | 9,925 |
| Exact | 9,923 | 9,923 |
| Known differences | 2 | 2 |
| Missing, duplicate, outside the folder | 0 | 0 |

**The two known files** were checked in memory only. Without the four added spaces, both have their indexed hash:

1. `M3C_FINAL_FREEZE_20261224T112136Z-antigravity/RESOURCE_RECONCILIATION.md`, 9 lines
2. `M3D_COMBINED_INDEPENDENT_20261224T144924Z-antigravity/EXECUTIVE_RESULT.md`, 29 lines

The three M3F packages named in your order have the index hashes and counts you gave.

**Not verified, and not claimed:** `R04_HANDOFF_ENV_20261223T065624Z-claude` (7 of 22 changed living files), and the other index formats of `R04_DIAGNOSIS_20261222T141310Z-codex` and `PUB_R04_PRIVATE_PUSH_20261223T090030Z`. They were read as background only.

Lists: `evidence/packages.json`, `evidence/packages-after.json`.
