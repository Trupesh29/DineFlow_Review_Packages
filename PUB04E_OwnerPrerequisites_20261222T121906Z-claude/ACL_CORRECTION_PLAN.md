# ACL correction plan (E11): proposed, NOT executed

This needs **separate explicit owner authorization**. No ACL on any existing folder was changed in PUB-04E. The only ACL set was on this new, empty packet folder at creation: protected, with a single owner FullControl entry.

## Observed state (read-only, 2026-12-22 ~17:43 IST)
| Path under `F:\DineFlow-Review-Packages` | Owner | Inheritance | Access |
|---|---|---|---|
| (drive-level parent) | local account …-1001 | not protected | Administrators F; SYSTEM F; **Authenticated Users Modify**; **Users Read & Execute** |
| `PrePublication_20261222T093734Z` | …-1001 | inherited | same broad access |
| `PUB04_20261222T094621Z` | …-1001 | inherited | same broad access |
| `PUB04D_20261222T095300Z-codex` (including `selected-fullres`) | …-1001 | inherited | same broad access, including extracted full-resolution screenshots |
| `PUB04D2_20261222T101800Z-codex` (including `png-native-batch-*`) | …-1001 | inherited | same broad access, including extracted screenshots showing owner-decision values |
| `PUB04D3_20261222T103942Z-codex` (root) | …-1001 | inherited | same broad access |
| `PUB04D3…\B01`–`B06` and `CLAUDE_CONTINUATION_20261222T115037Z` | …-1001 | **protected** | owner FullControl only (as reported) |
| `00 - Archive Index` (new; another process) | …-1001 | inherited | same broad access. Holds an index and hashes, not raw screenshots. Optional scope. |
| `PUB04E_OwnerPrerequisites_20261222T121906Z-claude` (this packet) | …-1001 | **protected** | owner FullControl only |

The owner SID is withheld in this file. At run time, resolve it with `[System.Security.Principal.WindowsIdentity]::GetCurrent().User`, and confirm it ends in `-1001` and matches the `Owner` returned by `Get-Acl` on each target.

## Scope
Exactly the five package roots below. **No drive-level or recursive `/t` grants. No change to `F:\` or `F:\DineFlow-Review-Packages` itself. No change to B01–B06 or the continuation folder, which are already protected.**

1. `PrePublication_20261222T093734Z`
2. `PUB04_20261222T094621Z`
3. `PUB04D_20261222T095300Z-codex`
4. `PUB04D2_20261222T101800Z-codex`
5. `PUB04D3_20261222T103942Z-codex`
6. *(Optional, owner's choice)* `00 - Archive Index`

Children that inherit from these roots pick up the change automatically. Protected children (B01–B06, the continuation folder) are unaffected.

## Procedure (for a future authorized run; PowerShell as the owner, not elevated unless needed)
0. **Preconditions:**
   - No other writer: take two metadata snapshots of the packages folder 100 s apart and confirm they are identical.
   - Create a new owner-only backup folder outside these package roots.
   - Record pre-change SHA-256 for all package files (you can reuse `00 - Archive Index\99 - Technical Metadata and Integrity\SHA256_AFTER.json` after re-verifying it: 1,445/1,445 matched in PUB-04E).
1. **Back up** each root's ACLs:
   `icacls "F:\DineFlow-Review-Packages\<root>" /save "<backup>\<root>.acl" /t /c`
2. **Stop inheriting**, converting inherited entries to explicit ones on the root only:
   `icacls "F:\DineFlow-Review-Packages\<root>" /inheritance:d`
3. **Remove the broad principals:**
   `icacls "F:\DineFlow-Review-Packages\<root>" /remove:g *S-1-5-11 *S-1-5-32-545`
   (`S-1-5-11` = Authenticated Users, `S-1-5-32-545` = Users)
4. **Decide on Administrators and SYSTEM** (owner choice):
   - To keep it consistent with B01–B06 (owner-only), also run `/remove:g *S-1-5-32-544 *S-1-5-18`. **Warning:** this may break backup or antivirus tools that run as SYSTEM.
   - The conservative choice is to keep SYSTEM and Administrators.
5. **Make sure the owner keeps access:**
   `icacls "F:\DineFlow-Review-Packages\<root>" /grant:r "*<owner SID>:(OI)(CI)F"`

## Validation
- `Get-Acl` on each root shows `AreAccessRulesProtected = True`, no `Authenticated Users` and no `Users`, and the owner has FullControl.
- Spot-check children, for example `PUB04D…\selected-fullres` and `PUB04D2…\png-native-batch-000-024`, to confirm the broad principals are gone.
- `B01`–`B06` and the continuation folder are unchanged: still protected, owner-only.
- File contents are unchanged: re-hash all 1,445 files and compare with the pre-change record. Expect 0 mismatches.
- All evidence indexes still validate: PrePublication 8/8, PUB04 9/9, PUB04D 80/80, PUB04D2 88/88, B01–B06 9/8/8/9/121/164, continuation 28/28.

## Rollback
`icacls "F:\DineFlow-Review-Packages" /restore "<backup>\<root>.acl" /c`
Run it against the **parent** folder, because `/save` stores names relative to it. Then re-run the validation and confirm the original broad entries have returned.

## Risks
- Other tools or agents that read these packages under a different account will lose access. That is intended.
- Removing SYSTEM may affect backup tools.
- Never run this with wildcards or against the drive root.
