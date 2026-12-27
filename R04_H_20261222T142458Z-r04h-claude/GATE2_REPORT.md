# Official M2 gate, run 2: offline TLS harness commit `595dec4` (product tree = `4aba0be`)

**Result: FAIL at stage `m2f_browser`.** This is a mandatory verification failure, so I stopped per
the owner's instruction. Nothing was changed after the failure.

## Commits

| Commit | Content |
|---|---|
| `4aba0be` | R04-H product correction candidate (unchanged) |
| `595dec4` (parent `4aba0be`) | Harness only: `scripts/verification/m1-tls.mjs` (new), `m1-tls.test.mjs` (new, 18 negative controls), `verify-m1.mjs` (host OpenSSL plus independent Node validation; tests in host regression), `verify-m2.mjs` (TLS tests added to the negative-control stage), `README.md` (OpenSSL ≥ 3 prerequisite) |

**Product identity proof** (`evidence/gate2/product-identity.txt`): the tree hashes of `apps`,
`packages`, `tests` and `infrastructure` are **identical** in `4aba0be` and `595dec4`.

## Offline TLS: verified working

- **Preflight:** resolved `C:\Program Files\Git\mingw64\bin\openssl.exe`, OpenSSL 3.5.5,
  sha256 `3fbfe9fa…b538a6`.
- **Host regression:** harness-safety + TLS tests, 31/31 pass.
- **Negative-control stage:** pass. Locally, the full set is 102/102, including 18/18 TLS tests.
- **M1 stage 5:** the certificate was generated offline. RSA 2048, valid 24 h, SPKI pin
  `Gkzc6c8U…ABOhU=` cross-checked between OpenSSL and Node. HTTP E2E 3/3 and the HTTPS E2E
  (`https-m1fc.spec.ts`, Secure/HttpOnly cookies, CSRF logout and so on) passed.
- **M1 overall:** PASS, all 6 stages (run `20261222T160617Z-86b609df`).

## Gate stages (run `20261222T160610Z-445eb48a`, 1804 s, exit 1)

| Stage | Result |
|---|---|
| preflight | PASS |
| m2_unit_and_negative_controls | PASS |
| m1_foundation_complete | **PASS** (626 s) |
| altorder_integration | PASS |
| m2g_concurrent_master | PASS |
| m2g_responsive_and_a11y | PASS |
| m2f_upgrade | REUSED_VALID |
| m2d_browser | PASS |
| m2e_browser | PASS |
| **m2f_browser** | **FAIL** (run `M2F_RAMANAM/20261222T162733Z-b4ef1bab`) |
| m2g_isolated_scenarios | not run (fail-closed) |
| post_run_reconciliation | PASS |

## m2f_browser failure analysis (read-only; no fix attempted)

Spec `tests/e2e/m2f-exceptions-recovery-closure.spec.ts`: 2 of 4 tests passed (F04 and A10).

| Test | Last passing run (08:23Z today, baseline code) | This run |
|---|---|---|
| `:118` Waiter queued cancel → kitchen block → manager cancel → reversal → closure | **9.1 s** | **timeout at 240 s** |
| `:568` A10 Extended: settled receipt, clearing, stale GET guard, WS reconnect | **6.0 s** | **timeout at 240 s** (teardown `context.close` error is a consequence) |

All 5 previous runs of this stage passed on baseline code. A jump from 6–9 s to a 240 s timeout is
a deterministic hang, not slowness, so it is **most likely a regression from the R04-H product
changes** in `4aba0be`. The offline TLS change only affects M1, which passed.

Stall points, reconstructed from the request order in the run's API log (there are no 409s; the
API rejected nothing):
- **Test `:118`:** the waiter POS order succeeded (#35). The spec then holds an in-flight
  `GET /staff/orders` and cancels a queued line. The held GET was issued (#43), but
  `POST /staff/order-items/:id/cancel` was never sent. The hang is in the waiter **Cancel item →
  reason → Confirm cancel line** interaction (spec lines 189–192), before any kitchen step.
- **Test `:568`:** guest WATER request → waiter Complete; guest **Request bill**; manager **Begin
  checkout** (#330, 201). The bill was then re-fetched, but **`Finalize bill` was never clicked**.
  In the cashier UI the button renders only when `canSettle && detail.canFinalize`. This is the
  L01 path: begin-checkout should complete the BILL request and clear the new
  `BILL_REQUEST_REQUIRES_CHECKOUT` blocker.

**Root cause is not yet established.** Static reading did not settle it. The next diagnostic step
needs approval: rerun only this spec with a Playwright trace against an owned disposable runtime.

## Post-run state

- Dist restored from `dist-backup/`: 176/176 sha256 OK.
- Protected fingerprints (`after-gate2.json`) match both run start and post-restart: 4 protected
  DBs, catalogs, 10 verify DBs, cluster DB lists, 120 historical files.
- 10 tags identical. `feat/m2f-exceptions-closure` still at `9ce0f7c`; `main` and `origin/main`
  unchanged; no push.
- Tracked tree clean on `fix/r04-h-correction` (`595dec4`). 1118 untracked files intact with
  matching hashes.
- No residual gate containers, volumes or networks.
