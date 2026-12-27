# Findings and decisions

| Id | Finding | State |
|---|---|---|
| CP14-F-01 | **The server tells no screen about a changed price.** Only availability sends a live event. Staff see the new price with the next change of the order, or when the server refuses the old one. Nothing is ever charged at a price that was not shown. | Open. A server change, not allowed here. Proposed for M3F or M3G |
| CP14-F-02 | My first version would have sent an order without its note if the note was refused in the same moment. | Corrected before any run, with a test and a deliberate break |
| CP14-F-03 | Three browser expectations were wrong at first: the live price event above, a request counted before the test had received it, and the kitchen page opened at another station. | Corrected; the failed runs are in the run list |

## Changed accepted tests

`draftVisit` and `lostAnswer`: the + button is found by its new name, and the made-up price answer now has the two fields the real one has. No expectation was changed.

## Decisions taken

- The note field stays open after typing, so that Confirm does not move under the finger.
- Notes are not part of the price question and leave the browser only with Confirm.
- Joining two lines above 20 is refused aloud instead of cutting the quantity.
