# R04 freeze record

| Field | Value |
|---|---|
| Authorization | Owner, explicitly, 2026-12-23: "I explicitly approve R04 final acceptance and authorize Option A — R04 freeze." |
| Accepted application commit | `469ebadd5271a622ea0c83f8c7517f015b1380f7` |
| Accepted tree | `284ee972d84b48176e9d109fd016647cebba7f14` |
| Branch | `fix/r04-h-correction` |
| Gate run | `pnpm verify:m2` `20261223T062045Z-6d4ad1f4`, exit 0, `acceptanceEligible: true` |
| Verified tag | `r04-verified` (local, annotated), pointing **directly at `469ebad`** and not at the documentation commit |
| Documentation commit | The commit that adds this file. Its parent is `469ebad`, and it changes only `docs/milestones/R04/` |
| Existing tags | 10 milestone tags, preserved unchanged. `m2-verified` and `m2h-verified` still point at `a781987` |

## Documents frozen with R04

- `docs/milestones/R04/R04_API_CONTRACT_ADDITIONS.md`: owner-approved Option A, the three reconcile routes.
- `docs/milestones/R04/M3_FOLLOWUP_REGISTER.md`: R04I-C-02 (P2), R04I-C-01 (P3), R04I-C-04 (P3) and R04F-A13 (P3).
  None is implemented.
- `docs/milestones/R04/R04_FINAL_ACCEPTANCE.md`
- `docs/milestones/R04/R04_A13_DISPOSITION.md`
- `docs/milestones/R04/R04_PHYSICAL_VERIFICATION.md`
- `docs/milestones/R04/R04_FREEZE_RECORD.md`

## Owner decisions at freeze

1. The freeze documents and a documentation-only commit are approved. Each file was staged by its explicit path.
2. The local annotated tag `r04-verified` on `469ebad` is approved.
3. R04F-A13 is added to the M3 register as P3, non-blocking. No correction is implemented now.
4. M2-UX-02 is accepted as PARTIALLY SATISFIED. Untested scenarios are not marked as passed, and no phone retest is
   required.
5. The candidate build is retained. The original M2 build backup and all database backups are preserved. No further
   restore test is required, and the existing restore limitations are recorded.
6. All retained stopped containers, volumes, databases, review packages, historical evidence and unrelated untracked
   files are preserved. Nothing was deleted, reset, pruned or restored. The temporary phone-test credentials are
   treated as compromised.
7. No application, test, harness or configuration change was made.
   - No regression rerun.
   - No UI redesign.
   - No push, merge, pull request, deployment or hosted CI.
   - No M3 implementation.
   - No change to existing tags.

## Next, each needing a separate owner authorization

- GitHub publication review: consent, rights, policy, privacy and licence. R04 does not approve publication.
- M3 planning.
