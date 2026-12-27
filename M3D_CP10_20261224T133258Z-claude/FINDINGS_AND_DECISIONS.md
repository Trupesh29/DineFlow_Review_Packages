# Findings and decisions

| ID | Level | Finding | Disposition |
|---|---|---|---|
| C10-F-01 | P2 | A note with a NUL character ended in HTTP 500 | Fixed by the rule; seen failing first |
| C10-F-02 | P3 | A double tap on a service request showed an error, although only one request was made | Fixed; seen failing first in a real browser |
| C10-F-03 | P3 | The guest's order list would have carried notes that staff wrote through the POS API | Withheld on the server; seen failing first |
| C10-D-01 | - | Guests see the notes of all orders sent from the table's phones, not only of their current sign-in | A phone that was released and claimed again would otherwise lose its own notes; the orders themselves are visible in the same way |
| C10-D-02 | - | Direction marks (LRM, RLM) stay | The rule names overrides; Arabic and Hebrew need the marks |
