# G06 record (D5-7)

**`docs/decisions/G06_DIRECT_CLAIM.md`** is the sealed draft `M3A_20261223T093930Z-claude/G06_DIRECT_CLAIM_PROPOSED.md` with these differences:
- Title and status: approved, with the owner's authority and date.
- G03 paragraph: says which text prevails.
- New paragraph: the *decision record* G06 (guest access) is not the *open gate* G06 (versions, hosting, backups), which stays open.
- Row for G03 rule 13: the first-order route is retired and repeats no earlier answer; the check of a lost first order stays until M3C.
- New short section on orders left from before, from D5-4.

All twelve rules are word for word the same.

| Document | Change |
|---|---|
| `docs/blueprint/v0.2/DECISIONS.md` | Pointer at G03; the open gate G06 marked as a different matter, its text kept |
| `docs/blueprint/v0.2/README.md`, `docs/README.md` | Pointer |
| `docs/demonstrations/SGP_DEMO_STORYBOARD.md` | Act 2: Start Ordering, Accept order |
| `docs/demonstrations/ACTOR_QUICK_REFERENCE.md` | Waiter row |

**Untouched, proven by hash:** G03 and 1,562 other historical, planning, design, evidence and migration files. Check: `node tools/docs-proof.mjs`, result `evidence/green/docs.json`.

**Superseded assertions.** Three tests asserted the old admission. Each of their assertions has a listed counterpart in `ASSERTION_PRESERVATION_MATRIX.csv`.
