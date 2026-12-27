import pathlib,json,subprocess,collections,datetime
R=pathlib.Path(r"F:\DineFlow"); O=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D2_20261222T101800Z-codex"); P=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D_20261222T095300Z-codex")
png=json.loads((O/"PNG_PRIVACY_LEDGER.json").read_text(encoding="utf-8")); cred=json.loads((O/"CREDENTIAL_CONTEXT_LEDGER.json").read_text(encoding="utf-8")); rec=json.loads((O/"LOCAL_RECONCILIATION.json").read_text(encoding="utf-8")); links=json.loads((P/"LINK_VALIDATION.json").read_text(encoding="utf-8"))
tree=set(subprocess.run(["git","ls-tree","-r","--name-only","HEAD"],cwd=R,capture_output=True,check=True,text=True).stdout.splitlines())
lr=[]
for x in links:
 if x["localOnly"]:
  p=(R/x["source"]).parent.joinpath(x["target"]).resolve(); assert p.is_relative_to(R)
  rel=p.relative_to(R).as_posix(); lr.append({**x,"resolved":rel,"existsNow":p.exists(),"inTree":rel in tree or any(t.startswith(rel.rstrip("/")+"/") for t in tree)})
assert len(links)==73 and len(lr)==7 and all(x["existsNow"] and not x["inTree"] for x in lr)
co=collections.Counter(x["coverage"] for x in png["entries"]); cc=collections.Counter(x["classification"] for x in cred["entries"])
reviewed=co["CURRENT_NATIVE_REVIEWED"]+co["PRIOR_FULL_RES_VERIFIED"]; pending=co["PENDING_NATIVE"]+co["NEEDS_TILING"]
assert reviewed+pending==381 and len(cred["entries"])==36
def w(n,s):(O/n).write_text(s.strip()+"\n",encoding="utf-8")
rows="\n".join("| "+x["source"]+" | "+x["target"]+" | yes | no |" for x in lr)
w("LINK_DISPOSITION.md",f"""# F03 local evidence links
All 73 prior targets were checked; seven local-only targets still exist on disk but are absent from the proposed reachable tree.

| Source | Target | Exists locally | In proposed tree |
| --- | --- | --- | --- |
{rows}

Proposed disposition: accept the local-only links as a disclosed publication limitation, pending explicit owner approval. No evidence was staged and no documentation changed.
""")
w("FINAL_TARGETED_REVIEW.md",f"""# PUB-04D2 targeted publication review
**INCOMPLETE — NOT PUSHED.** This was read-only inspection, not publication authorization. No push, dry-run push, fetch, stage, commit, ref/config edit, application test, Docker/database operation or deployment occurred.

## Identity
Branch {rec["branch"]}; HEAD {rec["head"]}; tree {rec["tree"]}. Accepted application parent {rec["parent"]}; tree {rec["parentTree"]}. Tracked/staged changes {rec["trackedStagedPorcelainCount"]}; untracked {rec["untrackedCount"]}, with zero added, missing or byte-changed against the prior hash inventory. Ten of ten annotated tag object/peel pairs match. Origin advertised only main at 4847e4e1901eb54d047f73e8db36dd0b60525823. All 80 prior indexed artifacts matched actual bytes and SHA-256.

## Targeted closure
F01: {reviewed}/381 unique reachable PNG blobs have readable native/full-resolution review ({co["CURRENT_NATIVE_REVIEWED"]} current and {co["PRIOR_FULL_RES_VERIFIED"]} prior individually evidenced). {pending} remain: {co["PENDING_NATIVE"]} pending native and {co["NEEDS_TILING"]} needing readable tiling. The 61 atlas-embedded duplicates are flagged within the 381. Contact-sheet triage is not counted. No QR visible in reviewed frames; pending QR status is unknown. Indices 52–67 were extracted, not credited as inspected.

F02: All 36 generic occurrences in 28 blobs received redacted historical-context classification: {cc["demonstrably synthetic fixture"]} synthetic fixture occurrences and {cc["non-secret identifier/configuration"]} non-secret variable/configuration references. Related demo fallback definitions were reviewed separately without copying values. None of the 36 was classified real or unresolved. No live credential validation was attempted.

F03: Seven of 73 links target local-only evidence absent from the proposed tree. Exact paths are in LINK_DISPOSITION.md; owner decision remains pending.

F04–F06: owner decisions remain on team/university sharing consent, rights for 20 dish JPGs, no root LICENSE, author/tag and Windows-path exposure, 1,356 committed evidence files, and GitHub settings not independently available through the public API. The 1,118 untracked files, including Ramanam_Menu.pdf, remain local. Prior visual review of 20 JPGs and both PDFs does not establish image rights.

F07: Actions disablement remains owner-reported. Hosted CI named-container incompatibility is deferred before later main/PR CI use. F08: preserve the historical 54/56 controlled-risk index and two schema byte gaps.

The exact one-branch/ten-tag atomic refspecs remain in the prior VALIDATED_PUSH_PLAN.md; no command was executed. Atomic server support remains pending PUB-05.

## Resume
Continue native PNG inspection at index 52 and tile index 359. Reuse individually verified ledger entries and hashes. Classify any QR locally without visiting it. A material exposure requires BLOCKED — NOT PUSHED. Technical readiness cannot be declared until F01 is complete and other publication prerequisites are addressed.
""")
w("FINDINGS_LEDGER.md",f"""# Findings ledger
| ID | State | Evidence and next action |
| --- | --- | --- |
| F01 | Review-blocking | {reviewed}/381 PNGs reviewed, {pending} unresolved. Resume index 52; tile 359. |
| F02 | Classified within candidate scope | 28 blobs, 36 occurrences; {cc["demonstrably synthetic fixture"]} synthetic, {cc["non-secret identifier/configuration"]} references. |
| F03 | Owner decision | Seven local-only evidence links absent from proposed tree. |
| F04 | Owner decision | Sharing consent, 20 photo rights, no-LICENSE posture. |
| F05 | Owner decision | Metadata, paths, 1,356 committed evidence files; 1,118 untracked remain local. |
| F06 | Owner verification | GitHub administrative settings inaccessible to unauthenticated review. |
| F07 | Deferred | Keep Actions disabled; resolve named-container mismatch before main/PR CI. |
| F08 | Historical limitation | Controlled-risk index 54/56; two schema byte gaps. |
""")
w("OWNER_AUTHORIZATION_CHECKLIST.md","""# Owner decisions for a later stage
No box is approved by this review.
- [ ] Establish team/university consent for source, history and committed evidence.
- [ ] Establish redistribution rights for all 20 dish JPGs.
- [ ] Decide no root LICENSE posture separately.
- [ ] Accept or separately address author/tag metadata, Windows paths and 1,356 committed evidence files.
- [ ] Accept seven local-only links as disclosed limitation, or authorize separate correction.
- [ ] Verify main protection, scanning, Actions state and permissions, contributor approval, retention, budgets/storage and alerts in GitHub UI.
- [ ] Keep 1,118 untracked files local unless individually reviewed and authorized.
- [ ] After F01 closure, decide PUB-04E; authorize PUB-05 separately. PUB-06 follows actual publication.
""")
w("REF_RESOURCE_RECONCILIATION.md",f"""# Read-only ref and resource reconciliation
Branch {rec["branch"]}; HEAD {rec["head"]}; tree {rec["tree"]}; accepted parent {rec["parent"]}; parent tree {rec["parentTree"]}. Tracked/staged changes {rec["trackedStagedPorcelainCount"]}. Untracked {rec["untrackedCount"]}; compared with prior byte/SHA-256 inventory: {len(rec["untrackedMissing"])} missing, {len(rec["untrackedAdded"])} added, {len(rec["untrackedChanged"])} changed. Ten of ten tag object/peel pairs match. Prior evidence index: 80/80 artifacts match bytes and hashes.

Read-only remote advertisements at beginning and end showed only main at 4847e4e1901eb54d047f73e8db36dd0b60525823. Proposed branch and tags were absent. No remote mutation occurred. Origin remains the previously validated canonical URL. No DB, Docker or application resource was touched. Only the unique external PUB-04D2 package was written.
""")
w("COMMAND_LEDGER.md","""# Command and inspection ledger
Read-only Git: rev-parse, branch --show-current, status --porcelain -uno, ls-files --others, ls-tree, cat-file blob, selected log, tag object/peel queries, and two ls-remote --heads --tags origin checks. Neither remote check changed refs.

External Python helpers checked the 80 prior indexed artifacts, 1,118 untracked hashes, ten tag pairs, redacted credential contexts, local links, PNG hashes and ledger coverage. First reconciliation helper call failed on an invalid parent-tree rev-parse form (exit 128). The helper was corrected outside the repository and completed without repository mutation.

Current readable PNG inspections include indices 0–51; indices 52–67 were extracted but not credited as inspected. Seven additional prior full-resolution inspections were individually verified. No QR was decoded, visited or transmitted. No application tests, Docker/database actions, Git mutation or publication occurred.
""")
print("reports written",reviewed,pending,len(lr))

