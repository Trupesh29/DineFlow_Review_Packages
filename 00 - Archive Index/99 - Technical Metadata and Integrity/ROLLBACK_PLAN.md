# Rollback Plan — DineFlow Review Archive Index

## Scope of Rollback
Because this organization used an **Index-Only Organization** strategy:
- **Zero original packages, files, directories, ZIP archives, ACLs, or timestamps were moved, renamed, or modified.**
- Rollback applies **exclusively** to `F:\DineFlow-Review-Packages\00 - Archive Index`.

## Pre-Rollback Verification
1. Confirm no active process has open file handles inside `F:\DineFlow-Review-Packages\00 - Archive Index`.
2. Confirm that only `00 - Archive Index` is targeted and that the 7 original root items remain untouched:
   - `FH03_Source_Review_20261221T093155Z`
   - `FH03_Source_Review_20261221T093155Z.zip`
   - `PrePublication_20261222T093734Z`
   - `PUB04_20261222T094621Z`
   - `PUB04D_20261222T095300Z-codex`
   - `PUB04D2_20261222T101800Z-codex`
   - `PUB04D3_20261222T103942Z-codex`

## Exact Inverse Operation
To revert `F:\DineFlow-Review-Packages` to its exact pre-index state, remove only the newly created index directory:

```powershell
Remove-Item -LiteralPath 'F:\DineFlow-Review-Packages\00 - Archive Index' -Recurse -Force
```

Never use wildcards or target any of the 7 original package paths.
