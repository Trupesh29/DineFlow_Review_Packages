# C1 Stop Gate Review (R03)

## Recalculated Raw Evidence (`evidence/load/*.log` & `FINANCIAL_ORACLE_LEDGER.csv`)

| Probe | Rounds | Flood Outcome (per round) | Flood Latency Max | Unrelated (`others`, 160/round) | Others Failed (`503 SERVICE_BUSY`) | Others Max Latency | SQL Financial Oracle |
|---|---:|---|---:|---|---:|---:|---|
| `W8-r1..r5` (12 mutations, visit held 5 s) | 5 | All 12 `VISIT_BUSY` (no partial writes) | ~2.28 s | 100% succeeded (0 failures/round; CP20 prior: 8, 17, 11, 14, 14) | **0 / round** | `2.28 s` (reads) | `RIGHT` (5/5: 12 orders, 0 wrong) |
| `FLOOD` (60 orders, 1 phone, **no hold**) | 5 | `5 × 201`, `55 × 429 TOO_MANY_PENDING_REQUESTS` | `0.87 s` | `120 × 200`, `27–30 × 201`, `10–13 × 409 DUPLICATE_REQUEST` | **0 / 800** | `2.40 s` | `RIGHT` (125 orders, 0 wrong) |
| `FLOODHELD` (60 orders, 1 phone, **held 5 s**) | 5 | `1 × 201`, `18 × 503 VISIT_BUSY`, `41 × 503 SERVICE_BUSY` | `5.09 s` | `92–97 × 200`, `21–23 × 201`, `9 × 409`, **`31–36 × 503 SERVICE_BUSY`** | **169 / 800** (`31, 34, 36, 34, 34`) | **`4.83 s`** | `RIGHT` (87 orders, 0 wrong) |

*(Note: `FLOODHELD` `hardFailed` flags were `nothingUnexpected`, `cameToRest`, `everyScreenRight`, `nobodyElseDisturbed`. `cameToRest: false` and `everyScreenRight: false` reflect the load harness not retrying failed cook/waiter/phone requests after `SERVICE_BUSY` — not data corruption. Books were exact across all 7 runs: zero duplicate money, zero partial writes, zero leaks.)*

## Independent Judgment: Was Stopping Correct?
- **YES — Stopping was unambiguously correct.**
  1. The owner's explicit stop gate rule was: if unrelated requests fail during the held-visit or 60-order probe, stop before further work.
  2. In `FLOODHELD`, `31–36` out of `160` unrelated requests failed per round across floor, inbox, bills, kitchen, phone reads, phone menu, service requests, and POS orders (`169/800 = 21.1%` failure rate).
  3. The contrast between `FLOOD` and `FLOODHELD` is diagnostically decisive:
     - Without a row lock, the existing pending-order limit (`TOO_MANY_PENDING_REQUESTS`) fires in <0.9 s and keeps the pool healthy.
     - With a 5 s row lock, the pending-order limit **cannot be evaluated** until the row lock is acquired, so all 60 requests queue for DB connections (10-connection pool). C1's `2 s` `lock_timeout` frees one slot only for the next queued flood request to consume it and wait another `2 s`.
  4. **Fairness & Plausibility:** Normal guest UI cannot send 60 simultaneous orders, so this is an adversarial/fault-amplification scenario (not normal daily service where CP20 pool wait max was `58 ms`). However, a single authenticated phone credential in a browser DevTools loop (or retry storm during a slow checkout lock) **can** trigger it.
  5. **Severity:** **`M3G-N-15` remains P2 (availability)** — improved over CP20 (standard `W8` is now clean), **not closed**.
  6. **Recommendation:** Do **not** accept C1 as-is (`C2-d`) while the stop rule stands. Proceed with bounded C2 admission control (see `C2_ADMISSION_ARCHITECTURE_OPTIONS.md`).
