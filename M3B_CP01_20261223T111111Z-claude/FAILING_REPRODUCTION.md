# F-NEW-01: failing reproduction on the original code

**The defect is real.** A filled Staff POS order was written to, and charged to, a visit it was not built for, on every path in the plan.

- Source: commit `6f15076bfbf62ee243dd88793ddfbe07f1de7569`. The application diff was empty when this was recorded (`evidence/reproduction-inputs.json`).
- Environment: real Chromium, the real API and an isolated, disposable PostgreSQL server with the Ramanam seed. No protected database was used.
- Order: 2 × Rasam at 16000 paise. With 2.5% + 2.5% tax the bill is 33600 paise (₹336).

## Database effect of one press of Confirm

| Path | Order built for | Written to | Orders | Tasks | Bill lines | Bill |
|---|---|---|---|---|---|---|
| 1. Checkout starts on the chosen table | T5 | **T2** | 0 → 1 | 0 → 1 | 0 → 1 | 0 → 33600 |
| 2. No table chosen, an earlier one opens | T5 | **T2** | 0 → 1 | 0 → 1 | 0 → 1 | 0 → 33600 |
| 3. Last visit closes, another table opens | T5 | **T2** | 0 → 1 | 0 → 1 | 0 → 1 | 0 → 33600 |
| 3b. Same table, next party | T5, first party | **T5, next party** | 0 → 1 | 0 → 1 | 0 → 1 | 0 → 33600 |

Each also added one audit row, one outbox event and one idempotency record. Payments and receipts stayed at 0. Visit ids and full before/after values: `evidence/e2e-original-first/<path>/<path>.json`.

**Path 3b is the most dangerous.** The screen says "Table T5" throughout and reports success. Nothing tells staff that a new party is being charged.

## Component tests

At reproduction, 16 of 18 failed. In the final file, 17 of 19 fail on the original source; the other two describe behaviour that was already correct.

Two further ways to reach the wrong visit were found and reproduced at component level:
- The visit changes **after Confirm is pressed**, while the request waits for the network. React Query looks up the send function when it runs, so it used the new table.
- The visit changes **while dish options are being chosen**, before the first dish is added.

## Harness corrections, none to an assertion

| Change | Reason |
|---|---|
| The component test waits until the screen shows the new floor | It first went on too early and showed a send to the closed visit instead of the wrong one |
| The browser test reads the table line by position, not by the text "Active visit" | The corrected screen truthfully says "No longer open" |
| The test gateway keeps idle connections for 120 s | It closed them after 6 s, which made some requests fail. See the [report](CP01_IMPLEMENTATION_REPORT.md) |

The final browser test file fails on all four paths of the original build and passes on the corrected one.

## Repeat it without changing the working tree

```powershell
cd F:\DineFlow\apps\operations; node node_modules/vitest/vitest.mjs run --cache=false --config F:/DineFlow-Review-Packages/M3B_CP01_20261223T111111Z-claude/tools/original-source.vitest.config.mjs src/features/waiter-pos
```

Expected: 17 failed, 9 passed. The configuration serves the panel from the frozen commit.
