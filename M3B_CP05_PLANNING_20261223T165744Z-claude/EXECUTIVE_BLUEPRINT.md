# M3B CP05: closing the old way in, and closing M3B

**CP05 BLUEPRINT READY — INDEPENDENT REVIEW REQUIRED — SCOPE UNAPPROVED — NON-DEPLOYABLE**

Planning only. Nothing was implemented, tested, committed or deployed, and no database was opened. Base: `d4c46dd31eadd984859d4cf5938c61ce4b09edf3`.

## In short

A guest can still order the old way by a hand-made request: `POST /guest/orders/initial`. That order comes from a phone nobody verified, and it can get stuck. CP05 closes this entrance, gives staff a clear way out for any such order, moves the old tests to the new way in, repairs the tests that disturb each other, and completes the M3B gate.

No database change and no new dependency.

## Six workstreams

| | Finding | Proposal |
|---|---|---|
| **WS1** Close the route | One public route creates unverified orders. The guest page no longer uses it for new phones | Answer `410` with code `CLAIM_REQUIRED`, without touching the database. Remove its service, client method and types |
| **WS2** Waiting old orders | Every way of closing a visit already requires zero waiting orders, so with no open visit none can be left. While a visit is open, staff can always **reject**; Accept fails with a text that leads nowhere | Keep the refusal, explain the way out: reject, then enter it in POS. Extend the cutover check |
| **WS3** Callers | 419 active matches in 61 files; 63 tests | 30 tests change only their setup, 7 use a fixture, 3 replace admission assertions, 15 are guest-page ports, 8 stay |
| **WS4** CP04-R-01 | Wider than reported: file order depends on a **cache**, and two more files are exposed | Restore the menu after each test that changes it, and stop early if it was left changed |
| **WS5** G06 | The approved text exists only outside the repository. One row and its name need your decision | Copy it, correct one row, explain the name |
| **WS6** M3B gate | **`M3-RES-02` (P1, mandatory for M3B) was never built** | A small M3 registry and runner |

## What needs your attention first

1. **Two approved texts disagree about the route.** M3-I-ACC-06 and G06 say old stored answers still replay and new orders get `409`. Your CP03 and CP04 records say `404`/`410`. I recommend `410` (D5-1).
2. **The mandatory M3 gate is missing** (D5-9). Without it, or your decision to move it, M3B cannot be frozen.
3. **"G06" is already taken** in `docs/blueprint/v0.2/DECISIONS.md` by the open hosting gate (D5-7).
4. **Green once is not green.** The same code gave 166 of 166 for me and 157 of 166 for the reviewer, because my copy had a cached file order (WS4).

## Estimates, not promises

| Part | Estimate | Basis |
|---|---|---|
| Implementation and author verification, by me | 2.5 to 3.5 hours | CP03 took 1 h 40 min, CP04 45 min; this touches 63 tests and adds a gate |
| Independent blueprint review | 20 to 40 minutes | CP04's took about 15 |
| Independent acceptance | 40 to 75 minutes | CP04's took about 20; more suites and two red runs |
| Corrections, if any | 30 to 60 minutes a round | |

A busy computer lengthens all of these.

## Next step

Independent blueprint review, then your answers to `OWNER_DECISION_REGISTER.md`, then a separate implementation authorization. A frozen M3B is still **not** a release.
