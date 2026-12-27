# PUB-04D3 continuation command ledger

All Python ran as `python -I -B`, and all git calls used `GIT_OPTIONAL_LOCKS=0` (read-only).

1. **Writer check.** Listed processes and package modification times. No active writer was found; the last foreign write was the B04 index at 11:44:45Z.
2. **Preflight** (scratchpad `preflight.py`). Checked: branch, HEAD, tree, parent, origin URL and local origin/main; `status --porcelain -uno` and `diff --cached`; `for-each-ref` and the object/peel of each of the 10 tags; the untracked inventory hashes; the PUB04D and PUB04D2 indexes; `ASSIGNMENTS.json` and its manifest; and the B01–B04 indexes and checkpoints.
3. **ACL read.** `Get-Acl` on the drive, the packages root, the PUB04D3 root and B01–B06.
4. **ACL protection.** `Set-Acl` (inheritance disabled, owner FullControl only) on B05, B06 and `CLAUDE_CONTINUATION_20261222T115037Z`.
5. **Extraction.** `tools/extract.py B05` and `tools/extract.py B06`. Each blob was read with `git cat-file blob`; SHA-256 and dimensions were verified; images and overlapping tiles were written.
6. **Inspection.** Every image or tile was viewed at native resolution. Each group was checkpointed with `tools/record.py <batch> <entries.json>`.
7. **Batch finalize.** `tools/finalize.py B05|B06`, `tools/acl_sweep.ps1 -Target <batch> -OutFile <batch>\ACL_SWEEP.json`, then `tools/index.py <batch> <label>`.
8. **Supplemental tiles.** The 7 prior full-res frames were hash-verified. Overlapping tiles for 69, 119, 156, 237 and 351 were written to `supplemental-prior7/tiles`. A first attempt failed with a PIL error before any file was written.
9. **Consolidation.** `tools/consolidate.py` wrote `SUPPLEMENTAL_PRIOR7_CONFIRMATION.json`, `COVERAGE_LEDGER.json` and `OWNER_DECISION_LEDGER.md`. It revalidated the candidate, tags and untracked files, and pixel-verified the supplemental tiles.
10. **Cross-check.** `git cat-file --batch-check` found 381 of 381 blobs present. The B01–B06 indexes revalidated 319 of 319.
11. **Final checks.** An ACL sweep of the continuation folder wrote `CONTINUATION_ACL_SWEEP.json`. `tools/index.py` wrote `EVIDENCE_INDEX.json`.

**Not run:** push, fetch, dry-run, stage, commit, ref/tag/config change, application edit, test, Docker, database, upload, deletion, or package installation. No tool or permission was denied.
