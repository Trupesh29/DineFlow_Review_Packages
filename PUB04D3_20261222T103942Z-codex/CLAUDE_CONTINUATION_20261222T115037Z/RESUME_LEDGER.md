# PUB-04D3 continuation — resume ledger

Written 2026-12-22T11:51Z by Claude (claude-opus-5-5), the independent continuation reviewer. This continues the Codex review; it is not a new audit. Assignments were not regenerated.

## Writer status
- The Codex desktop app processes were running (app-server started 16:49 and 17:06 local), but no Codex Python worker was running.
- The last write anywhere under `F:\DineFlow-Review-Packages` was `B04\EVIDENCE_INDEX.json` at 17:14:45 local (11:44:45Z).
- There were no further writes through 17:19:46 local. B05 and B06 were empty.
- Treated as no active writer. Write activity is re-checked before each batch.

## Candidate (read-only, `GIT_OPTIONAL_LOCKS=0`)
- Branch is `feat/m2f-exceptions-closure`.
- HEAD is `9ce0f7cb9c58f40bed19a528541814d0b3d4ce38`, tree `8023bcff56342fc6e915d89029cc731645b17080`.
- Parent is `a781987bf0d9f4871066c6e7a63ba2244891cc6d`, tree `073a7a579953442a29c322191efa550532a17cc6`.
- HEAD vs parent touches exactly 8 Markdown files: 3 added and 5 modified (README.md, docs/README.md, M2H/README.md and two M2 planning READMEs/plans). All are `.md`. The owner's summary says "adds only 8 Markdown files"; the files are all Markdown, but 5 of the 8 are modifications rather than additions.
- Tracked and staged state is clean.
- Origin URL is unchanged. The local `refs/remotes/origin/main` is `4847e4e1…5823`. Remote state was NOT freshly checked: no fetch or network access.
- Tags: 10 of 10 annotated. Object and peeled commit match PUB04D `TAG_REF_LEDGER.json`. `m2h-verified` and `m2-verified` peel to the accepted parent.
- Untracked: 1,118 of 1,118. Paths, byte lengths and SHA-256 match PUB04D `UNTRACKED_HASH_INVENTORY.json` (ledger sha256 `b00d3df7…3801`).
- Reachable scope (HEAD + 10 tags): 181 commits; 2,348 unique blobs; 63,094,004 bytes; 381 PNG, 20 JPG and 2 PDF blobs by path.

## Package integrity
- PUB04D `EVIDENCE_INDEX.json`: 80 of 80 verified by bytes and SHA-256. PUB04D2: 88 of 88 verified.
- `ASSIGNMENTS.json`:
  - SHA-256 is `3ee0a458b35793d8a5f8c6692ca876b4448e899c1de9369e5c54b6f4cd1f6404`. It matches `SHA256_MANIFEST.json` and has the read-only attribute.
  - All four source-ledger hashes match.
- 322 assignments:
  - All unique.
  - 0 overlap with the 59 completed reviews; the union is 381, equal to the PNG ledger.
  - Every assignment maps to its ledger index, SHA-256 and dimensions.
  - All 381 ledger blobs are reachable.
- B01–B04 `EVIDENCE_INDEX.json` validated by actual bytes and SHA-256, not rewritten:

| Batch | Index files verified | Checkpoint entries (unique, = assignment) | Region hashes verified | Classes |
|---|---|---|---|---|
| B01 | 9/9 | 54 | 77 | CLEAR 46, DISCLOSED_OWNER_DECISION 8 |
| B02 | 8/8 | 54 | 129 | CLEAR 47, DISCLOSED_OWNER_DECISION 7 |
| B03 | 8/8 | 54 | 57 | CLEAR 51, DISCLOSED_OWNER_DECISION 3 |
| B04 | 9/9 | 54 | 69 | CLEAR 54 |

- B04 `PRIOR_BATCH_BASELINE.json`: 319 of 319 B01–B03 artifacts still match.
- Owner-decision IDs carried forward (18):
  - B01: 67, 70, 71, 72, 97, 98, 100, 101.
  - B02: 110, 111, 123, 124, 130, 131, 151.
  - B03: 165, 172, 183.

## ACL
- `F:\`, `F:\DineFlow-Review-Packages` and the PUB04D3 package root are broad: Authenticated Users have Modify and Users have Read, inherited from the drive.
- B01–B04 are inheritance-protected with a single owner FullControl ACE, the established procedure.
- B05 and B06 were broad (inherited) at resume.
- The same owner-only procedure was applied to B05 and to this continuation folder before any evidence was written. B06 will be restricted before its extraction.

## Coverage at resume
- Covered: 59 + 216 = 275 of 381. Outstanding: 106.
- Remaining IDs:
  - B05 (53): original indexes 273–325.
  - B06 (53): 326–333, 335–350, 352–380. Index 359 requires overlapping tiles.

## Next
- Next batch: B05, then B06.

## Tooling
- Tools are in `tools/`.
- Tile rule: native tiles are at most 1100×1500 px and at most 1.15 MP, with ≥80 px overlap, so every view is shown without downscaling.

## Blockers and limitations
- No local QR decoder is installed (cv2, pyzbar and zxingcpp are absent), and installing one would need a download, which is not authorized. Any scannable QR is therefore recorded as UNRESOLVED.
- No other blockers.
