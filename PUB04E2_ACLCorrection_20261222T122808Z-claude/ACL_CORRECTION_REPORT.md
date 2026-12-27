# PUB-04E.2 local evidence ACL correction report

**LOCAL EVIDENCE ACL CORRECTION VERIFIED — PUBLICATION PREREQUISITES PENDING — NOT PUSHED**

This corrects local Windows permissions on six review-evidence folders only. It does **not** clear any publication prerequisite, and it does not make the repository ready to publish.

## Approval
The owner approved in chat on 2026-12-22, through the permission dialog, before any change was made. The approved option was: **"Approve, keep SYSTEM+Admins (Recommended)"**. The exact targets, principals, three-step icacls procedure and restore procedure were shown in the question. No elevation, takeown, deny rule, recursive `/t` mutation, drive-level change or reparse-point traversal was used.

## Identity
- The current token identity was resolved with `WindowsIdentity.GetCurrent()`; it is not inferred from a suffix.
- It is a local account. The full SID is in the protected structured records; its tail is `-1001`.
- The session was **not elevated**.
- That account owns every item in scope, both before and after.

## Targets (`F:\DineFlow-Review-Packages\…`), applied one at a time in this order
| # | Target | Items total | In scope (changed) | Excluded (unchanged) | Broad grants before → after | icacls steps (exit / failed files) |
|---|---|---|---|---|---|---|
| T1 | PrePublication_20261222T093734Z | 10 | 10 | 0 | 10 → 0 | 3 × (0 / 0) |
| T2 | PUB04_20261222T094621Z | 16 | 16 | 0 | 16 → 0 | 3 × (0 / 0) |
| T3 | PUB04D_20261222T095300Z-codex | 85 | 85 | 0 | 85 → 0 | 3 × (0 / 0) |
| T4 | PUB04D2_20261222T101800Z-codex | 93 | 93 | 0 | 93 → 0 | 3 × (0 / 0) |
| T5 | PUB04D3_20261222T103942Z-codex | 763 | 5 | 758 | 5 → 0 | 3 × (0 / 0) |
| T6 | 00 - Archive Index | 22 | 22 | 0 | 22 → 0 | 3 × (0 / 0) |
| | **Total** | **989** (943 files, 46 folders) | **231** | **758** | **231 → 0** | **18 × (0 / 0)** |

**Failed or skipped items: 0.** Reparse points or junctions encountered: 0. Owner changes: 0.

## Principals
- **Removed** from all 231 in-scope items: `S-1-5-11` Authenticated Users (Modify) and `S-1-5-32-545` Users (Read & Execute). Before the change, all of these grants were inherited from `F:\DineFlow-Review-Packages`; there were no explicit broad grants anywhere in scope.
- **Retained** (approved): `S-1-5-18` SYSTEM (Full Control) and `S-1-5-32-544` Administrators (Full Control).
- **Added before removal:** an explicit owner Full Control entry (OI)(CI) on each target root, so the owner never lost access.
- **Absent before and after:** Everyone, Guests, Anonymous, Interactive, Network.

## Final state
- **Each target root:** protected from inheritance. It holds explicit entries for SYSTEM F, Administrators F and owner F.
- **Every in-scope descendant:** inherits only those three principals. All 231 items were enumerated and checked; this was not a sample.
- **Excluded protected trees:** PUB04D3 `B01`–`B06` and `CLAUDE_CONTINUATION_20261222T115037Z`, 758 items in total. Their SDDL is **byte-identical** before and after.
- **PUB04E packet** (`PUB04E_OwnerPrerequisites_20261222T121906Z-claude`): still protected and owner-only. Its index still validates 7/7. It was not targeted.
- **Content:** 0 SHA-256 changes, 0 missing items, and the same file and folder counts.

## Verification method and limits
- **How it was verified:** for each item, the effective ACL was read with `Get-Acl`, every ACE was translated to a SID, and the absence of broad SIDs plus the presence of an owner Full Control allow entry were confirmed.
- **Limit:** this is ACE-based verification. No separate access-check tool (for example AccessChk) was installed, and none was authorized.
- **Limit:** SACLs were not read, because that needs privilege; none were modified.

## Residual access risks (not claiming absolute privacy)
1. **The review-packages folder itself** (`F:\DineFlow-Review-Packages`, out of scope by instruction) still grants Authenticated Users Modify and Users Read & Execute. Any signed-in local user can therefore see the target folder **names** and create new items beside them. They can no longer read, change or delete the targets' contents (the parent's Modify grant doesn't include delete-child).
2. **`FH03_Source_Review_20261221T093155Z`** (folder) and **`FH03_Source_Review_20261221T093155Z.zip`** still inherit broad access. They were not in the authorized target list. Owner decision.
3. **Administrators and SYSTEM** keep Full Control (approved). Any process running elevated, or as SYSTEM, can read these folders.
4. **Copies elsewhere** are not affected: the repository at `F:\DineFlow` (committed and untracked evidence), any backups, sync clients or shadow copies of the drive, and the `.lnk` shortcuts that reveal package paths.
5. **This report's `backups/`** holds the full SDDL and the owner SID. It is protected and owner-only.

## Not done, by design
No push or dry run, fetch, visibility or settings change, repository edit, tag change, database or Docker operation, test, deletion, or M3, PUB05, PUB06 or R04 work. Actions remain disabled as planned (not touched). The historical 54/56 disclosure is preserved.

## Publication prerequisites still pending (separate from this task)
- Private versus public decision.
- Dish image redistribution rights.
- Team consent.
- The unknown after-T2 payment screenshot.
- Disposition of the guest locators and references.
- The seven local-only links.
- GitHub safeguards.
- Fresh exact remote refs, plus explicit push authorization.

**NOT PUSHED.**
