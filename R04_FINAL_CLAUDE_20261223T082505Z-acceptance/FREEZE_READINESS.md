# R04 freeze readiness (proposal only; nothing created)

**No commit, tag, push, merge or freeze was made.** Each step below needs separate, explicit owner authorization.

## 1. Preconditions, verified 2026-12-23 08:25Z and again after A13

- HEAD `469ebadd5271a622ea0c83f8c7517f015b1380f7`, tree `284ee972d84b48176e9d109fd016647cebba7f14`, branch `fix/r04-h-correction`.
- 0 tracked modifications, 0 staged, 1120 untracked.
- 10 annotated tags, unchanged. `r04-verified` does not exist.
- The existing M2 freeze `m2-verified` / `m2h-verified` → `a781987` is untouched and must stay immutable.
- The live build output equals the candidate build (manifest `78b95ad2…`), so build and tree agree.

## 2. Proposed freeze documents

These paths do not exist yet, except the two marked "exists (untracked)".

| Path | Content |
|---|---|
| `docs/milestones/R04/R04_API_CONTRACT_ADDITIONS.md` | exists (untracked), sha256 `b39ed2eb…`. Owner-approved Option A, the three reconcile routes |
| `docs/milestones/R04/M3_FOLLOWUP_REGISTER.md` | exists (untracked), sha256 `251ee9c7…`. R04I-C-02 P2, C-01 P3, C-04 P3. **Add R04F-A13 P3** (text in A13_DIAGNOSIS.md §6) |
| `docs/milestones/R04/R04_FINAL_ACCEPTANCE.md` | Summary of FINAL_ACCEPTANCE_REPORT.md with package paths and hashes, no secrets |
| `docs/milestones/R04/R04_A13_DISPOSITION.md` | A13_DIAGNOSIS.md §1, §4–§7 |
| `docs/milestones/R04/R04_PHYSICAL_VERIFICATION.md` | The EVIDENCE_MATRIX phone table, the M2-UX-02 partial disposition, and an explicit NOT TESTED list |
| `docs/milestones/R04/R04_FREEZE_RECORD.md` | Candidate SHA and tree, gate run id, tag name and target, authorization quote and date |

Rules for the freeze commit:
- Stage **only** these paths, by explicit path (`git add -- docs/milestones/R04/<file>`).
- Never use `git add .`, `-A`, or any of the other ~1118 untracked files: historical M2F/M2G/M2H evidence, `Ramanam_Menu.pdf`, `docs/evidence/`.
- No traces, cookies, `runtime/secrets.json`, credentials or `audit.env` content.
- Then verify that the commit is docs-only:
  `git diff --name-only 469ebad <freeze-commit>` must list only `docs/milestones/R04/*`.

## 3. Proposed tag (do not create)

```
git tag -a r04-verified 469ebadd5271a622ea0c83f8c7517f015b1380f7 -m "R04 verified: candidate 469ebad (tree 284ee972), independent acceptance R04_I_CLAUDE_20261223T060253Z + R04_FINAL_CLAUDE_20261223T082505Z, gate 20261223T062045Z-6d4ad1f4"
```

- **Recommended target:** `469ebad` itself. It is the exact tree the gate, the browser probes and the phone test ran against, and it matches how the earlier `mX-verified` tags point at application commits.
- **Alternative:** the docs-only freeze commit, if the owner wants the tag to include the R04 records. The verification above must then show that it differs from `469ebad` only under `docs/milestones/R04/`.
- Local only. **No push of branch or tag.**

## 4. Not part of freeze, and not implied by it

- **GitHub publication** (origin `Trupesh29/DineFlow29`): needs a separate decision on team consent, content rights, university policy, privacy/author metadata and the licence. R04 readiness does **not** approve publication, push, hosted CI or a merge to `main`.
- **M3 implementation** of R04I-C-02 / C-01 / C-04 / R04F-A13.
- Restoring the frozen-M2 build into `F:\DineFlow\apps\*\dist`. Not recommended; guarded plan in RESOURCE_RECONCILIATION.json.
- Cleanup of retained runtimes (r04env and r04k containers and volumes, R04P01 runtime folder). Stop-only is preserved; any removal needs its own owner instruction.
