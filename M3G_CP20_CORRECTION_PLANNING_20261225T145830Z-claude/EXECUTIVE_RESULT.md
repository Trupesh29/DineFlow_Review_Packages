# M3G CP20: plan for a targeted correction

**M3G CP20 TARGETED CORRECTION BLUEPRINT COMPLETE — READY FOR INDEPENDENT EVIDENCE AND ARCHITECTURE REVIEW — NO IMPLEMENTATION AUTHORIZED**

## Result

The CP20 figures hold: I computed them again from the raw requests. Three things change the picture:

1. **Two of the findings break approved rules, not only my speed proposal.** The architecture asks for coalesced reloads (`ARCHITECTURE.md:111`, `:128`). The API rules ask for limited history lists (`API_CONTRACTS.md:11`).
2. **The burst is worse than reported.** While events keep coming, the bill screens drop every running answer and can stay on old data. The last answer came 49 to 86 s after the first order.
3. **The locked visit needs its own correction.** Correcting the bill screens cannot cure it. I also correct my own report: only staff got errors, no phone at another table.

## Proposal

| Part | What | Weight |
|---|---|---|
| **A** | One reload at a time for each group, and one more if something happened meanwhile | P2 |
| **B** | Open bills and history apart; history in pages of 50 | P2 |
| **C1** | Wait at most 2 s for a locked visit, then a named answer | P3 → P2 proposed |
| **D** | One safe log line with the cause of each unexpected error | P3 |

16 files, no database change, no new package, no larger pool. Then W0 to W9 and both gates again. About 5½ to 9¼ hours of my work on this laptop, without the review.

Ten decisions wait for you: OWNER_DECISION_HANDOFF.md.

## Not proven

- That A and B bring W2 under 10 s. The calculation says so for the bill screens; for the kitchen it is an expectation.
- That one phone can fill all connections. The code allows it; nobody has tried.
- How Prisma reports a lock time-out. First test of part C.

CP20 stays CONDITIONAL. NON-DEPLOYABLE. CP21 has not begun.
