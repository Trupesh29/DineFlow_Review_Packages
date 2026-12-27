# M3E CP12: every table visit has its own staff order

**Author gate: PASS.** Uncommitted, not deployable, not independently reviewed.

- **G0: PASS.** Two tabs of one browser place one order, on plain HTTP over the network as well as on HTTPS. 26 of 26 checks on each of: HTTP LAN, localhost, HTTPS LAN, and HTTP LAN in Edge. No flag was used to make the plain address look secure.
- **The A, B, A loss is gone.** It fails on frozen M3D and passes here, ten times in a real browser.
- Orders are kept by restaurant, staff member and visit. Reload, another tab and an expired sign-in keep them. Signing out removes them in every tab. Another person never sees them. A sent order without an answer always stays on record.
- With several open tables nothing is chosen for staff. A closed visit's dishes stay readable until discarded and never move.
- PF-02, PF-03 and PF-05 are corrected.

Results: operations units 114, guest 100, API units 78, harness 134. New browser tests 6, each at least three times. Accepted POS browser tests 9 of 9, unchanged. Ten deliberate breaks, all caught.

Not run here: two-tab tests in the real application (CP13), notes and price recovery (CP14), full suites and money (final run).
