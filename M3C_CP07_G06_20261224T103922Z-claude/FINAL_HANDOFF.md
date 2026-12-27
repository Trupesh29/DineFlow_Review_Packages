# M3C: final candidate for the combined independent acceptance of CP06 and CP07

## M3C CANDIDATE RESEALED — READY FOR COMBINED INDEPENDENT ACCEPTANCE — NON-DEPLOYABLE

| | |
|---|---|
| **Candidate to review** | `58135f3dbfef3f6053fbab9c4f0dd2fcf1d56c187edb3ae173223046f1f2170c` |
| Against HEAD `ca2027e5718f7b664b32426f5fcdae943bf48c8e` | 26 modified, 3 added, 0 deleted; uncommitted on Trupesh2 |
| Tested before | `58abe7c68d705419af661c24fe3941f3f2d9f1e112399e71ff2ab98d5b0adaf2`, package `M3C_CP07_20261224T095449Z-claude`, unchanged (300 files, index `cc2bff86…`) |
| Difference | two sentences in `docs/decisions/G06_DIRECT_CLAIM.md`, lines 42 and 47, approved by the owner on 2026-12-24 |

## The two sentences
1. Rule 13 now ends: "The separate check of a first order whose answer was lost stays until its retirement is reassessed in M3G"
2. "Orders left from before" now begins: "An order sent by a phone that nobody verified can never be accepted."

Diff: `evidence/G06.diff`. The rest of the record, G03 and the open hosting gate G06 are untouched.

## Why the CP07 evidence still counts
| Question | Answer | Proof |
|---|---|---|
| Did anything else change? | No. All 28 CP07 files are byte-identical | `evidence/delta-proof.json` |
| Does code, a test, a script or a setting read this record? | No, none names it | same |
| Does the gate cover documents? | No. Its scope is `apps`, `packages`, `scripts`, `tests` and the root settings; 345 of 347 files are identical, the other two are compiler caches that Git ignores | `evidence/gate-source.json` |

**Status of the evidence:** AUTHOR_VERIFIED on 58abe7c6 and still eligible for 58135f3d. No test was run again for this correction, and none is independent.

One consequence for text checks: the review tool `docs-proof.mjs` in older packages compares G06 with its earlier wording and will report these two sentences. That is the approved change.

## What to review, and how
Everything in `INDEPENDENT_REVIEW_HANDOFF.md` of the CP07 package stays valid: commands, expected results, setup. Use the fingerprint above. In particular, prove afresh:
- privacy of the release reason, including an old stored event
- the four staff roles are told; kitchen, phones and other restaurants are not
- nothing carries over between visits, also for connections half way in
- the open release form keeps its phone
- the four retired routes and the fifth way through order acceptance stay closed
- **the CP06 qualification, not independently verified:** `replacement-request` no longer checks the bootstrap cookie

## Not done
No staging, commit, tag, push, deployment, cutover or M3D work. The databases were not opened for this correction, so their fingerprints were not taken again; the last comparison is the one sealed with CP07. Deferred items: `EXECUTIVE_RESULT.md` of the CP07 package.
