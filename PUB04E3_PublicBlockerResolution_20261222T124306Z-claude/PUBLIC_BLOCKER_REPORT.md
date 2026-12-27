# PUB-04E.3 public publication blocker resolution

**PUBLICATION BLOCKER RESOLUTION PLAN READY — OWNER PREREQUISITES PENDING — NOT PUSHED**

The owner wants a **PUBLIC** repository. This run investigated the remaining blockers and planned the safest public route. It does not authorize publication, rewrite history, change permissions or edit the application. It is not a public clearance.

## Blocker status
| # | Blocker | Status now | What resolves it |
|---|---|---|---|
| 1 | Payment references (4 images) | **RESOLVED: VERIFIED_SYNTHETIC.** Visible values exactly match the committed literals in `tests/e2e/m2e-billing-settlement.spec.ts` at the commit that added each screenshot. Index 183 is a renamed copy of the spec's card-payment frame (inferred). | Nothing (who renamed 183 is optional) |
| 2 | Display codes (6 images, plus 6 text occurrences) | **Low risk.** Test-generated, with no authentication significance; expiry unproven but immaterial. | Owner accepts (A), or exclude (B) |
| 3 | Table locators (12 images, **plus 15 ids in 16 text files**, a new finding) | Synthetic origin demonstrated. **Invalidation proven for 4 of 12 images only.** | Owner accepts as a documented limitation (A), or exclude (B) |
| 4 | Dish photos: 20 JPGs plus **18 confirmed thumbnail screenshots** (56 low-likelihood not inspected) | **BLOCKED for A.** THIRD_PARTY_PERMISSION_REQUIRED (Ramanam or the photographer) | Ramanam's written permission (A), or placeholders (B) |
| 5 | Ramanam name, menu text and prices as demo data | **Open** for both strategies (restaurant content) | Ask Ramanam |
| 6 | Team consent: work, concept screens F01–F06 plus the atlas copy, identities (3 emails, 4 names, 1 tagger), evidence | **BLOCKED for both** | Each teammate's written consent |
| 7 | University sharing rules | **Unknown**; none recorded | Ask the module leader |
| 8 | Text exposure: one Windows profile name (14 occurrences, 8 files; **corrects PUB-04E**), LAN, Docker and `10.x` IPs (107 occurrences, 36 files), workspace paths | Owner decision for A; excluded in B | Accept (A), or exclude (B) |
| 9 | Unsafe local refs: 4 `refs/codex/turn-diffs/checkpoints/*` (reach `Ramanam_Menu.pdf` and 127 extra evidence files) and `recovery/m2c-aborted-20261214` (16 extra objects) | **Procedural blocker** | Explicit-refspec pushes only; never `--all`, `--mirror` or `--tags` |
| 10 | Seven local-only links | Proposed limitation, **not owner-approved** | Owner accepts (A); excluded in B |
| 11 | Licence | Deferred; no LICENSE created | Owner choice |
| 12 | GitHub safeguards and live remote state | Unverified; the local `origin/main` ref is stale | Owner UI checklist plus a fresh `ls-remote` at the push gate |
| 13 | Text privacy coverage | Pattern scan of 1,928 reachable text blobs done; **no line-by-line human read of free text** | Accept residual risk, or limit scope (B) |
| 14 | 54/56 historical disclosure; Actions disabled | Preserved | — |

## Strategy outcome
**Recommended: strategy B, a sanitized fresh-history candidate,** once teammates consent. It removes the dependency on photo rights and removes identity, locator and log exposure. The frozen repository and its 10 tags stay as the private record of truth. Strategy A remains possible only with Ramanam's written photo permission, full team consent, and acceptance of the listed limitations. **Postpone** if any teammate declines or Ramanam refuses the use of its name and menu. See PUBLIC_STRATEGY_COMPARISON.md and SANITIZED_CANDIDATE_PLAN.md.

## Shortest safe next action
Send the unsent teammate and Ramanam requests (RIGHTS_AND_CONSENT_MATRIX.md). On the teammates' yes, authorize **Phase 1** of the sanitized plan (manifest only; no repository change).

## Limitations and deviations
- **Payment screenshots:** viewed at native resolution, as authorized. Values were transcribed and compared only in local commands, and are withheld from all reports.
- **Thumbnail detection:** a unique-colour heuristic plus visual inspection of 18 candidates. 56 low-scoring guest screenshots were not individually inspected.
- **Locator invalidation:** judged from committed records only, with no database query. A design TTL or drop-at-cleanup is not treated as proof.
- **Phone-like numbers:** classified by context, not individually proven.
- **No external contact,** GitHub access, push, fetch or settings change.
- **Earlier PUB-04E statements corrected here** (see RESOURCE_RECONCILIATION.md). The earlier files were not modified.
- PUB-05, PUB-06, R04 and M3 were not started.

**NOT PUSHED.**
