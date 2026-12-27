# Findings

| Finding | State |
|---|---|
| M3G-N-13, P2 | Corrected in the copy, proven by tests. **W2 not run** |
| M3G-N-14, P2 | Corrected in the copy, proven by tests. **Large history not measured** |
| M3G-N-15, P2 | **Better, not closed.** W8 is clean; the hardest probe fails |
| M3G-N-04, P3 | Corrected in the copy, proven by tests |
| Event lost during the first load | New, old fault. Corrected with A |

# Decisions during the work

- 2026-12-25T15:38:57Z owner: legacy list above 50 settled bills -> ask to reload (instead of newest 50)
- 2026-12-25T15:38:57Z owner: add three test names to apps/api/package.json (17 paths)
- 2026-12-25T15:53:49Z owner: 'please reload' for the old request from 200 settled bills on (before: 50), so that no existing test changes
