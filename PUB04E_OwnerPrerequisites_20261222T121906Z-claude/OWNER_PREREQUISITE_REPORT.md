# PUB-04E — Owner prerequisite decision packet

**OWNER DECISION PACKET READY — PUBLICATION NOT AUTHORIZED — NOT PUSHED**

A ready packet is **not** publication readiness. Rights, consent, the origin of one payment reference, and evidence-folder access protection all remain unresolved, so **publication stays blocked**. This packet decides nothing on the owner's behalf. It grants no consent and infers no copyright permission from possession.

- Reviewer: Claude (claude-opus-5-5), giving targeted owner assistance. This is not a new audit.
- Prepared: 2026-12-22 (UTC folder stamp `20261222T121906Z`). Investigation was read-only. A concurrent archive-index writer was observed and waited out before any write (see `RESOURCE_RECONCILIATION.md`).

## Candidate (revalidated)
- Branch `feat/m2f-exceptions-closure`; HEAD `9ce0f7cb9c58f40bed19a528541814d0b3d4ce38`; tree `8023bcff56342fc6e915d89029cc731645b17080`.
- Accepted parent `a781987bf0d9f4871066c6e7a63ba2244891cc6d`; parent tree `073a7a579953442a29c322191efa550532a17cc6`.
- The local `refs/remotes/origin/main` is `4847e4e1901eb54d047f73e8db36dd0b60525823`. This is the **local** ref only. The remote was not contacted, so the live remote state is unknown.

## Dispositions
| # | Item | Status | Recommended disposition | Who must decide |
|---|---|---|---|---|
| E01 | Repository visibility | OWNER_CONFIRMATION_REQUIRED | Choose **private with named collaborators** now (comparison below). Revisit public only after E04–E09 are closed. | Owner |
| E02 | 12 loopback guest-table locators | OWNER_CONFIRMATION_REQUIRED | Accept as low risk **after** confirming the databases that produced them are destroyed or their table QR ids rotated. Otherwise publish redacted copies. | Owner |
| E03 | 6 provisional guest references | OWNER_CONFIRMATION_REQUIRED (low risk) | Accept: these are 4-character display codes, not credentials. Actual expiry is unproven. | Owner |
| E04 | 4 typed external payment references | 3 likely synthetic (test-script provenance); 1 provenance **unknown** | Accept the 3 only if the owner confirms the on-screen values are the committed test values. **Withhold** `m2e-card-payment-after-t2-1440.png` until its origin is confirmed. | Owner, plus the person who captured the M2E final-acceptance evidence |
| E05 | 5 academic concept screens | THIRD_PARTY_PERMISSION_REQUIRED (team) | Obtain written teammate consent, and check the course's sharing rules. | Owner and both teammates |
| E06 | 20 dish JPGs and dish thumbnails in screenshots | THIRD_PARTY_PERMISSION_REQUIRED | Obtain written permission from Ramanam (or whoever holds the photo rights), or approve a separate cleaned-up publication strategy. Neither restaurant use, public availability nor academic purpose amounts to permission. | Rights holder, then owner |
| E07 | No root LICENSE | DEFERRED | Add no licence until E05 and E06 are settled. | Owner and team |
| E08 | Author/tag emails and absolute Windows paths | OWNER_CONFIRMATION_REQUIRED | Each named person consents, or the team chooses a private repository. No history rewrite. | Every person named in the history |
| E09 | 1,356 committed files under `docs/milestones` | OWNER_CONFIRMATION_REQUIRED | The team explicitly approves the reachable history as reviewed. | Owner and team |
| E10 | 7 local-only evidence links | OWNER_CONFIRMATION_REQUIRED | Accept as a disclosed limitation. Don't publish raw evidence just to fix the links. | Owner |
| E11 | Broad ACLs on earlier evidence packages | BLOCKED pending separate authorization | Apply `ACL_CORRECTION_PLAN.md` in a separately authorized run. | Owner |
| E12 | GitHub safeguards | Not independently observed | The owner completes `GITHUB_UI_CHECKLIST.md`. | Owner |
| E13 | Hosted-CI named-container incompatibility | DEFERRED | Keep Actions disabled; no workflow changes. | Owner |
| E14 | Historical 54/56 controlled-risk index | VERIFIED_FACT (disclosed) | Preserve as is; no repair or relabelling. | None |

