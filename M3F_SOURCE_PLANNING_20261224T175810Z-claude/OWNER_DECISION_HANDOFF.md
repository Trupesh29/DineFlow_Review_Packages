# Decisions for you

| Id | Question | Options | Recommendation | If not |
|---|---|---|---|---|
| **OD-M3F-01** | Scope and numbering | (a) All nine registry requirements in groups A to D, one session. (b) Only the four topics of the order | **(a)**, with checkpoint numbers from you | (b) leaves five mandatory requirements open; the M3 freeze would need your amendment |
| **OD-M3F-02** | Live prices | A defer, B events, C data in events | **B** in M3F | A needs a changed registry, since M3G only verifies |
| **OD-M3F-03** | Sign-out that is not confirmed | (a) Hide the work, say so, try again. (b) As today: login page. (c) Stay in the workspace with a message | **(a)** | (b) looks signed out but is not |
| **OD-M3F-04** | Sign-out while an order or payment is on its way | (a) At once; unanswered orders stay on record. (b) Wait. (c) Ask first | **(a)** | (b) can hang without a network |
| **OD-M3F-05** | Receipt number | (1) Try again. (2) More characters. (3) Sequence. (4) Counter | **(1)**: same format, unique for each restaurant, gaps and order without meaning, no migration; UTC date stays | (3) adds a migration and a second Q01 duty |
| **OD-M3F-06** | Role colours (Q-01) | (a) In M3F, colour only, with separate text colour. (b) Move to a later milestone | **(a)**: approved and mandatory. Your order says "no redesign"; this is colour only | (b) needs a changed registry |
| **OD-M3F-07** | Floor words | "No phone yet" or "No phone" | **"No phone yet"**, as approved | |

Also to confirm: the M3A plan put the full M1 and M2 gates into M3F as well. All later freezes and your order put them in **M3G**. This blueprint follows the later decision.

## Text for approval

> I approve OD-M3F-01 (a), 02 B, 03 (a), 04 (a), 05 (1), 06 (a), 07 "No phone yet". The full M1 and M2 gates stay in M3G. Checkpoint numbers for A, B, C and D are: ____.

**No unresolved technical blocker.** Implementation must not start without OD-M3F-01 to 06.
