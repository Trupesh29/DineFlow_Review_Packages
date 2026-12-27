# Rollback plan (PUB-04E.2)

Use this only if the owner asks to revert. The rollback is scoped to one target at a time.

## Backups (in `backups/`, protected and owner-only)
| File | Restores | Entries (validated) |
|---|---|---|
| T1.icacls.acl | PrePublication_20261222T093734Z | 10/10 |
| T2.icacls.acl | PUB04_20261222T094621Z | 16/16 |
| T3.icacls.acl | PUB04D_20261222T095300Z-codex | 85/85 |
| T4.icacls.acl | PUB04D2_20261222T101800Z-codex | 93/93 |
| T5.icacls.acl | PUB04D3_20261222T103942Z-codex, including the excluded subtrees' original (unchanged) descriptors | 763/763 |
| T6.icacls.acl | 00 - Archive Index | 22/22 |

`ACL_INVENTORY_BEFORE.json` also holds the full SDDL, owner SID, protection flag, explicit ACEs, size and SHA-256 for all 989 items, as an independent record.

## Path semantics (checked, not assumed)
Each `.acl` file is UTF-16LE with alternating lines: name, then SDDL. Every name begins with the **target folder name**, for example `PUB04D_20261222T095300Z-codex\all_paths.py`. The names are therefore relative to **`F:\DineFlow-Review-Packages`**, and that parent folder must be the restore root. All 989 names matched the live inventory, and each saved DACL matched the inventory's DACL.

## Restore one target
1. Confirm there is no concurrent writer: two identical metadata snapshots taken about 100 s apart.
2. Re-enable inheritance on the target root first, so that its pre-change inherited state can return:
   `icacls "F:\DineFlow-Review-Packages\<target>" /inheritance:e`
3. Restore the saved descriptors, and check that the exit code is 0 and "Failed processing 0 files":
   `icacls "F:\DineFlow-Review-Packages" /restore "<this report>\backups\T<n>.icacls.acl" /c`
4. Validate:
   - `Get-Acl` SDDL for every item in that target equals `sddlBefore` in `ACL_BEFORE_AND_AFTER.json`;
   - file hashes are unchanged;
   - the excluded protected subtrees are still identical.

## Notes
- `/restore` rewrites the DACLs listed in the file. Run it against the parent folder only, with no wildcards. Never run it against the drive root.
- Restoring T5 also rewrites the excluded subtrees' descriptors to their saved values. Those are identical to the current values, so the net effect is no change. Verify afterwards anyway.
- Owners were never changed, so no ownership restore is needed.
- A rollback re-exposes the evidence to Authenticated Users and Users.
