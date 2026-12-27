# Owner Decision Review (`OD-M3G-01`–`OD-M3G-14`)

| ID | Judgement | Independent Assessment |
|---|---|---|
| `OD-M3G-01` | **APPROVE** | 3 registered requirements + `M3-T12` + widths + load as measurement + `D-C02`/`C06-F-03` decisions |
| `OD-M3G-02` | **APPROVE** | `CP19 → CP20 → CP21 → Combined`. Strongly endorse **evidence-only freeze (no commit)** if zero code changes |
| `OD-M3G-03` | **APPROVE** | External fail-closed isolation adapter preserving repo gates unmodified; `MG-41` must pass before any gate |
| `OD-M3G-04` | **APPROVE** | `verify-m2.mjs:391` genuinely runs full `pnpm verify:m1` inside `m1_foundation_complete` |
| `OD-M3G-05` | **DISCUSS (owner-only)** | Recommend hard correctness mandatory; `N02`/`N03` speed targets as `W1` `CONDITIONAL` gate (not silent waiver) |
| `OD-M3G-06` | **APPROVE** | `W0–W9` (~100 min) with 32 extra disposable tables allowed under `AGENTS.md` Rule 16 |
| `OD-M3G-07` | **APPROVE w/ note** | `1.5 GiB` start floor / `0.7 GiB` abort floor, one heavy lane at a time; recommend owner close desktop apps before `W1–W6` |
| `OD-M3G-08` | **APPROVE** | `20` registered T3 runs + `10` diagnostic runs on old 5s gateway (causal test, never claim "resolved" without proof) |
| `OD-M3G-09` | **DISCUSS (owner-only)** | 2 real phones, owned HTTPS gateway w/ `/socket.io/`, private Wi-Fi/hotspot, Android cert A / iPhone cert B |
| `OD-M3G-10` | **APPROVE** | `D-C02`: retain restricted reconciliation now; retire first release >= 24h after zero-open-visit cutover |
| `OD-M3G-11` | **APPROVE** | `C06-F-03`: retain now (included in `orders.service.ts:698` idempotency hash); retire with `D-C02` post-cutover |
| `OD-M3G-12` | **APPROVE** | Zero product changes now for `M3G-N-02` (inbox 4s poll) and `M3G-N-04` (error log); decide after CP20 measurements |
| `OD-M3G-13` | **APPROVE** | Independent reviewer runs own M2/M3 gates, finance, 1 round each `W1–W3`, 5 T3 runs, isolation (`MG-41`) |
| `OD-M3G-14` | **APPROVE** | Docker is already up on host; M1 stage 2 & M2G may hit npm registry as designed |

## Five Owner-Only Choices Still Required
1. Available phones/tablets (OS, browser, count)
2. Whether an iPhone (Safari) is available
3. Approved private Wi-Fi/hotspot and permission to open one private-network port (removed afterwards)
4. Window when owner has 60–90 minutes for hands-on checks
5. Whether `N02`/`N03` speed targets (`500 ms` / `2 s`) are freeze limits (`CONDITIONAL` on miss) or measurement-only
