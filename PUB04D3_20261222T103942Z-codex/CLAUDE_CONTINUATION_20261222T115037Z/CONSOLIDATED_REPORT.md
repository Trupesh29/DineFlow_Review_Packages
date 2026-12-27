# PUB-04D3 consolidated publication privacy review

**PRIVACY TECHNICAL REVIEW COMPLETE — OWNER PREREQUISITES PENDING — NOT PUSHED**

This is a technical privacy review only. It does not authorize publication. No push, fetch, dry-run, stage, commit, tag/ref/config change, application edit, test run, Docker/database operation, upload or deletion was performed. Remote state was **not** freshly checked; the local `refs/remotes/origin/main` ref was compared only.

Reviewer: Claude (claude-opus-5-5), independent continuation reviewer, continuing the Codex PUB-04D3 batch review (not a new audit).

## Candidate (re-verified at close)
- Branch `feat/m2f-exceptions-closure`; HEAD `9ce0f7cb9c58f40bed19a528541814d0b3d4ce38`; tree `8023bcff56342fc6e915d89029cc731645b17080`.
- Accepted parent `a781987bf0d9f4871066c6e7a63ba2244891cc6d` (tree `073a7a579953442a29c322191efa550532a17cc6`); local origin/main ref `4847e4e1901eb54d047f73e8db36dd0b60525823`.
- Tracked/staged clean (`status -uno` empty). 10 of 10 annotated tags match object and peel; the repository has exactly 10 tags.
- 1,118 of 1,118 untracked files match path, length and SHA-256 (0 missing, 0 extra, 0 changed), including `Ramanam_Menu.pdf`. All stay local.
- `ASSIGNMENTS.json` sha256 `3ee0a458b35793d8a5f8c6692ca876b4448e899c1de9369e5c54b6f4cd1f6404`; manifest verified.

## Coverage (381 unique reachable PNG blobs)
| Source | Images | Basis |
|---|---|---|
| PUB04D2 current native | 52 | Accepted Codex disposition NO_OBVIOUS_EXPOSURE_IN_REVIEWED_FRAME, NO_VISIBLE_QR; evidence hashes re-verified; not re-inspected |
| PUB04D prior full-res | 7 | Prior frames lacked per-image findings and had QR NOT_DETERMINED; closed by a supplemental record-completion view of the existing hash-verified evidence (`SUPPLEMENTAL_PRIOR7_CONFIRMATION.json`); prior records unchanged |
| PUB04D3 B01–B04 (Codex) | 216 | Validated this session: indexes, bytes, SHA-256, region hashes |
| PUB04D3 B05–B06 (Claude) | 106 | Inspected this session at native resolution; 167 overlapping tiles pixel-verified with full union coverage |
| **Total** | **381** | 59 + 322 = 381; union of unique SHA-256 = 381; all 381 blob IDs present in the object store |

Starting coverage this session: 275/381 (59 prior + B01–B04). Work this session: B05 (53) and B06 (53), plus record completion of 7 prior frames. Cumulative: **381/381**.

## Per-batch results
| Batch | Span | CLEAR | Owner decision | Owner-decision IDs | Evidence index |
|---|---|---|---|---|---|
| B01 | 52–106 | 46 | 8 | 67, 70, 71, 72, 97, 98, 100, 101 | 9/9 valid |
| B02 | 107–163 | 47 | 7 | 110, 111, 123, 124, 130, 131, 151 | 8/8 valid |
| B03 | 164–217 | 51 | 3 | 165, 172, 183 | 8/8 valid |
| B04 | 218–272 | 54 | 0 | — | 9/9 valid |
| B05 | 273–325 | 50 | 3 | 303, 314, 325 | 121/121 valid |
| B06 | 326–380 (excl. 334, 351) | 48 | 5 | 331, 353, 354, 362, 363 | 164/164 valid |
| Prior 59 | 0–51, 69, 119, 156, 160, 237, 334, 351 | 58 | 1 | 69 | PUB04D 80/80, PUB04D2 88/88 (preflight) |
| **All** | | **354** | **27** | | |

