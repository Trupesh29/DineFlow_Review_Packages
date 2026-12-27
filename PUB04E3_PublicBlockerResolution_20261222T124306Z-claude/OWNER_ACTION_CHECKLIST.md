# Owner action checklist (PUB-04E.3)

Visibility decision on record: **PUBLIC**. The items below are split into what the evidence already settles, what only certain people can grant, and what you may choose to accept as a documented limitation. You are not asked to attest to anything you don't know; each item names the evidence or the person to ask.

## 1. Factual verification: settled by evidence (no attestation needed)
| Item | Result | Evidence |
|---|---|---|
| 4 payment references | VERIFIED_SYNTHETIC: exact match to committed test literals | TARGETED_REFERENCE_LEDGER §1 |
| 6 display codes | Test-generated, no authentication value | TARGETED_REFERENCE_LEDGER §3 |
| 12 table locators and 16 text files of ids | Synthetic (random per run-owned database). Invalidation proven for 4 of 12 images; unproven for the rest. | TARGETED_REFERENCE_LEDGER §2 |
| Dish photo origin | All 20 come from the Ramanam menu PDF; no rights record | RIGHTS_AND_CONSENT_MATRIX §A |
| Dish thumbnail copies | 18 screenshots confirmed; 56 low-likelihood screenshots not individually inspected | RIGHTS_AND_CONSENT_MATRIX §A |
| Profile path in logs | 14 occurrences in 8 files (corrects PUB-04E) | TARGETED_REFERENCE_LEDGER §4 |
| Unsafe local refs | 4 `refs/codex/…` checkpoint refs (they reach the menu PDF) and 1 recovery branch | PUBLIC_STRATEGY_COMPARISON |

## 2. Permissions only these people can grant
- [ ] **Ramanam, or the photograph rights holder:** may the 20 photos be published? *(Needed for strategy A only.)* Draft in RIGHTS_AND_CONSENT_MATRIX.
- [ ] **Ramanam:** may its name, menu text and prices be published as demo data? *(Needed for both strategies.)*
- [ ] **Each teammate:** consent to publishing their work, the concept screens, their identity in the history (strategy A), and the evidence; plus their attribution preference. Draft in RIGHTS_AND_CONSENT_MATRIX.
- [ ] **Module leader or university:** is public publication of the coursework permitted, and on what conditions? Draft in RIGHTS_AND_CONSENT_MATRIX.
- [ ] **You, the owner:** choose a strategy: **B (recommended)**, A, or postpone.
- [ ] **You:** choose a licence, or none (with none, the code is visible but all rights reserved).
- [ ] **You:** authorize each later phase separately: building the manifest, building the candidate, its workspace location, verification, and the push gate.

## 3. Optional documented limitations (accept or reject; relevant mainly to strategy A)
- [ ] Table locators and ids whose invalidation is unproven for 8 of 12 images (low risk: disposable test databases).
- [ ] LAN, Docker and `10.x` IPs, and `F:\DineFlow` workspace paths, in logs.
- [ ] One Windows profile name in 8 files.
- [ ] 56 guest screenshots not individually inspected for thumbnails.
- [ ] The seven local-only evidence links. These are **proposed only, not yet approved**.
- [ ] Historical 54/56 controlled-risk index disclosure (preserved; no action).

## 4. Settings you verify yourself, at the push gate
- [ ] Work through PUB04E `GITHUB_UI_CHECKLIST.md` (Actions disabled, `main` protections, secret and push protection, Dependabot, $0 budgets).
- [ ] At the gate: a fresh `git ls-remote` of the exact remote refs. **Never** push with `--all`, `--mirror` or `--tags`.

## Shortest safe next action
Send the teammate consent request and the Ramanam request (both drafts are unsent). When the teammates say yes, authorize **Phase 1 of SANITIZED_CANDIDATE_PLAN** (the manifest only). It changes nothing in the repository.
