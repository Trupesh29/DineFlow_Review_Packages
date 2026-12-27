# Owner Decision Handoff — Post CP20-C01 / C2 Architecture

No implementation or runtime is authorized until you decide items 1–7 below.

| # | Decision | Independent Recommendation | Key Tradeoff / Detail |
|---|---|---|---|
| **1** | C1 stop gate fairness & `M3G-N-15` severity | **Confirm stop was correct; keep `M3G-N-15` at P2** | `FLOODHELD` failed 31–36/160 unrelated requests in all 5 rounds. Do not waive. |
| **2** | Approved amendments & `billing-live.spec.ts` draft | **Ratify 200-bill legacy cap (`409 PAGE_RELOAD_REQUIRED`) + `apps/api/package.json` 2-line test registration; add old-client 409 + payment-during-burst to `billing-live.spec.ts`** | Zero existing test files modified in patch; no dependency/schema change. |
| **3** | C1 global `lock_timeout: 2000` on `pg.Pool` | **Explicitly ratify pool-level `2000 ms`** | Covers all 56 `FOR UPDATE` sites cleanly without leak risk; CLI migrations use separate connections. |
| **4** | C2 admission architecture & threshold | **Approve `C2-a+S` (guest mutating cap = 3, staff mutating cap = 4, pre-DB `tokenHash` key, `res.once('finish'|'close')` release, `429` + `Retry-After: 1`)** — or `C2-a` (guest-only = 3) if minimal diff preferred | Leaves ≥6/10 (staff loop) or ≥7/10 (guest flood) connections free. Document multi-process (`3N`/`4N`) and invalid-cookie-spray (hosting IP rate-limit) residual limits. |
| **5** | C2 file scope | **Approve 1 small limiter helper + `auth.guards.ts` + 1 unit/int test file + `apps/api/package.json` registration (+ updated `API_CONTRACTS.md` line)** | Zero new dependencies, zero Redis, zero migration, zero pool tuning. |
| **6** | Watchdog validation gap (`18/21` ran; `1800 ms` race) | **Require polling fix in `watchdog-test.mjs` and full `21/21` pass before next runtime** | Keep `0.7 GiB` immediate abort (no grace) and `1.5 GiB` start floor. |
| **7** | Verification sequence & stop rules | **Staged proof first (`C2` tests + `W8`/`FLOOD`/`FLOODHELD` × 5 + `billing-live.spec.ts` + `B-8` 9k/10k/50k), THEN full `W0–W9` + `T1–T8` + full M1/M2/R04/M3 on detached scratch commit** | Stop immediately on any unrelated failure in `FLOODHELD`, financial oracle mismatch, or RAM < `0.7 GiB`. |

## Ready-to-Use Owner Approval Text
> I accept the M3G CP20-C01 conditional review, confirm the C1 stop gate was correct (`M3G-N-15` P2), ratify the legacy 200-bill cap, `apps/api/package.json` test registrations, and pool-level `lock_timeout: 2000`. I authorize Claude to implement **C2-a+S** (guest cap 3, staff cap 4, pre-DB `tokenHash` key, `429` + `Retry-After: 1`, response-lifecycle release) in the isolated scratch workspace, fix the watchdog test startup wait to pass 21/21, finish `billing-live.spec.ts` (including legacy 409 and payment-during-burst), and run the staged proof before any full W0–W9/M1/M2/R04/M3 gates. No live repository commits, tags, pushes, or CP21 work yet.
