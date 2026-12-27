# R04-I-01 material order-integrity correction: consolidated report

**Verdict: corrected and regression verified. Ready for Codex targeted reacceptance.** This is the
implementer's verification, not independent acceptance. Nothing pushed or deployed; no M3 work.

## Candidate
`fix/r04-h-correction` @ `469ebadd5271a622ea0c83f8c7517f015b1380f7` (tracked tree clean).

| Commit | Change |
|---|---|
| `e2ba4d6` | api: settle an unanswered submission (report it, or void its key) |
| `7a17920` | guest: submission-state model; a changed cart waits until the earlier order is settled |
| `e7876af` | operations: the same protection for Staff POS |
| `41c4eb1` | guest: record a first order before setting up its browser session (from my review) |
| `469ebad` | test lint |

19 files since `08d8c29`. No schema, migration, dependency or `tests/e2e` change. One integration test file
added to `apps/api` `test:int:raw`. State model, server operations and limits: `ROOT_CAUSE_REPORT.md`.

I had listed this exact behaviour as a "limit" in the previous cycle's report. Codex was right that it was a
material defect.

## Reproduction, then correction
| | Orders | Dosas billed | Subtotal |
|---|---|---|---|
| `08d8c29`, Codex's sequence | 3 | 4 | 52000 |
| `469ebad`, before the guest decides | 2 | 2 | 26000 |
| `469ebad`, after "Yes, order these too" and submit | 3 | 3 | **39000** |

## Official M2 gate
`pnpm verify:m2`, run `20261223T050937Z-52dc92d1`, **exit 0, PASS**, 05:09:37Z-05:32:49Z on `469ebad`,
acceptance profile, `isDirtyTracked: false`. One launch, no rerun.
- 49 VERIFIED_FRESH, 1 VERIFIED_MIXED (M1-INF-01), 1 deferred (G05-REQ-11), 1 manual pending (M2-UX-02),
  0 failed, 0 blocking gaps.
- `m2f_upgrade` not re-executed: `REUSED_VALID` from `20261217T153140Z-fe12082c` (source `3a434b0`).
- Tests: guest 69, operations 13, API unit 34, integration 69.
- Financial reconciliation: payable 256726 = paid 256726, discrepancy 0.

## Focused regression (before the gate)
- Failing first: 6 server, 16 guest, 6 staff tests, then 1 and 4 for the two review findings. Each new set
  also had at most one guard for behaviour that already held.
- `pnpm typecheck`, `lint`, `build`, `test`, `test:int` clean.
- Real browser and API on the committed build: 30/30 new checks (`evidence/browser/guest-green-469ebad-order`
  and `-staff`), 21/21 earlier privacy, realtime and concurrency checks (`-all`).
- M2F spec with 100-400 ms injected latency: 2 of 2 runs, 4/4 each.

## Required coverage
| Case | Where (browser section / test) |
|---|---|
| Quantity increase / decrease | `edited`; jsdom "quantity was reduced" |
| Item additions / removals, empty cart | jsdom settlement tests; `closure` removes the extra |
| Reload | `initialEdited`, jsdom |
| Browser closure | `closure` (new context from saved storage) |
| Repeated retry | `never`: three failures, one key, nothing created |
| Two tabs, concurrent submissions | `tabs`, `duplicates` |
| Network loss: after commit / before arrival | `edited` / `never` |
| Initial / approved guest | `initialEdited` / `edited` |
| Credential expiry, table turnover | `lostExpiry`, `lostTurnover`, `expiry`, `turnover` |
| Exact order, line, task, bill, audit, outbox deltas | `reconciliation.int.test.ts`, `idempotency.int.test.ts`, SQL counts in browser sections |
| Intentional additional orders stay possible | `edited` third order; `tabs`; existing e2e ordering flows |
| Staff POS | `pos`; `WaiterPosPanel.lostAnswer.test.tsx` |

## Changed tests
No acceptance assertion changed. I removed four of my own unit tests from the previous cycle in
`GuestOrderRetry.test.tsx`: they asserted starting over with a new key, or keeping a committed cart, which the
approved policy now forbids. `GuestOrderSettlement.test.tsx` asserts the replacement behaviour.

## Decisions for you
- **API contract addition:** three reconcile routes (not in the v0.2 blueprint, which I did not edit).
- **Wording** of the guest and staff notices is new and has had no UX or accessibility review.
- **Unchanged cart:** pressing Submit again still repeats the same request, which places it if it had not
  arrived.

## Review
I reviewed the submission path across cart storage, API transactions, keys, credential recovery, privacy
clearing, realtime-driven reads and both UIs. No independent reviewer was used.

## Sensitive material: keep local
`evidence/diag/**` may hold Playwright traces with credentials and session cookies. Do not publish this package.
