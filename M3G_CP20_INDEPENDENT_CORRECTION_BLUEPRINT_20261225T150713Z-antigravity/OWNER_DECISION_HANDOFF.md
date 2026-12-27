# Owner Decision Handoff — CP20-C01 (All 10 Decisions)

| # | Question | Independent Recommendation | Rationale / Risk |
|---|---|---|---|
| **1** | Scope | **A + B + C1 + D** (`16` paths: `9M + 7A`) | Fixes both architecture/contract violations, lock amplification, and blind 5xx logging without schema/dependency changes |
| **2** | `M3G-N-15` severity | **P2** (availability) | Cross-visit staff disruption observed in all 5 `W8` rounds (`8–17` 5xx/round) |
| **3** | Locked-visit response | **`503 VISIT_BUSY` after `2 s` `lock_timeout`** | Phone & POS treat `5xx` as unknown outcome and reconcile before retry; **staged stop gate** if `W8`/60-order probe still starves pool |
| **4** | History UX | **`"Load older bills"`, `50` at a time, newest first** | No search redesign; preserves full accessibility to all historical bills |
| **5** | Legacy `GET /billing/bills` | **Newest `50` settled + `nextCursor`** (additive) | Preserves `m2e.int.test.ts:1270` compatibility while capping payload |
| **6** | Database index | **None now**; measure at `10k`/`50k` bills | Ask owner for migration only if query exceeds `50 ms` |
| **7** | Pass limits | **Approve proposed A/B/C/D limits** (keep W1–W9) | Objective, non-weakening, includes real-browser parity & exact SQL oracle |
| **8** | `W1` short drain / `W9` heap cap | **Accept both for CP20**; full 60s drain & RSS limit next run | Zero financial/correctness impact in CP20 |
| **9** | Detached scratch commit + 4-core M1 stage 2 | **Yes, both (as in CP19)** | No 4-core cap on CP20 load runs |
| **10** | `API_CONTRACTS.md` update | **Same change** | Documents `view=active`/`history` and `503 VISIT_BUSY`/`SERVICE_BUSY` |

## Ready-to-Use Owner Approval Text
> I approve CP20-C01 decisions 1–10 as recommended (`A + B + C1 + D`, `M3G-N-15` P2, `503 VISIT_BUSY` after 2s `lock_timeout` with staged stop gate for C2, `"Load older bills"` 50/page, legacy 50+`nextCursor`, no index now, proposed pass limits, accept W1/W9 CP20 deviations, detached scratch commit + 4-core M1 stage 2 only, `API_CONTRACTS.md` update). Claude may begin CP20-C01 implementation in isolated scratch; no live repo commits, tags, pushes, or CP21 yet.
