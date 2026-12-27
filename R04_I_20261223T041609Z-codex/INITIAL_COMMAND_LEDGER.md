# Command ledger

| Operation | Command or equivalent | Exit | Duration | Result |
|---|---|---:|---|---|
| Candidate identity | git branch --show-current; git rev-parse HEAD; git status --porcelain=v1 -uno | 0 | Not captured | fix/r04-h-correction; 08d8c29645e43e13444621644b77205d09763489; clean |
| Protected untracked count | git ls-files --others --exclude-standard | 0 | Not captured | 1118 |
| Annotated tag inventory | git for-each-ref refs/tags | 0 | Not captured | Ten; frozen M2H commit unchanged |
| Source delta | git diff --shortstat 9ce0f7c..HEAD | 0 | Not captured | 40 files; 3254 insertions; 317 deletions |
| Disk free space | Get-PSDrive C,D,F | 0 | Not captured | C 53.85 GiB; D 57.66 GiB; F 53.91 GiB |
| Final correction index validation | Get-FileHash SHA256 over 139 indexed files | 0 | 2.8 s tool call | 0 discrepancies |
| Prior correction index validation | Get-FileHash SHA256 over R04_H, R04_H_CONT, R04_H_GUEST indexes | 0 | 11.9 s tool call including other packages | 0 discrepancies |
| Diagnosis index validation | Get-FileHash SHA256 over 37 copied files | 0 | 1.0 s tool call | 0 discrepancies |
| Read-only protected-resource baseline | node F:\DineFlow-Review-Packages\R04_I_20261223T041609Z-codex\preflight.mjs snapshot before | 1 | Not captured | Failed before baseline: dockerDesktopLinuxEngine pipe absent |
| Docker Desktop availability | Start-Process Docker Desktop.exe -WindowStyle Hidden; bounded engine poll | Start 0; poll 1 | 40 s poll | Process exited; no engine or pipe |
| Final Git, ACL, port and process inventory | git; Get-Acl; Get-Process; Get-NetTCPConnection | 0 | 4.0 s tool call | HEAD clean, 1118 untracked, ten tags, owner-only package ACL, no Docker process or selected listening ports |
| Fresh integration/browser checks | Not launched | N/A | N/A | Baseline and owned fixture unavailable |
| Fresh pnpm verify:m2 | Not launched | N/A | N/A | Stopped under mandate after resource preflight failure and material retry risk |

Read-only file and manifest inspections returned exit 0. Individual durations for those calls were not retained. No test fixture was created, so there was no owned fixture to clean up. The preflight created no before snapshot. No protected database was queried after Docker engine failure, and no database comparison is claimed.
