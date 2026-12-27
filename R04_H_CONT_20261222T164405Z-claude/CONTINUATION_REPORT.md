# R04-H continuation report

**Verdict: `R04-H CORRECTED AND REGRESSION VERIFIED — READY FOR CODEX INDEPENDENT ACCEPTANCE`**

This is not an independent acceptance, not an R04 freeze and not M3 authorization.
Two pre-existing product bugs found during diagnosis (F-CART, F-REQ) are **not fixed** and need an
owner decision.

## Commits (local branch `fix/r04-h-correction`; nothing pushed, merged or tagged)

| SHA | Parent | Tree | Content |
|---|---|---|---|
| `4aba0bea00b9cffb08670365a6abebf7e5e4f831` | `9ce0f7c` | `1154c4e1` | R04-H product correction (16 files), previous run |
| `595dec4470b12cc131804ade21d8707aa1e50f7c` | `4aba0be` | `abcd6aab` | offline TLS harness (README + 4 verification files), previous run |
| `2633bc7cbc9a9ce414ae6b2ef8690d509f821173` | `595dec4` | `c3978451` | `fix(guest)`: menu load error with Retry; `GuestTablePage.tsx` (+7) and new `GuestMenuStates.test.tsx` |
| `72d1af49202b814451f3815f0b3b934964ded3cd` | `2633bc7` | `e7f8d2c0` | `test(e2e)`: M2F step synchronization; `tests/e2e/m2f-exceptions-recovery-closure.spec.ts` (+24/−4) |

Frozen references unchanged: app `a781987`, branch `feat/m2f-exceptions-closure` `9ce0f7c`,
`a781987..9ce0f7c` outside `docs/` is one README line.

## Root cause of the gate failure (details: ROOT_CAUSE_REPORT.md)

- `:118`: a test race (a held request that is never sent while a refetch is in flight). `:568`:
  cascade from it through shared kitchen tickets. Both reproduce on `9ce0f7c`. **Neither was an R04-H
  product regression**; my earlier "likely regression" reading in GATE2_REPORT.md was wrong.
- Two more same-stage races (`:342`, `:717`) were fixed the same way. No assertion was removed, no
  step replaced by an API call, no timeout raised, no sleep or retry added.

## Test matrix (all FRESH this run unless marked)

| Check | Result |
|---|---|
| RC1 red/green on the real test, forced race | original: test timeout; fixed: pass |
| RC2 cascade reproduction | `:568` stalls at Finalize, as in the gate |
| Focused `:118`, focused `:586` (settled receipt) | pass, pass |
| Official `verify:m2f:ramanam`, two fresh runs | 4/4 and 4/4, DB proof PASS |
| Fixed spec under 100–400 ms injected latency, 5 runs | 19/20; the failure is F-REQ |
| Guest menu states (loading, error, retry, empty filter) | red 2/4 → green 4/4 |
| `typecheck`, `lint`, `build` | pass |
| Unit: API 34, guest 9, operations 6 | pass |
| API integration (includes L01 negative, positive, race, rollback, FIN-01) | 60/60 |
| Harness tests (includes 18 TLS negative controls) | 103/103 |
| Runtime L01 + FIN-01 (NO_CHARGE) with cashier UI | pass |
| W01 at 320/390/767/768/769/1023/1024/1440 | pass |
| G01 at 320/390/767/768/769/1024/1440 | pass, no overlap or mid-word break |
| G03 at 390/768/1440 (containment, Edit transition, return focus, error, submit) | pass |
| G02 target geometry | pass (WCAG 2.2 SC 2.5.8, spacing exception for Edit/Remove) |
| K01 first login, slow, empty, denied, error, role switch | pass |
| M01 manager copy; `/admin/config` 403 | pass |
| STATUS-01 owner = waiter tone | pass |
| Station read/write/subscription isolation; reconnect | 403s, 0 leaked events, converged in 47 ms |
| Roster, 106-item menu parity, invalid login 401 | pass |
| Real-browser guest menu failure | error + Retry shown (`evidence/browser/guest-menu-error-390.png`) |

During the browser checks, three scripts first failed with `429 RATE_LIMITED` after many quick
sign-ins (the limiter working as designed) and passed after a pause.

## Official gate (attempt 1 of 2 allowed): **PASS**

Run `20261222T173742Z-a11cdca9`, commit `72d1af4`, clean tracked tree, profile `acceptance`,
exit 0, 1375 s. `status PASS`, `acceptanceEligible true`, `freezeEligibleByPolicy true` (a harness
flag, not a freeze), `mandatoryBlockingGapsCount 0`, no primary or cleanup error.

| Stage | Result |
|---|---|
| preflight, m2_unit_and_negative_controls | PASS |
| m1_foundation_complete (`…173748Z-9d3c3b21`, 6/6 stages, HTTP + HTTPS) | PASS |
| altorder_integration, m2g_concurrent_master, m2g_responsive_and_a11y | PASS |
| m2f_upgrade | REUSED_VALID (`20261217T153140Z-fe12082c`) |
| m2d_browser, m2e_browser, **m2f_browser** | PASS |
| m2g_isolated_scenarios (T1–T8) | PASS |
| post_run_reconciliation | PASS |

Requirements: 49 VERIFIED_FRESH, 1 VERIFIED_MIXED (M1-INF-01), 0 failed, 1 DEFERRED_APPROVED
(G05-REQ-11, M4), 1 MANUAL_PENDING (M2-UX-02, physical phone).

**Financial reconciliation (gate):** gross 301500, adjustments 57000, taxable 244500, CGST 6113,
SGST 6113, payable 256726 = effective paid 256726; 9 payments, 9 receipts, discrepancy 0.

## Disposition of the eight corrections

L01, W01, G01, G03, K01, M01, STATUS-01: **corrected, re-verified** on the final code.
G02: **no change needed**, re-measured. Guest menu error (OBS-G06): **fixed**.

## Open items

| ID | Item | Needs |
|---|---|---|
| F-CART (P2) | first-time guest's cart can be emptied by the expected session 401 on a slow network | owner approval to change privacy-clear behaviour |
| F-REQ (P3) | a new service request can stay invisible until the next live update | owner approval; small fix |
| Gap | formal screen reader pass; contrast beyond status pills | manual |
| Gap | M2-UX-02 physical phone/LAN | owner |
| Gap | original K01 transient and invalid-login cause not reproduced | — |
| Deferred | G05-REQ-11 (M4); T1 recovery design (audit DB deleted, see previous package) | — |
| Note | F-CART/F-REQ could still make a browser stage fail on a heavily loaded machine | — |

## Package sensitivity

Owner-only ACL (owner, SYSTEM, Administrators). The Playwright `trace.zip` files contain the public
demo seed sign-in and session cookies for disposable databases that no longer exist. Do not copy
traces into the repository or publish them.
