# Findings and decisions

| Id | Finding | State |
|---|---|---|
| CP12-F-01 | My first protocol left dishes in the cart after a repeated order that had been entered again, or came from before M3E. They could have been sent twice. My first G0 check had even accepted it. | Corrected, G0 repeated, two tests and one deliberate break. First run kept in `evidence/g0/first-run-before-repeat-fix` |
| CP12-F-02 | After a browser crash localStorage can be older than IndexedDB; the first probe stopped there. | Corrected: settled orders are remembered and taken out again |
| CP12-F-03 | Other staff screens (floor, inbox, cashier) and the guest page call `crypto.randomUUID`, which does not exist on plain HTTP. Those actions fail there. Staff order entry does not use it any more. | Open, outside CP12. For the hosting decision (G03, G06) or M3G |
| CP12-F-04 | Production cookies are secure-only, so plain HTTP cannot be used in production mode. | Open, the same decision |

## Changed accepted test

`WaiterPosPanel.draftVisit.test.tsx`, 19 checks, still 19. Two changes: the helper also waits for the browser storage, and one line that expected the table list to be locked now expects the dishes to stay blocked with their table, because OD-E1 and OD-E3 allow changing table. No other expectation was changed.

## Decisions taken

- With one open table, an earlier choice that has closed and an empty order, the screen follows to the remaining table and says so.
- Units that may already be in the kitchen cannot be taken out of the order until the outcome is known.
- One deliberate break (`old-sign-in-may-write`) was badly built and changed nothing; the corrected one is caught.
