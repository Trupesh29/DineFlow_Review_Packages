# M3E CP14: notes for the kitchen, changed prices, faster entry

**Author gate: PASS.** Uncommitted, not deployable, not independently reviewed.

- **Notes.** Each dish can carry one. Same cleaning and same 240 limit as for guests. Different notes are different lines and tickets. The approved notice stands under the field and is read out with it. A note typed right before Confirm is sent with the order, or the order is held.
- **Without a note the request is unchanged**, byte for byte, so older orders can still be repeated.
- **Privacy.** The note reaches floor staff and the assigned station. Guest pages, guest messages, bills, events and audit entries do not contain it.
- **Changed prices (PF-01).** Old and new price and total are shown. Nothing is sent until staff accept, and accepting sends nothing by itself. Quantity and note stay.
- **The reason why Confirm is off** stands directly above it, at 320 to 1440 pixels, and is read out with the button.
- **Without a mouse (PF-04, PF-06)** an order can be entered from search to Confirm.

Results: operations units 135, guest 100, API units 78, harness 134; server file 21 checks, three runs; new browser tests 4, three runs; the 22 earlier POS browser tests repeated on this panel. Eight deliberate breaks, all caught. 20 of 21 new screen checks failed on the CP13 code first; the other one guards the unchanged request.
