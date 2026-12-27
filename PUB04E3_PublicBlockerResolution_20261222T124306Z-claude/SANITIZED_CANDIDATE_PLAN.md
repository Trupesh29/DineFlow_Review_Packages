# Sanitized public candidate plan (strategy B): PLAN ONLY, NOT IMPLEMENTED

Nothing in this plan has been executed. Each phase needs **explicit owner approval** before it starts. The frozen repository (HEAD `9ce0f7c`, 10 tags, 1,118 untracked files) must stay unchanged: **no history rewrite, no filter-repo or BFG run on the original, no tag changes.**

## Phase 0: Gates before any construction
1. Teammates' written consent to publishing their work and to an attribution form (RIGHTS_AND_CONSENT_MATRIX §C).
2. An answer from Ramanam about the name, menu and price data (a photo answer is optional for B).
3. The owner approves this plan's exclusion list and chooses where the candidate workspace lives (see Phase 2).
4. The owner chooses a licence, or explicitly no licence. With no licence the code is visible but all rights reserved.

## Phase 1: Exclusion and inclusion manifest (review artifact, no repository change)
Build `CANDIDATE_MANIFEST.json` from `git ls-tree -r HEAD`. Each file is listed with its blob id and a reason code: INCLUDE, EXCLUDE or REPLACE.

| Category | Rule | Approximate count |
|---|---|---|
| Application source (`apps/`, `packages/`, `infrastructure/`, `scripts/`, `tests/`, root configs) | INCLUDE, after the targeted scans below | bulk of tracked files |
| `apps/guest/public/images/ramanam/*.jpg` | **REPLACE** with original placeholder images of the same filename and dimensions (generated plain or illustrative art, clearly labelled "placeholder"), so `imageKey` and the code stay unchanged | 20 |
| `docs/milestones/**` | **EXCLUDE** entirely: evidence, logs, screenshots, locators, profile paths, LAN IPs, 7 local-only links | 1,356 |
| `docs/datasets/ramanam/screenshots/**` | EXCLUDE (dish thumbnails) | all |
| `docs/design/visual-atlas.html`, `docs/design/frontend-handoff/screens/F0*.png` and the matching `reference/F0*.html` | EXCLUDE, unless team consent covers the concept screens | 1 + 6 + 6 |
| Other `docs/design/**`, `docs/blueprint/**`, `docs/architecture/**` | INCLUDE only after a targeted text scan (paths, IPs, names) and team consent | review |
| `engineering/spikes/**` | EXCLUDE or review (it contains a profile-path document and an older guest screenshot) | review |
| Any file matching the text patterns in TARGETED_REFERENCE_LEDGER §4 (profile path, private IP, `tbl_` id, `DF-` code) | EXCLUDE or redact in the candidate copy only | 16 + 8 + 36 files (overlapping) |
| `.github/workflows/**` | INCLUDE only with Actions **disabled** on the repository. Note the hosted-CI incompatibility. | — |
| `.env`, `node_modules/`, `dist/`, untracked files, `Ramanam_Menu.pdf` | Never included | — |
| `AGENTS.md` and docs that reference excluded paths | INCLUDE with a PUBLIC_NOTICE explaining that evidence is withheld | — |

Add `PROVENANCE.md` to the candidate. It states:
- the source commit `9ce0f7cb9c58f40bed19a528541814d0b3d4ce38` and tree;
- the names and target commits of the 10 original tags, cited only, not published;
- that milestone evidence is retained privately;
- the 54/56 historical disclosure summary;
- that the images are placeholders.

## Phase 2: Construction without touching the frozen working tree
**Recommended technique (index-only, same object store, no working-tree change):**
1. `GIT_INDEX_FILE=<scratch index> git read-tree --empty`, then `git update-index --add --cacheinfo` for each INCLUDE blob from the manifest. Placeholder blobs are created with `git hash-object -w` from files generated in a scratch area.
2. `git write-tree`, then `git commit-tree <tree>` with **no parent** and the owner-chosen author identity, giving a fresh root commit.
3. `git update-ref refs/heads/public/sanitized-v1 <commit>`. This is a new branch only; `feat/m2f-exceptions-closure`, `main` and the tags are untouched.
4. Pushing **only** that branch sends only objects reachable from that commit. Excluded blobs stay local even though they sit in the same object store.

**Verification checkout location:** an owner decision. AGENTS.md rule 1 keeps all DineFlow work in `F:\DineFlow`. Rule 6 forbids random root-level directories, and a new untracked folder would change the protected untracked inventory. Options:
- (a) `git worktree add` in an approved location plus a `.gitignore` entry (a tracked change needing approval);
- (b) `git archive public/sanitized-v1` extracted into an owner-approved scratch location for build and test only.
Choose before Phase 3.

## Phase 3: Targeted verification of the candidate (not M2 regression)
1. Scan the candidate tree with the same counts-only patterns: zero `tbl_` ids, zero `DF-` codes, zero profile paths, zero private IPs (unless approved), zero non-demo emails. Re-run the credential classifier used in PUB04D2.
2. Binary audit: zero JPGs other than the placeholders, zero PNGs except approved design assets, zero PDFs. Confirm each placeholder's SHA-256 differs from every original dish blob.
3. Install with the existing lockfile (no upgrades), then run typecheck, lint and build. Check that the guest menu renders placeholders (one browser check against an isolated disposable database, if Docker use is separately authorized).
4. Confirm that `git rev-list --objects public/sanitized-v1` contains none of the excluded blob ids. This is the decisive privacy check.
5. Run a link check on the included docs. Record the results in a new evidence package outside the candidate.

## Phase 4: Publication gate (separate task, separate approval)
- Freshly read the remote refs (`git ls-remote`) and settings (GITHUB_UI_CHECKLIST).
- Confirm that remote `main` is still `4847e4e…` or record its new value.
- Push **only** with an explicit refspec, for example `git push origin public/sanitized-v1:refs/heads/public-sanitized`. Never use `--all`, `--mirror` or `--tags`, and never push the original tags.
- Whether the public candidate later becomes the repository's default branch (and what happens to the existing 7-commit `main`) is a separate owner decision. **Preserve the existing remote `main`. Don't force-push it.**
- Visibility switches to public only after the candidate branch is the only content the owner wants to expose. If the remote already holds other refs, those become public too, so fresh inspection is mandatory.

## Impact summary
| Area | Impact |
|---|---|
| Original tags | Not published. Cited by hash in PROVENANCE.md. |
| Provenance | Publicly asserted, not publicly verifiable. The original repository stays the private source of truth. |
| Functionality | Unchanged, apart from placeholder imagery. |
| Attribution | Moves from commit metadata to the README or AUTHORS, per teammate preference. |
| Effort | Roughly one focused session for the manifest and construction, plus one for verification. |
