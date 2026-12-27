# Findings and decisions

| ID | Level | Finding | Disposition |
|---|---|---|---|
| C11-F-01 | P3 | Open menus did not learn that a dish had sold out, also when the owner changed it | Fixed (M3-I-GST-06) |
| C11-F-02 | P4 | A fast double press sent two requests; the server refused the second | Fixed before completion; test kept |
| C11-D-01 | - | A list for cooks was needed: every existing menu route needs another right or a table code | One read-only route, limited to the cook's stations |
| C11-D-02 | - | Guests are told in the rooms of their visits, not in a new shared room | The approved private routing stays as it is |
| C11-D-03 | - | Two changes at once: the first counts, the later one gets STALE_VERSION | Existing rule, kept |
| C11-D-04 | - | A waiting order with a sold-out dish cannot be accepted; an accepted one goes on | Existing rule, kept |
