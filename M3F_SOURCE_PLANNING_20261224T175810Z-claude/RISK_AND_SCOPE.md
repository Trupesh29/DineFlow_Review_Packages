# Risk and scope

| Risk | Rank | Answer |
|---|---|---|
| A retry inside a failed transaction would lose the payment | R1 | Conflict-free insert, forced collisions, whole-table comparison |
| Sign-out drops or repeats an order | R1 | MF-28, twenty runs at three moments |
| A stopped request is mistaken for an unanswered one, or the reverse | R1 | Two different errors; only a first try may end the record |
| Failed sign-out looks successful | R1 | MF-26, MF-27 |
| Many menu changes flood phones | R2 | One read for each change; load test in M3G |
| Role colours hide a status or the focus | R3 | Computed contrast; status always with words or icon |

**Outside M3F:** migrations, contracts, dependencies, server sign-out, receipt format, hosting, cutover, load, full M1 and M2 gates.

**Limits of this analysis:** everything comes from reading. N-01 to N-03 were not reproduced. No database was opened, so the 95 tables and the sequence count are **NOT_RUN** here; they were last checked in the M3E freeze.

The Software Engineering Intelligence skill is not installed. The protocol of the order was followed directly.
