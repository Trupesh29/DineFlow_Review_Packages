# R04-H Implementation Report

**Verdict: `R04-H CONDITIONAL — SPECIFIC BLOCKERS REMAIN`**

No R04 freeze. No M3 authorization. Targeted results are not presented as full M2 acceptance.

| Item | Value |
|---|---|
| Run ID | `20261222T142458Z-r04h` |
| Correction candidate | `4aba0bea00b9cffb08670365a6abebf7e5e4f831` on local branch `fix/r04-h-correction` (parent `9ce0f7c`) |
| Pushed / tagged / remote change | **No / No / No** |
| Original branch | `feat/m2f-exceptions-closure` unchanged at `9ce0f7c` |
| Files in commit | 16 (11 modified, 5 new), +1014/−86; no evidence, dist, env or secrets |

## 1. What was corrected

The full root cause and evidence per finding are in FINDINGS_DISPOSITION.md.

- **L01 (P1):** finalize is now blocked by an active guest BILL request
  (`BILL_REQUEST_REQUIRES_CHECKOUT`). The check runs inside the locked finalize transaction.
  `OPEN_OPERATIONS_REMAIN` carries exact `details.blockers` and a Begin checkout hint.
- **W01 (P1):** every interactive nav item is rendered, with `aria-current`, at every width.
- **G01 (P2):** responsive auto-fill dish grid.
- **G03 (P2):** shared `useModalDialog` (focus trap, inert background, scroll lock, focus return).
- **K01 (P2):** the station probe is gated on a valid station; loading, empty, denied and error states are distinct.
- **M01 (P3):** role-accurate manager copy. Permissions are unchanged.
- **STATUS-01 (P3):** shared table-status tone mapping.
- **G02 (P3):** measured compliant with WCAG 2.2 SC 2.5.8 (AA). No change was needed.

## 2. Verification results

| Gate | Scope | Result |
|---|---|---|
| L01 red proof (corrected test against HEAD code) | DIAGNOSTIC_ONLY | 3 failed / 1 passed, as expected |
| L01 green (r04h.int, 4 tests) | DIAGNOSTIC_ONLY | 4/4 |
| `pnpm typecheck`, `lint`, `test`, `build` (working tree) | targeted | PASS (api 34, guest 5, ops 6) |
| Full API integration (`pnpm --filter @dineflow/api test:int`, with r04h added to `test:int:raw`) | FULL_INTEGRATION | **10 files, 60/60 PASS**, 84 s |
| Owned runtime: L01/FIN-01 API and cashier UI | targeted | PASS |
| Browser: W01, G01, G02, G03, K01, M01, STATUS-01, owner save/reload | targeted | PASS (all sections) |
| Kitchen security, realtime isolation, reconnect | targeted | PASS (cross-station 403, 0 leaked events, converged in 53 ms) |
| Data: roster, 106-item menu parity, no Saffron House, invalid login | targeted | PASS |
| **Official `pnpm verify:m2`** on `4aba0be` (run `20261222T145453Z-32ba8305`, 1169 s) | GATE | **FAIL: INFRASTRUCTURE** (see §3) |

### Official gate stage detail

| Stage | Result |
|---|---|
| preflight (HEAD `4aba0be`, `isDirtyTracked:false`) | PASS |
| m2_unit_and_negative_controls | PASS |
| m1_foundation_complete → M1 run `20261222T145459Z-bb5fa285` | **FAIL** |
| · M1 stage 1 Preflight | PASS |
| · M1 stage 2 Node 24.24.0 Alpine | PASS (341 s) |
| · M1 stage 3 Host Regression | PASS (157 s); unit api 34, guest 5, ops 6 |
| · M1 stage 4 Disposable DB | PASS; integration 10 files / 60 tests |
| · M1 stage 5 HTTP/HTTPS Proxy & Browser | HTTP E2E 3/3 passed, then **FAIL** generating the HTTPS cert: `apk add openssl` inside `nginx:alpine` stalled for 608 s |
| altorder_integration, m2g_concurrent_master, m2g_responsive_and_a11y, m2f_upgrade, m2d/m2e/m2f browser, m2g_isolated_scenarios | **NOT RUN** (fail-closed after the M1 failure) |
| post_run_reconciliation | PASS (protected resources unchanged; owned cleanup OK) |