BLOCKED: 0. UNRESOLVED: 0.

QR across 381: NO_VISIBLE_QR/NO_QR_TO_DECODE 368; ICON_ONLY_NO_DATA_CODE/NO_SCANNABLE_QR 12; PLACEHOLDER_NOT_SCANNABLE/NO_SCANNABLE_QR 1. No scannable QR was found, so nothing needed decoding. No QR decoder is installed, and installing one was not authorized; a scannable QR would have been classified UNRESOLVED.

## Redacted findings (owner decisions; no material exposure)
- **Loopback guest-table destination** (12): 97, 98, 100, 101, 110, 111, 303, 314, 325, 331, 353, 354. Each shows a 127.0.0.1 permanent guest-table destination and table locator beside a QR icon with no data code. This is non-routable, but publishing it is an owner decision.
- **Provisional guest correlation reference** (6): 123, 124, 130, 131, 362, 363. Each is a historically short-lived reference (15-minute TTL per the sessions service). Values are withheld.
- **Typed external payment reference** (4): 151, 165, 172, 183. Values are withheld; confirm they are synthetic test input.
- **Illustrative academic concept screen** (5): 67, 69, 70, 71, 72. These need academic/team sharing consent.
- CLEAR content includes:
  - committed Ramanam seed staff display names;
  - `.demo` role and placeholder emails;
  - masked password fields;
  - generated RCP-/ORD- IDs;
  - payment-method labels without references;
  - synthetic test tables, dishes and categories;
  - dish thumbnails, whose image rights are tracked under F04.

## Outstanding owner prerequisites (not decided here)
- **OD-27:** the 27 owner decisions in `OWNER_DECISION_LEDGER.md` (consent or remediation; disposition pending).
- **F03:** 7 of 73 links point to local-only evidence (paths are in PUB04D2 `LINK_DISPOSITION.md`).
- **F04:** sharing consent and rights for the 20 dish JPGs and the dish thumbnails in screenshots. There is no LICENSE, and public does not mean open source.
- **F05:** consent for the exposure of author/tag emails, absolute Windows paths and 1,356 committed evidence files.
- **F06:** GitHub settings must be checked in the GitHub UI. They are not verified here.
- **F07:** hosted-CI named-container incompatibility is deferred; Actions stay disabled.
- **F08:** keep the historical 54/56 controlled-risk disclosure and the two schema byte gaps.
- **Untracked:** all 1,118 untracked files, including `Ramanam_Menu.pdf`, stay local.
- **ACL:** the earlier packages PUB04D, PUB04D2, PUB04 and PrePublication, and the PUB04D3 root, inherit broad drive ACLs: Authenticated Users have Modify and Users have Read & Execute. PUB04D `selected-fullres` and the PUB04D2 `png-native-batch-*` folders hold extracted screenshots, some of which show the owner-decision values. These ACLs were not changed because that is outside the authorized write scope. The owner should restrict or relocate those folders. See `RESOURCE_PROTECTION.md`.

## Tool limitations and deviations
- **No QR decoder** (cv2, pyzbar and zxingcpp are absent; downloading one was not authorized). This was moot because no scannable QR appeared.
- **Supplemental view of the 7 prior frames.** This was a deliberate deviation from "do not repeat completed inspections". The PUB04D2 ledger held no per-image finding for them and recorded QR as NOT_DETERMINED, which would otherwise have been an evidence gap. The deviation is disclosed here and recorded in a separately named file; no prior artifact was modified.
- **The 52 PUB04D2 current-native frames** were accepted on Codex's disposition without re-inspection. Their classification vocabulary differs from PUB04D3's, and they were mapped to CLEAR.
- **No tool call was denied.**

## Resume point
The technical review is complete. Next: the owner resolves OD-27 and F03–F08 plus the ACL prerequisite. PUB04E, PUB05, PUB06 and M3 were not started and are not authorized.

**NOT PUSHED.**
