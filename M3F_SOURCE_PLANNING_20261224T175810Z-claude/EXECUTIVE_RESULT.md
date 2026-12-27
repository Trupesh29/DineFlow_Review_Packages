# M3F: source analysis and blueprint

**M3F SOURCE ANALYSIS AND ARCHITECTURE BLUEPRINT COMPLETE — READY FOR INDEPENDENT BLUEPRINT REVIEW — NO IMPLEMENTATION AUTHORIZED**

Base: `29a2615`, read only. Nothing was run against a database; every proposed check is NOT_RUN.

## What M3F really is

The registry holds **nine requirements** for M3F, not only the four topics of the order: M3-SYNC-01, 02, 03, 05; M3-SEC-01, 03; M3-FIN-02, 03; M3-REG-02. It defines **no checkpoint numbers**. This blueprint uses four working groups, A to D; you give the numbers.

| Topic | Answer |
|---|---|
| Receipt numbers | Keep the format, try again on a collision. **No migration, no sequence** |
| Live prices | **Already mandatory in M3F** (M3-SYNC-02). Only the server side is missing |
| Sign-out | Take the workspace off the screen first, then sign out. And do not claim success when it failed |
| Floor text | One line; the state really means "no phone" |
| Role colours | Mandatory in the registry (Q-01), missing in the order. Needs your confirmation |

## New findings

| Id | Rank | Finding |
|---|---|---|
| M3F-N-02 | **P2** | If the sign-out request fails, the screen still shows the login page, but the sign-in on the server and its cookie keep working. On a shared tablet the next reload opens the workspace again |
| M3F-N-01 | **P2** | An owner signed out from elsewhere is told only while the Billing tab is open. (A manager is always on Billing.) On Tables, Menu, Stations and Settings the page stays |
| M3F-N-03 | P3 | After a failed sign-out the security token is dropped, so a second attempt would be refused |
| M3F-N-04 | P3 | An accepted payment test asks only that one of two equal requests succeeds. The registry asks that both get the same receipt. The source looks right; the test is weak |
| M3F-N-05 | P3 | Seven colour names are used without a value, not two |
| M3F-N-06 | P4 | The date in a receipt number is UTC. Between midnight and 5:30 in India it shows the day before |

N-01 to N-03 come from reading; they were not reproduced.

## Size

40 checks proposed, no migration, no contract or dependency change. Risk R1 for A, B and C; R3 for D. Seven decisions are waiting for you: `OWNER_DECISION_HANDOFF.md`.
