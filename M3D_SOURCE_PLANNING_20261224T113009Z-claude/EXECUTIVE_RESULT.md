# M3D source planning: result

**M3D SOURCE PLANNING COMPLETE — READY FOR ARCHITECTURE RECONCILIATION — NO IMPLEMENTATION AUTHORIZED**

Base: commit b2ae0314c6664f8f3e7477eff3b6667d18cf37f0. Read-only work; CP08 was not begun.

## Findings

1. **D-08 means one native PostgreSQL sequence for the whole database**: start 1, gaps allowed, never reset, at least six digits. It is recorded as open; no formal approval was found.
2. **Three provisional directions differ from it**: restaurant scope (D-D01), a counter row (D-D02 if read that way), and a computed start (D-D05).
3. **A counter row would introduce a deadlock** with today's lock order. This follows from the source; it was not run.
4. **Only two runtime places create orders**, guest and staff POS, both through one function. No screen, contract or query reads meaning into a number.
5. **The Ramanam database has 0 orders and no sequence**, so starting at 1 is safe there.
6. **The order covers 4 of the 16 registered M3D requirements.** Guest workflow, notes, the shared-dish deadlock (M3-SYNC-06) and D-09 have no checkpoint.
7. **The cutover preflight counts migrations.** The new one must be applied before the new version's preflight can pass.

## Owner decisions before CP08

| ID | Decision | Recommendation |
|---|---|---|
| OD-1 | Approve D-08 as written, or require numbering per restaurant | Approve D-08 as written |
| OD-2 | Where the other 12 M3D requirements go | M3-SYNC-06 into M3D CP09; the rest into later M3D checkpoints |

## Not verified

- Whether Prisma 7.10.1 reports the sequence as drift. This is the first CP08 test and a stop condition.
- Everything in ACCEPTANCE_LEDGER.csv: 24 of 24 NOT_RUN.
- "Software Engineering Intelligence Skill": not installed in this session, so not used.