## 3. Blockers

1. **B1: official M2 gate incomplete (infrastructure, not product).** Inside Docker containers, the
   529 KB Alpine `APKINDEX.tar.gz` download stalls; it timed out at 15 s, 90 s and 200 s on repeated
   probes. From the host the same file downloads in 0.32 s, and small HTTPS requests from containers
   succeed. This points to Docker Desktop's container network path stalling on large transfers. I did
   not change Docker, network or firewall settings, and I did not modify the verification harness to
   avoid the dependency. **Action:** the owner restores container network throughput (for example by
   restarting Docker Desktop or the network adapter), then re-runs
   `pnpm verify:m2` on `fix/r04-h-correction` (`4aba0be`).
   **Update:** the owner approved a controlled Docker Desktop restart (15:46Z). It was clean:
   protected containers kept the same IDs and are healthy, and fingerprints, volumes, ports and
   restart policies are identical. Container networking **still fails**: 1 of 3 APKINDEX downloads
   stalled, and `apk add openssl` did not finish in 120 s. Per instruction, the gate was not rerun.
   See `evidence/restart/RESTART_AND_NETWORK_REPORT.md`.
2. **B2: original R04 audit runtime permanently removed at 14:28:51Z.** The root cause is
   established: an Antigravity agent (conversation `f19ee1d2…`) responded to "stop run" by deleting
   both containers and the data volume. R04-H is excluded (see INCIDENT_R04_RUNTIME_REMOVAL.md). No
   backup exists. **Action:** the owner decides whether a new R04 audit runtime is needed for
   independent acceptance, and adopts the recommended safeguards.
3. **B3: already-stranded original T1.** It cannot be repaired by any supported API. The design is in
   T1_RECOVERY_PROPOSAL.md (not executed). It needs an owner policy decision and a milestone
   authorization, and now also a backup of the removed audit DB if it is to be applied to the
   original T1.

## 4. Disclosed gaps

- No formal screen-reader pass (G03).
- Contrast measured only for status pills (5.62:1 and 6.28:1).
- Physical phone/LAN testing is an owner task.
- K01's original transient symptom could not be reproduced on demand.
- Root cause of the original invalid-login report is unresolved; current behaviour is a clean 401.
- G05-REQ-11 is deferred to M4.
- **OBS-G06 (new, P3, not fixed):** a guest menu load failure shows "No dishes match your filter."
- G02: Edit/Remove are AA-compliant through the spacing exception but below 44px; an owner design choice.

## 5. Package contents

IMPLEMENTATION_REPORT.md · FINDINGS_DISPOSITION.md · REQUIREMENT_RETEST_LEDGER.md ·
FINANCIAL_RECONCILIATION.md · T1_RECOVERY_PROPOSAL.md · RESOURCE_RECONCILIATION.md ·
COMMAND_LEDGER.md · EVIDENCE_INDEX.json · `evidence/` · `tools/` · `dist-backup/`
(the restoration source for the dist trees).

## 6. Update: offline TLS harness and gate run 2 (see GATE2_REPORT.md)

- The owner approved offline TLS (Option A). Harness-only commit `595dec4` on `4aba0be`; the product tree is identical (tree hashes).
- The network blocker is bypassed: M1 passed in full, including HTTPS with offline-generated, cross-checked TLS.
- **New blocker B4: `m2f_browser` FAIL.** Two M2F browser tests hang (they previously took 9.1 s and 6.0 s). This is most likely an R04-H product regression:
  - in the waiter queued-cancel interaction;
  - in cashier Finalize after Begin checkout on a guest BILL request (the L01 path).
- Root cause is not established. Verification stopped per instruction. The verdict stays **R04-H CONDITIONAL — SPECIFIC BLOCKERS REMAIN**.