## Plain-language explanations
- **E01, visibility.** Making the repository public exposes **every reachable commit** (181 on this branch), not just the latest files. Two of the flagged images (indexes 124 and 131) exist only in older commits, so deleting files now would not hide them. Private visibility limits who can see the work, but it doesn't clear rights or consent: collaborators can still copy what they can see.
- **E02, guest-table locators.** The link is `/guest/table/<id>`, where the id is random (`tbl_` plus 12 random bytes) and is created each time the database is seeded (`apps/api/src/database/seed.ts`). The `rotate-qr` action can replace it. `127.0.0.1` means "this computer", so the link only works on the machine that served it. The id itself still acts as a table locator, though: if that same database were ever served on a network (the demo script can serve on a LAN address or a custom origin), the id would work there.
- **E03, provisional references.** `DF-XXXX` is a 4-character display code from `generateCorrelationRef()`. It is not used to look anything up or to log anyone in; the guest credential itself is stored hashed. The design TTL is 15 minutes (`PROVISIONAL_TTL_MS`). Actual expiry or revocation of these six was not verified, because no database query was allowed.
- **E04, payment references.** See `REFERENCE_PROVENANCE.md`. A payment reference looking fake in a demo doesn't prove it's fake.
- **E07, licence.** With no licence, others may view a public repository but have no right to copy, modify or reuse it. Public is not the same as open source. Choosing a licence also requires the right to license the images and the team's contributions.
- **E09, evidence history.** The "1,356" figure is **every tracked file under `docs/milestones`**; only 713 of them sit in `/evidence/` folders. The prior review covered all 381 reachable PNGs and 36 credential candidates. It did not read every committed text log line by line for personal data. That limitation is disclosed here.

## Private versus public (E01)
| Factor | Private, named collaborators | Public |
|---|---|---|
| Who sees history, emails and evidence | Only invited people | Anyone, permanently (forks, caches, archives) |
| Dish photo rights exposure (E06) | Limited distribution; permission is still needed for any sharing | Full redistribution; permission is required first |
| Team consent (E05, E08, E09) | Still needed, but the exposure is narrower | Required before publishing |
| Reversibility | High: you can change access later | Low: copies may persist after you switch back to private |
| Free GitHub safeguards | Some features (for example secret scanning) may be unavailable on a free private repository | Secret scanning and push protection are generally free for public repositories |
| Showing the work to an assessor or employer | Invite them individually | Share a link |
| Blocking items cleared? | No | No |

**Recommendation:** private with named collaborators (assessors and teammates), and only after the owner and teammates agree. Even private sharing of the 20 dish photos should wait for Ramanam's permission, or those files should be excluded through a separately approved strategy. Neither option is authorized by this packet.

## Safest practical alternative (not implemented)
Keep the repository private (or unpublished). Ask the teammates and Ramanam now. If permission for the photos isn't granted, plan a separately authorized redistribution approach, for example a fresh export without the images and flagged screenshots. Doing that would need its own approval, and it is not a history rewrite of this repository.

## Discrepancies reported (not repaired)
1. The dataset docs contradict each other on images. `docs/datasets/ramanam/DATA_MODEL_MAPPING.md` says "no unverified per-dish images are attached", while `RAMANAM_FINAL_ACCEPTANCE.md` and `image-manifest.json` record 20 images extracted from the menu PDF.
2. "1,356 committed evidence files" is a count of `docs/milestones`, not of `/evidence/` folders (713).
3. No committed script in any commit produces `m2e-card-payment-after-t2-1440.png`.
4. The new `00 - Archive Index` (written by another process at 17:41–17:42 IST) inherits the same broad drive ACL as the earlier packages.

## Not done, by design
No push or dry run, fetch, stage, commit, tag, config change, history rewrite, deletion, application change, database or Docker operation, ACL change to existing folders, GitHub access, credential validation or upload. PUB05, PUB06, R04 and M3 were not started.

**NOT PUSHED.**
