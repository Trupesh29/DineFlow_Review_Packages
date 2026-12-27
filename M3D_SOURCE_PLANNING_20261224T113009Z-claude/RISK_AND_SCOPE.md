# Risk and scope

| ID | Risk | Level | Control |
|---|---|---|---|
| R1 | D-08 was never formally approved, and provisional D-D01/D-D02 differ from it | **High until OD-1** | Owner decision before CP08 |
| R2 | Numbering is mistaken for the whole of M3D | **High until OD-2** | Twelve requirements listed for placement |
| R3 | Prisma reports the sequence as drift and a later developer drops it | Medium | First CP08 test; stop on failure |
| R4 | The switch affects every order | High impact, low likelihood | Same position, same callers, full regression and T1 to T8 |
| R5 | A counter row would deadlock with today's lock order | High if C is chosen | M3-SYNC-06 first |
| R6 | Contention tests meet the existing M3-SYNC-06 deadlock | Medium | Report under its own ID; no retry |
| R7 | Transition preflight at version 11 refuses a database at 10 | Medium | Migrate first; runbook text |
| R8 | New suite silently not run | Medium | Two registrations, count check |
| R9 | Hosted role lacks rights on the sequence | Medium | Hosting item, G06 |
| R10 | Data restored without the sequence position | Low | Unique index refuses; operator procedure |

## In scope when authorized
Sequence, allocator, two callers, tests, harness, registry.

## Not in scope
Fiscal receipt numbers (M3F), historical renumbering, screens, contracts, deployment, the real cutover.

## Inherited obligations, unchanged

| Milestone | Items |
|---|---|
| M3E | R04I-C-04 |
| M3F | R04F-A13; F-NEW-08; C06-F-06 ("Not yet verified" to "No phone yet") |
| M3G | RAM-UPG-F01 / M3-G-REG-04; load, response and low-memory tests; M3-PH12; D-C02 reassessment; C06-F-03 ignored accept fields |
| M4 | G05-REQ-11 |
| Owner / hosting | CP03-F-03 real cutover; G06 and G03 open |
| All | M3C behaviour preserved |
