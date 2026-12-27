import pathlib,json
O=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D_20261222T095300Z-codex")
tags=json.loads((O/"TAG_REF_LEDGER.json").read_text())
rows="\n".join("| "+x["tag"]+" | "+x["object"]+" | "+x["peeledCommit"]+" |" for x in tags)
reports={}
reports["INDEPENDENT_PUBLICATION_REVIEW.md"]="""# PUB-04D independent publication review

VERDICT: INCOMPLETE — ESSENTIAL REVIEW NOT PERFORMED — NOT PUSHED.

This is a read-only publication review, not a new M2 acceptance or permission to publish. No repository or remote state was changed.

## Provenance

Actual branch: feat/m2f-exceptions-closure. HEAD: 9ce0f7cb9c58f40bed19a528541814d0b3d4ce38; tree 8023bcff56342fc6e915d89029cc731645b17080. Accepted application/test/harness parent: a781987bf0d9f4871066c6e7a63ba2244891cc6d; tree 073a7a579953442a29c322191efa550532a17cc6. Parent-to-HEAD diff is exactly eight Markdown files, 55 additions and three deletions; no application, verification, migration, lockfile or production configuration change. Tracked and staged state is clean. Ten local annotated tags have exact object and peeled hashes in the ref ledger; both final tags peel to the accepted parent.

Prior indexes validate by actual bytes and SHA-256: PUB-04 9/9, PrePublication 8/8, Codex independent acceptance 64/64, Claude recovery 17/17. Older controlled-risk index remains 54/56 with the same two disclosed schema-file byte gaps. Evidence integrity is distinct from application correctness and privacy clearance; the official M2 run and independent acceptance remain the application acceptance basis.

## Remote and public exposure

Read-only public GitHub API observed Trupesh29/DineFlow29, ID 1494150094, public, default main. Two read-only ls-remote checks returned only main at 4847e4e1901eb54d047f73e8db36dd0b60525823; no remote tags or conflicting feature branch. Actual remote main is an ancestor of HEAD: zero remote-only, 174 local-ahead. Fetch and push URLs match the canonical HTTPS URL, with no pushurl override or URL rewrite. The proposed one-branch, ten-tag refspec has exact existing local sources and absent destination refs. Atomic server support remains unverified until separately authorized PUB-05.

Reachable history: 181 commits, 2,348 unique blobs, 63,094,004 unique blob bytes (60.17 MiB), largest 7,983,602 bytes (7.61 MiB), no LFS pointers. Categories: 1,926 text, one visual-atlas HTML, 381 PNG, 20 JPG, two PDF, 18 NUL-containing logs/probe. Every blob byte, including NUL content, was scanned for listed credential signatures. No high-confidence signature was found. Twenty-eight distinct text blobs contain generic assignment candidates, 36 total occurrences; 19 values remain unclassified by redacted automated triage. Manual context review is required before a positive secret-safety conclusion. Pattern scans cannot guarantee absence of all secrets.

All 381 PNGs were decoded and viewed in eight contact sheets. Eleven selected PNGs were reviewed at legible full resolution. One very tall PNG was downsampled by the viewer. Thus 370 PNGs still lack full-resolution fine-text and QR inspection. Contact sheets suggest restaurant UI/design captures but do not establish that every frame is free of personal information or credentials. All 20 dish JPGs were opened individually at native 480x480 resolution: no people or credentials visible, redistribution rights unproven. Both one-page receipt PDFs were rendered and visually inspected, with metadata checked: academic demo receipts and no visible live credential. The visual atlas embeds 61 base64 PNGs; all 61 decoded hashes match separately inventoried reachable PNGs.

Public author/tag metadata exposes email identities and reachable text contains absolute Windows workspace paths; this report omits those values. The repository has no root LICENSE, and public visibility grants no open-source license. Already committed historical evidence is reachable; the 1,118 untracked files, including a menu PDF, remain local and unstaged.

## Publication boundary and next action

Across eight freeze/status documents, 73 relative links were checked: zero locally missing, seven pointing to untracked targets that would fail on GitHub. Six were previously known; one additional link is in the M2H README. Owner decisions on public sharing consent, dish-photo rights, licensing, historical evidence visibility, author metadata and broken links remain explicit. Most GitHub safeguard settings were owner-reported or inaccessible to unauthenticated API reads.

Complete readable inspection of 370 remaining PNGs, including QR payloads where present, and manually review the 19 unclassified generic credential candidates. Resolve or explicitly decide the seven public link outcomes. Reconcile those findings in a subsequent independent conclusion before PUB-04E owner authorization. PUB-05 requires separate explicit authorization; PUB-06 follows any actual publication. PUB-04E is not recommended from this incomplete review.
"""
reports["FINDINGS_LEDGER.md"]="""# Findings ledger

| ID | Severity | Evidence | Required action | Owner or technical |
| --- | --- | --- | --- | --- |
| PUB04D-F01 | Review-blocking coverage | 381 PNGs contact-triaged; 11 readable full-resolution, one downsampled, 369 other contact-only; 370 lack fine-text/QR review. | Complete legible per-image inspection and QR payload checks where present. | Technical reviewer |
| PUB04D-F02 | Review-blocking uncertainty | Zero high-confidence credential signatures; 28 generic candidate blobs, 36 occurrences, 19 values unclassified. | Manual redacted context review; stop on any real secret. | Technical reviewer |
| PUB04D-F03 | Publication documentation | 73 links checked, none missing locally; seven untracked targets would break on GitHub, including one additional M2H README link. | Decide specific evidence publication or separately authorized link correction, then revalidate. | Owner decision plus technical correction |
| PUB04D-F04 | Public rights and consent | Twenty food JPGs visibly contain no people or credentials; no rights evidence; no root LICENSE. | Establish redistribution/team/university consent and licensing posture. | Owner |
| PUB04D-F05 | Public metadata and evidence | Author identity and absolute Windows paths are reachable; 1,356 committed evidence files would be public. | Explicitly accept exposure or authorize separate publication strategy. | Owner |
| PUB04D-F06 | Settings unverified | Public API returned 401 for Actions permissions, main protection and vulnerability alerts. | Verify owner-reported settings in GitHub UI. | Owner |
| PUB04D-F07 | Deferred CI compatibility | Candidate CI targets main push and PR; integration runner expects a named Docker test container absent from workflow service setup. | Resolve before later main/PR use; no change now. | Future technical work |
| PUB04D-F08 | Historical evidence | Controlled-risk index remains 54/56, two historical schema byte gaps. | Preserve disclosure; do not relabel as complete. | Evidence owner |
"""
reports["PROVENANCE_AND_REF_LEDGER.md"]="# Provenance and ref ledger\n\nLocal branch: feat/m2f-exceptions-closure.\nHEAD: 9ce0f7cb9c58f40bed19a528541814d0b3d4ce38; tree 8023bcff56342fc6e915d89029cc731645b17080.\nAccepted parent: a781987bf0d9f4871066c6e7a63ba2244891cc6d; tree 073a7a579953442a29c322191efa550532a17cc6.\nParent-to-HEAD: eight Markdown files only, 55 insertions and three deletions. Tracked/staged changes: zero.\nOrigin fetch and push: canonical HTTPS Trupesh29/DineFlow29.git; no override or rewrite.\nPublic API: ID 1494150094, public, main. Remote advertisement: only main at 4847e4e1901eb54d047f73e8db36dd0b60525823; no remote tags or feature branch. Ancestry: remote-only 0; local-ahead 174.\n\n| Annotated tag | Tag object SHA | Peeled commit SHA |\n| --- | --- | --- |\n"+rows+"\n\nBoth final tags peel to the accepted application parent, not documentation HEAD. No refs were changed.\n"
reports["EVIDENCE_PUBLICATION_BOUNDARY.md"]="""# Evidence publication boundary

- 1,356 committed files under docs/milestones and docs/evidence are reachable and would become public with the proposed branch/tags, regardless of branch name.
- 1,118 untracked files were inventoried and hashed by relative path, byte count and SHA-256. Final rehash: 1,118/1,118 unchanged, zero failures. They remain local and unstaged, including the menu PDF and official run/independent review evidence.
- Four current indexes: PUB-04 9/9, PrePublication 8/8, Codex 64/64, Claude 17/17. Historical controlled-risk index: 54/56, two disclosed schema byte gaps.
- Seventy-three relative links across eight freeze/status documents: zero missing locally; seven target untracked content and would break on GitHub. Five are in the freeze decision, one in the debt register, and one additional link in the M2H README. Prior PUB-04 counted the first six.
- Evidence hashes being intact does not make the local-only artifacts public or prove application correctness. No evidence directory was staged, modified or deleted.
"""
reports["GITHUB_SAFEGUARDS_ASSESSMENT.md"]="""# GitHub safeguards and cost assessment

Independently observed: public repository identity, default main and exact remote main SHA. The public Actions workflow-list API returned 200 and zero workflows on remote main, consistent with its tree containing no workflow file. The candidate has one workflow, ci.yml, triggered by main push and pull requests. Direct feature-branch and tag publication would not match its push branch filter or create a PR. This does not prove administrative Actions disablement or guarantee zero future runs.

Public API returned 401 for Actions permissions, branch protection and vulnerability-alert endpoints. Main force-push/deletion protection, secret/push protection, read-only workflow permissions, external contributor approval, seven-day retention, zero paid budgets and exhausted Actions storage remain owner-reported, not independently verified.

The candidate workflow calls pnpm test:int. Its integration runner expects a named Docker test container that the workflow's PostgreSQL service setup does not create. Hosted CI compatibility is deferred before later main or PR use. No workflow executed in this review.

Unique reachable blob payload: 60.17 MiB, largest 7.61 MiB, zero blobs 50 MiB or larger, zero LFS pointers. Ordinary Git publication and Actions artifact storage/billing are distinct. Atomic support is unverified and must be checked in separately authorized PUB-05.
"""
refspecs=["9ce0f7cb9c58f40bed19a528541814d0b3d4ce38:refs/heads/feat/m2f-exceptions-closure"]+[f"refs/tags/{x['tag']}:refs/tags/{x['tag']}" for x in tags]
reports["VALIDATED_PUSH_PLAN.md"]="# Validated atomic publication plan — text only, not executed\n\nAll exact local sources exist. The feature-branch and ten tag destination refs are absent from current read-only remote advertisement. Main remains unchanged. No wildcard, force, main update or fallback non-atomic push is proposed. Atomic server support is unverified until a separately authorized PUB-05 capability check. Recheck refs immediately before any such stage.\n\nProposed exact refspecs, in order:\n\n"+"\n".join(f"{i+1}. {x}" for i,x in enumerate(refspecs))+"\n\nNo command was executed or dry-run. Expected remote main remains 4847e4e1901eb54d047f73e8db36dd0b60525823. Expected ten tag object/peel pairs are in PROVENANCE_AND_REF_LEDGER.md. Both final tags target the accepted application parent. PUB-06 must verify exact branch, tag objects and peels, unchanged main, no unexpected refs and observable workflow runs after any actual publication. Do not execute from this incomplete verdict.\n"
reports["OWNER_AUTHORIZATION_CHECKLIST.md"]="""# Owner decisions before later publication

PUB-04E should wait for closure of the technical inspection gaps. No item is inferred approved here.

- [ ] Confirm team and university consent for public sharing of source, historical commits and 1,356 committed evidence files.
- [ ] Provide redistribution rights evidence for all 20 dish JPGs.
- [ ] Decide the no-LICENSE posture or authorize a later license change; public visibility itself grants no open-source rights.
- [ ] Accept or address public author/tag metadata and absolute Windows path exposure.
- [ ] Decide how to handle seven GitHub-broken evidence links, including the additional M2H README link; stage only individually reviewed evidence if authorized.
- [ ] Verify owner-reported GitHub protection, scanning, workflow permissions, contributor approval, retention and budget settings in the GitHub UI.
- [ ] Keep the 1,118 untracked files local unless individually reviewed and separately authorized.
- [ ] After completed technical review, explicitly decide whether to proceed to PUB-04E and separately authorized PUB-05. PUB-06 follows any actual publication.
"""
reports["COMMAND_LEDGER.md"]="""# Command and method ledger

Read the PUB-04D brief and previous PUB-04B/C and prepublication reports, treating prior labels as claims. Git read-only commands: status, branch, rev-parse, diff, tag, cat-file, rev-list, ls-tree, ls-files, config, remote get-url, merge-base and ls-remote. Optional Git locks disabled where applicable. No fetch, push or dry-run push.

Public GitHub API read-only calls: repository metadata, Actions permissions/workflows, main protection and vulnerability-alert endpoint. Recorded status codes without private values.

Independently rehashed five prior indexes, all 1,118 untracked files, all reachable blobs and historical paths; scanned bytes including NUL content, commit and tag metadata. Decoded and viewed eight PNG contact sheets and all 20 JPGs at native resolution; opened 11 selected PNGs at legible full resolution and one tall downsampled image. Rendered and inspected both one-page PDFs with Poppler and metadata. Decoded 61 HTML-embedded PNGs and matched their hashes to reachable blobs.

Scripts, reports, contact sheets and extracted review copies were written only inside this external package. No repository, ref, remote config, Docker, database, acceptance evidence or historical file was changed.
"""
reports["RESOURCE_RECONCILIATION.md"]="""# Final resource reconciliation

Branch, HEAD, tree, accepted parent, remote URLs and ten local tag identities matched baseline after review. Tracked and staged changes: zero. Untracked count remained 1,118; all path, byte-count and SHA-256 checks matched initial external inventory. No untracked file was staged, deleted or moved.

Final read-only ls-remote still advertised only main at 4847e4e1901eb54d047f73e8db36dd0b60525823. No remote ref mutation was attempted.

Current Docker and database state: NOT INSPECTED, NOT MODIFIED. This is not a measured before/after equality claim. Review copies and temporary extracts remain inside this external package; prior reports and evidence are preserved.
"""
for name,body in reports.items():(O/name).write_text(body.rstrip()+"\n",encoding="utf-8")
print("reports",len(reports))
