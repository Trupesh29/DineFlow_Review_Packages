# PUB-04D3 consolidated findings ledger (redacted)

| ID | Area | Status | Detail | Owner |
|---|---|---|---|---|
| D3-F01 | PNG coverage | CLOSED (technical) | 381/381 unique PNG blobs have a readable per-image record; 0 UNRESOLVED, 0 BLOCKED | Technical reviewer |
| D3-OD | Owner-decision images | PENDING | 27 images in 4 categories; see OWNER_DECISION_LEDGER.md | Owner |
| D3-QR | QR payloads | CLOSED (technical) | No scannable QR found; 12 icon-only, 1 placeholder; no decoder installed (moot) | Technical reviewer |
| D3-REC | Prior 7 full-res record gap | CLOSED (supplemental) | Per-image findings + QR status completed in SUPPLEMENTAL_PRIOR7_CONFIRMATION.json; prior records unchanged | Technical reviewer |
| D3-ACL | Evidence-store protection | PENDING | Earlier packages (PUB04D, PUB04D2, PUB04, PrePublication) and PUB04D3 root inherit broad drive ACLs; B01–B06 and the continuation folder are owner-only | Owner |
| F02 | Generic credential strings | CARRIED (closed in PUB04D2) | 36 occurrences in 28 blobs: 18 synthetic, 18 references; none real | — |
| F03 | Local-only links | PENDING | 7 of 73 links (LINK_DISPOSITION.md) | Owner |
| F04 | Image rights / sharing | PENDING | 20 dish JPGs and in-screenshot thumbnails; no LICENSE; public ≠ open source | Owner |
| F05 | Metadata exposure | PENDING | Author/tag emails, absolute Windows paths, 1,356 committed evidence files | Owner |
| F06 | GitHub settings | PENDING | Must be checked in UI; not verified | Owner |
| F07 | Hosted CI | DEFERRED | Named-container incompatibility; Actions stay disabled | Owner |
| F08 | Historical disclosure | PRESERVE | 54/56 controlled-risk index and two schema byte gaps | Owner |
| UNTRACKED | Local files | PRESERVE | 1,118 untracked files incl. Ramanam_Menu.pdf remain local, unchanged | Owner |

Verdict: **PRIVACY TECHNICAL REVIEW COMPLETE — OWNER PREREQUISITES PENDING — NOT PUSHED.** Publication is not authorized by this ledger.
