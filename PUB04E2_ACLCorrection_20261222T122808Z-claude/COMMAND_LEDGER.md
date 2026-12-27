# Command ledger (PUB-04E.2)

All times are IST on 2026-12-22. The owner SID is shown as `<ownerSid>`.

## Read-only
| Time | Command or action | Result |
|---|---|---|
| ~17:55 | Re-verify the PUB04E `EVIDENCE_INDEX.json` (Python, SHA-256 and bytes) | 7/7 |
| ~17:55 | `git rev-parse` HEAD, trees and parent; `git status --porcelain -uno`; `git diff --cached --name-only`; `git for-each-ref refs/tags`; `git ls-files --others --exclude-standard` plus `sha256sum` | Baseline unchanged |
| 17:55–17:57 | `tasklist`; two `find -printf` metadata snapshots, 120 s apart | Stable |
| ~17:57 | `acl_inventory.ps1` (Get-ChildItem with no reparse traversal, Get-Acl, Get-FileHash) | 989 items recorded → `backups/ACL_INVENTORY_BEFORE.json` |

## Writes (each approved or within the authorized scope)
| Time | Command or action | Result |
|---|---|---|
| ~17:58 | Create `PUB04E2_ACLCorrection_20261222T122808Z-claude`. Set-Acl: protected, single owner Full Control (OI)(CI). Create `backups/`. | OK |
| ~17:58 | `icacls "F:\DineFlow-Review-Packages\<T1..T6>" /save "backups\T<n>.icacls.acl" /t /c /q` | 6 × exit 0 |
| ~17:58 | Backup validation in Python (UTF-16LE parse, names and DACLs compared with the inventory) | 989/989 |
| ~17:58 | Write `TARGET_AND_PRINCIPAL_LEDGER.json` (dry plan) | OK |
| ~17:59 | **Owner approval** via the permission dialog: "Approve, keep SYSTEM+Admins (Recommended)" | Approved |
| 17:59 | Writer recheck (`find` snapshot compare) | Stable |
| 17:59–18:00 | `acl_apply.ps1`. Per target: precheck (all hashes and SDDLs), then three icacls steps, then verification of every item (see below) | 18 steps, all exit 0, "Failed processing 0 files" |
| ~18:00 | `acl_inventory.ps1` → `backups/ACL_INVENTORY_AFTER.json`; Get-Acl on the parent folder, FH03 and the PUB04E packet | Recorded |
| ~18:00 | Python: `ACL_BEFORE_AND_AFTER.json`; re-verify all indexes and the 1,445 archive hashes; git baseline | All PASS |
| ~18:02 | Write the reports and `EVIDENCE_INDEX.json` | — |

## The 18 icacls steps
Each step was run once per target, in order T1 → T6:
1. `icacls "<target>" /grant "*<ownerSid>:(OI)(CI)F"`
2. `icacls "<target>" /inheritance:d`
3. `icacls "<target>" /remove:g *S-1-5-11 *S-1-5-32-545`

Targets: T1 PrePublication_20261222T093734Z, T2 PUB04_20261222T094621Z, T3 PUB04D_20261222T095300Z-codex, T4 PUB04D2_20261222T101800Z-codex, T5 PUB04D3_20261222T103942Z-codex, T6 00 - Archive Index.

The raw outputs are in `backups/apply_ledger.json`; the per-target verification is in `backups/apply_results.json`.

## Not run
`git push`/`fetch`/`pull`, any `git` write, `takeown`, `icacls /t` mutation, `/reset`, deny entries, any change to `F:\` or `F:\DineFlow-Review-Packages`, Docker, database, tests, `gh`, settings changes, deletion.
