# M2H controlled-risk acceptance: final execution report

**Verdict: M2 ACCEPTANCE FAIL/INCOMPLETE — M1 foundation browser timeout.** The owner's narrow F-H01 policy exception allowed one full acceptance attempt; it did not waive the failed M1 test. M2 is not technically accepted or frozen. F-H01 remains **P1 OPEN — RESIDUAL RISK, OWNER POLICY EXCEPTION APPROVED**. No source change or test retry followed the failed invocation.

## Exact candidate and execution

- Branch: `feat/m2f-exceptions-closure`; candidate commit: `73fb5ae4eab298fcf8003907d5d6981824b76068`; parent: `f20c5e96543d15d16e1b1f528cff6925ef415b45`; tree: `c6381baafd99e0b6d7fa6a1fb8804ae37ee4470b`.
- The only default acceptance invocation was `pnpm verify:m2`, parent run `20261221T075432Z-d3872867`, 2026-12-21 07:54:29–08:43:03 UTC, 2,913,161 ms, shell exit **1**. Parent manifest status **FAIL**, `acceptanceEligible=false`, `freezeEligibleByPolicy=false`, `cleanupError=null`, resource reconciliation **PASS**.
- Parent stages: preflight PASS; M2 unit/negative controls PASS; `m1_foundation_complete` FAIL, exit 1; post-run reconciliation PASS. Alternate integration, master financial workflow, responsive matrix, upgrade/browser regressions, and isolated T1–T8 were **not executed** by this stopped run.
- M1 child `20261221T075517Z-5f739dd7` used the exact candidate SHA. Node 24.24.0 Alpine clean frozen install/build/test, host regression, and disposable database stages PASS. Host standard integration passed 56/56. Genuine two-client proxied rate isolation PASS. HTTP/HTTPS browser stage FAIL: `tests/e2e/foundation.spec.ts:3` exceeded its 60,000 ms test timeout. Auth and responsive Playwright cases passed (2/3). M1 child final status FAIL; owned cleanup reported `ok=true`, no errors, three run-owned databases and its network removed.

The foundation failure context shows the operations login page rendered. It does not identify which awaited navigation or assertion consumed the timeout; no trace was retained for that case. No HTTP 504 or other unexpected browser-path 5xx appears in the executed log. The controlled 503 `DATABASE_UNAVAILABLE` readiness check is expected and separate. The evidence therefore supports a **test timeout with undetermined cause**, not a demonstrated F-H01 recurrence or a 504 fix. Later browser stages did not execute, so their 5xx count cannot be asserted for this candidate.

## Reconciliation and limits

The parent resource report and our separate before/after comparison both passed. The latter found zero differences across 89 protected table fingerprints, four schema catalogs, 120 historical files, eight verified tags, listening ports, Docker images, and the Ramanam PDF. Source hashes for all 17 committed files and HEAD are unchanged after execution; tracked worktree is clean. Prior evidence indexes validate 111/111, 80/84 plus four explicitly classified authorized live-source deltas, and 163/163. These integrity results do not convert the failed acceptance into PASS.

The final 52-row coverage matrix reports 49 `FAILED`, one `PARTIAL`, one `DEFERRED_APPROVED`, one `MANUAL_PENDING`, zero verified, and 59 mandatory blocking gaps. These dispositions follow the failed global gate and unexecuted stages; they are not 49 distinct demonstrated product defects. `G05-REQ-11` remains the M4 deferral. `M2-UX-02` remains the physical phone/LAN pre-presentation gate. No fresh master ledger was created, so independent finance for this candidate is **NOT RUN**; historical totals are not reused as fresh proof.

The next authorized decision is a separately scoped diagnosis of the M1 foundation timeout with failure trace and timing evidence, followed by a new committed candidate and a newly authorized complete acceptance attempt. The second Codex account should independently inspect this commit and evidence. No `m2-verified` or `m2h-verified` tag was created, no push/deploy occurred, and no M3 work began.
