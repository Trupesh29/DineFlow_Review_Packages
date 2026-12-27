# Implementation blueprint

Proposed only. **Nothing here is authorized.** It assumes the recommended answers to OD-E1 to OD-E7.

## Checkpoints

| | CP12 Carts by visit | CP13 One order, same rules | CP14 Notes and fast entry |
|---|---|---|---|
| Requirements | M3-POS-01, 02, 03; R04I-C-04 | M3-POS-07, 05 | M3-NOTE-02, M3-POS-04; R04I-C-01 |
| Risk | R1: a wrong table is a wrong bill | R1: duplicate orders | R2; privacy of notes R1 |
| Needs | OD-E1 to E4 | CP12 | CP12, OD-E5, OD-E6 |
| Acceptance | ME-01 to ME-13 | ME-14 to ME-21 | ME-22 to ME-32 |
| Not in it | Notes, tabs, layout | Any server rule change | Server, contracts, guest page |

ME-33 and ME-34 belong to the final combined run.

## File impact (expected, not a diff)

| File | Checkpoint | Change |
|---|---|---|
| `apps/operations/src/features/waiter-pos/posCarts.ts` | 12 | **New.** Carts by staff and visit: read, change, remove sent, discard, clear for sign-out; heard by other tabs; unreadable content is treated as empty |
| `.../waiter-pos/WaiterPosPanel.tsx` | 12, 13, 14 | Uses the cart of the chosen visit; explicit choice; per-visit sending; lock; notes; reasons beside Confirm |
| `.../waiter-pos/posSubmission.ts` | 13 | Lock around read, record, send and check. Stored form unchanged |
| `apps/operations/src/workspaces/waiter/WaiterWorkspace.tsx` | 12 | Keeps the chosen visit; hands over the connection state |
| `.../auth/context/AuthContext.tsx` | 12 | Clears carts at sign-out and at another person's sign-in. M3F will change sign-out again (R04F-A13); keep this to one call |
| `apps/operations/src/lib/realtime.ts` | 14 | A menu event also refreshes the quote (PF-05) |
| `.../waiter-pos/PosCartLine.tsx` | 14 | **New**, if the panel grows further: one line with quantity, note and state |
| `.../waiter-pos/posCarts.test.ts`, `WaiterPosPanel.visitCarts.test.tsx`, `WaiterPosPanel.notes.test.tsx` | 12 to 14 | **New** tests |
| `WaiterPosPanel.draftVisit.test.tsx`, `lostAnswer.test.tsx` | 12 | Must pass. A check may change only where an accepted decision changes the behaviour, with the reason written down |
| `apps/api/src/modules/orders/tests/pos-orders.int.test.ts` | 13, 14 | **New** tests; no server code |
| `tests/e2e/m3e/pos-carts.spec.ts` | 12 to 14 | **New** browser journeys |
| `apps/api/package.json`, `scripts/verification/m3/m3b-registry.mjs` | 12 to 14 | Registration and counts |

No file is deleted. `schema.prisma`, migrations, contracts, API code, guest page, lockfile: **no change expected.** If one turns out to be needed, stop and ask.

## Order of work inside each checkpoint

1. Write the tests; see them fail for the right reason on the frozen commit.
2. Smallest change. 3. Tests pass. 4. Break it on purpose; the tests must notice. 5. Affected regression. 6. Seal.

CP12 red-first: the A, B, A path of `CURRENT_IMPLEMENTATION_ANALYSIS.md`; losing A's dishes when changing table; the silent first table with two open visits.
CP13 red-first: two tabs pressing at the same moment.
CP14 red-first: no note field; reason not beside Confirm; a price change that cannot be resolved.

## Going back

An older operations build ignores the new cart entries. It can read attempt records written by the new one. If such a record holds a note, the older build cannot repeat it but can check it. The API is the same for both.

## Effort

Active time, judged by the M3D checkpoints of similar size (14 to 21 minutes each, final run about 25): CP12 about 25 minutes, CP13 15, CP14 20, final run 30. Waiting for the owner or the reviewer is not included.

## Stop

- Any order, line, task, bill line, audit entry or event on a visit that was not confirmed.
- A server, contract or schema change seems necessary.
- An accepted test would have to be weakened.
- Two failed corrections of the same fault.
- P0 or P1; an unresolved P2; leftover resources; unexplained drift.

The three checkpoints can run one after another under one authorization, each only after the one before is sealed and passed. Then: author final run, Antigravity's independent acceptance, owner freeze, one local commit by Antigravity.

## Verification plan (all NOT_RUN)

- **Per checkpoint:** new tests, all operations units, affected integration, new journeys, `pos-draft-visit` (9), deliberate breaks.
- **Repeats:** ordinary checks 3; each new race 10; two tabs and checkout against Confirm 20, because one wrong result means a double or misplaced charge.
- **Barriers:** a held browser route or a held database lock, each seen to be reached. No waiting by time alone.
- **Final author run on a fresh copy:** full API integration (265 plus new), all units, the M3 gate, M2 browser files unmodified (9), T1 to T8 unadapted, money recomputed from the database, M3C and M3D attempt records repeated on the new build.
- **Money must stay:** gross 301500, adjustments 57000, net 244500, CGST 6113, SGST 6113, payable and paid 256726 paise, 9 receipts, 0 open; cash 110250, UPI 58276, card 88200; tender 125000, change 14750; T6-B 337.5 becomes 338 for each tax.
- **Independent (Antigravity):** all R1 rows and the affected R2 rows fresh.
- Full M1 and M2 gates stay in M3G.

## Environment for that run

Own PostgreSQL server, databases, ports and run names, with identity proof. Tests that name `dineflow-postgres-test` or port 5435 go through the redirect of M3D (`tools/isolate.cjs`), which refuses writable sessions on the shared server. At least 2 GiB free memory, processor below 70 %, C/D/F at least 8/5/10 GiB. Everything created is removed and counted; protected databases are fingerprinted before and after, read-only.
