# PUB-04D3 consolidated resource protection

Owner account: `LAPTOP-KUQSJH1G\Trupesh`.

## Protected (inheritance disabled, single owner FullControl ACE)
| Folder | Who protected it | When | Final sweep |
|---|---|---|---|
| B01, B02, B03, B04 | Codex | before their evidence writes | Codex sweeps in each batch's RESOURCE_PROTECTION.md |
| B05 | Claude (Set-Acl) | before extraction | `B05\ACL_SWEEP.json`: 123 items, 0 non-owner rules, root protected |
| B06 | Claude (Set-Acl) | before extraction | `B06\ACL_SWEEP.json`: 166 items, 0 non-owner rules, root protected |
| CLAUDE_CONTINUATION_20261222T115037Z | Claude (Set-Acl) | before the first write | `CONTINUATION_ACL_SWEEP.json` (final) |

All new extracted images, tiles and supplemental tiles were written only inside these owner-only folders.

## Not protected (observed, not changed — outside the authorized write scope)
`F:\`, `F:\DineFlow-Review-Packages`, the PUB04D3 package root and these earlier packages inherit the drive ACL: Authenticated Users have Modify; Users have Read & Execute; Administrators and SYSTEM have FullControl.
- `PUB04D_20261222T095300Z-codex` holds `selected-fullres` (12 screenshots), contact sheets and `extracted`.
- `PUB04D2_20261222T101800Z-codex` holds `png-native-batch-000-024`, `-025-049` and `-050-067` (extracted screenshots, some showing owner-decision values).
- `PUB04_20261222T094621Z`, `PrePublication_20261222T093734Z` and `FH03_Source_Review_20261221T093155Z` were not inspected for content.
- The PUB04D3 root holds `ASSIGNMENTS.json`, `SHA256_MANIFEST.json`, `ASSIGNMENT_SUMMARY.md` and `coordinator.py` (hashes and paths only).

**Owner prerequisite:** restrict or relocate these folders before treating the evidence store as private.

## Repository integrity
The repository was left unchanged:
- HEAD, tree and parent are unchanged;
- tracked and staged files are clean;
- 10 of 10 tags are unchanged;
- 1,118 of 1,118 untracked files are unchanged.

All git calls used `GIT_OPTIONAL_LOCKS=0`. No prior batch artifact was modified: all 319 B01–B06 index entries revalidated at close. The PUB04D (80) and PUB04D2 (88) indexes were validated at preflight.
