# M3C Final Freeze — Provenance Clarification

This record accounts for every nonzero command observed during the M3C combined independent acceptance session (`M3C_COMBINED_INDEPENDENT_20261224T104325Z-antigravity`).

## 1. Two Failed `m3c/staff-sync` Browser Command Attempts
- **Attempt 1 (`m3b-e2e.mjs ind`, exit `1`):**
  - Command: `SUITE=m3c SPEC=staff-sync M3B_ROOT=F:\DineFlow-m3c-ind-scratch node ...\tools\m3b-e2e.mjs ind ... sync snapshot visits`
  - Error: `ENOENT: no such file or directory, open '...\evidence\private\api-release-ind-sync.log'`
  - Analysis: `startApp()` failed to open its API log file before Playwright launched because `evidence\private\` had not been created yet. **No browser test started; zero assertions ran or failed.** However, `makeClone('li_sync')` had already cloned `dineflow_verify_m3b_e1010d5e_li_sync` right before opening the log file.
- **Attempt 2 (`m3b-e2e.mjs ind`, exit `1`):**
  - Action taken: created `evidence\private\` and re-invoked with the same label `ind` (without bumping `RUN`).
  - Error: `Error: clone li_sync: exit 3 ERROR: database "dineflow_verify_m3b_e1010d5e_li_sync" already exists`
  - Analysis: Failed during DB clone step before app startup or Playwright launch. **No browser test started; zero assertions ran or failed.**
- **Attempt 3 (`m3b-e2e.mjs ind2` with `RUN=2`, exit `0`):**
  - Created fresh disposable clones (`li2_sync`, `li2_snapshot`, `li2_visits`).
  - Result: **`sync PASS`, `snapshot PASS`, `visits PASS` in `26s`, exit `0`**, zero console/page errors, zero HTTP 5xx.
- **Log retention note:** Attempts 1 and 2 failed prior to Playwright launching, so no Playwright reports/traces were produced; their exact stderr outputs are recorded in the session transcript and summarized here. The disposable container holding all clones was cleanly removed by `env-down.mjs`.

## 2. Earlier Nonzero Integration, Candidate, and DB Checks
- **`int-r1` integration run (exit `1`, preserved verbatim in `M3C_COMBINED_INDEPENDENT/evidence/int-r1.json`):**
  - `139` passed, `6` `TestTimeoutError: Test timed out in 5000ms` in `guest-revoked-sync.int.test.ts` (zero assertion failures), `cleanupOk: true`. Free RAM at preflight was `0.96 GiB`.
  - Standalone rerun `int-grs-rerun` at `1.81 GiB` free RAM passed **`16/16` in `23s`** with unchanged 5s timeouts (`cleanupOk: true`). Resource contention is a supported inference (not proven universal root cause); low-RAM/resource budget remains tracked in M3G.
- **Initial candidate manifest script (exit `1`):** Reviewer inline script referenced `SOURCE_CHANGE_MANIFEST.json` (`ENOENT`) instead of `CANDIDATE_MANIFEST.json` and read `sha256`/`status` instead of `sha256Lf`/`change`; zero repo changes.
- **Second candidate fingerprint script (exit `0`, `fpMatches: false`):** Reviewer inline script verified `badLf: 0, badBytes: 0` but sorted by `a.path.localeCompare(b.path)` instead of codepoint-sorting `"sha256Lf  path"` lines as in `candidate.mjs`. Corrected rerun matched `58135f3dbfef3f6053fbab9c4f0dd2fcf1d56c187edb3ae173223046f1f2170c` exactly.
- **Initial protected DB check (exit `1`):** Reviewer inline script passed `-U dineflow_dev` instead of `dineflow` (`FATAL: role "dineflow_dev" does not exist`); zero DB writes. Fixed by reading `POSTGRES_USER` dynamically with `default_transaction_read_only=on`.

## 3. G06 & `tsbuildinfo` Checks
- `docs/decisions/G06_DIRECT_CLAIM.md`: exactly lines `42` and `47` modified per owner approval; all `28` prior CP07 files byte-identical; zero code/test/script/config consumers.
- Two ignored compiler caches (`apps/guest/tsconfig.tsbuildinfo`, `apps/operations/tsconfig.tsbuildinfo`) are excluded from candidate files and do not affect clean builds or test execution.
