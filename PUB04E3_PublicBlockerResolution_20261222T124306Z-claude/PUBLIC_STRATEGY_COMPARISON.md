# Public strategy comparison (PUB-04E.3)

Owner decision on record: **PUBLIC visibility**. Both strategies below are public. Neither is authorized by this document. Each needs explicit owner approval, a fresh read of the remote refs and settings, and a separate push gate.

## Facts that shape the choice
- **Remote `main`:** the last observed `main` (`4847e4e`, local ref only) has 7 commits. It contains no `docs/milestones` files and no dish JPGs, and it is an ancestor of HEAD. So the sensitive material hasn't been published (as far as the stale local ref shows).
- **Tags:** all 10 annotated tags are ancestors of HEAD and add no objects beyond HEAD's history. **But** every tag points into the history that contains the photos, thumbnails, identities and evidence.
- **Local refs not to publish:** 4 local `refs/codex/turn-diffs/checkpoints/*` refs reach `Ramanam_Menu.pdf`, 127 extra `docs/milestones` files and 4 `docs/` files. Branch `recovery/m2c-aborted-20261214` holds 16 objects not in HEAD or the tags. **Any `--mirror` or `--all`-style push is unsafe.** Only explicit refspecs are acceptable.
- **The real blocker:** the photo rights belong to a third party, and only Ramanam (or its photographer) can clear them. Strategy A depends on that. Strategy B removes the dependency.

## Comparison
| Factor | A: full original history plus the 10 tags | B: sanitized candidate (fresh history) |
|---|---|---|
| What is public | All 181 commits, all identities, all 1,356 milestone files, 381 PNGs, 20 JPGs, the atlas, logs | One (or a few) new commits containing an approved file set only |
| Dish photos (20 JPGs plus 18 or more thumbnail screenshots) | **Requires Ramanam's permission**; otherwise blocked | Excluded and replaced by original placeholder art; no permission needed for the photos |
| Possible thumbnails (56 unconfirmed screenshots) | Must be accepted as residual risk, or fully inspected | Excluded with all milestone screenshots |
| Restaurant name, menu text and prices | Needs owner judgement (ask Ramanam) | Same. Can't be avoided without changing the demo dataset, and AGENTS.md rule 16 makes Ramanam the active dataset. Ask Ramanam. |
| Team consent for their work | Required | Required (their code and docs are still published) |
| Contributor emails in metadata | Published permanently; each person must consent | Avoided: the new commit uses an author identity the owner chooses. Attribution goes in the README as the teammates agreed. |
| Table locators and display codes (synthetic; partly proven invalid) | Accept as a documented limitation | Excluded (screenshots and the 16 text files) |
| Profile path, LAN IPs, workspace paths in logs | Accept, or no | Excluded or redacted with the evidence logs |
| Payment references | VERIFIED_SYNTHETIC; no blocker | Same; excluded anyway with the screenshots |
| Provenance (milestone tags, M2 freeze) | Fully preserved and verifiable by anyone | **Lost publicly.** The new history can't carry the original tags, so cite them by commit hash in a PROVENANCE note. The original repository stays the private record of truth. |
| Original 10 tags | Published | **Not published.** They expose the excluded history. Optionally create new public tags on the candidate later. |
| Seven local-only links | Documented limitation | Removed with the evidence docs, or kept as a limitation |
| Historical 54/56 disclosure | Preserved | Preserved in the original repository; the candidate keeps a summary disclosure |
| Functionality | Unchanged | The guest menu must still work: replace the JPGs with same-name placeholders (image keys unchanged) and re-run targeted checks (build, guest menu render, `verify:ramanam` image count) |
| Effort | Low technically, but gated on external permission (unknown timeline) | Moderate: build the file list, placeholders, verification and review. Controllable by the team. |
| Reversibility | None once public | Better: excluded material never leaves the machine |
| Risk to frozen repository | None, if pushed with explicit refspecs | None, if built without rewriting (new orphan history) |

## Recommendation
1. **Shortest safe path to PUBLIC: strategy B.** Start only after the teammates consent to publishing their work and Ramanam has been asked about the name, menu and prices (the photos are excluded either way).
2. **Strategy A** only if Ramanam grants **written** permission for the photos, **all** teammates consent to identities and evidence, and the owner accepts the documented limitations: locators with partly proven invalidation, LAN and profile paths in logs, 56 uninspected low-likelihood screenshots, and 7 local-only links.
3. **Postpone publication** if any teammate declines, or if Ramanam declines the use of its name and menu. Strategy B can't fix those without changing the dataset, which rule 16 forbids.
