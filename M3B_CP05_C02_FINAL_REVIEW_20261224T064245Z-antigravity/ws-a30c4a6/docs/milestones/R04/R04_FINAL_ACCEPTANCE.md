# R04 final acceptance

**Status:** ACCEPTED by owner decision on 2026-12-23.

**Accepted application commit:** `469ebadd5271a622ea0c83f8c7517f015b1380f7`
- tree `284ee972d84b48176e9d109fd016647cebba7f14`
- branch `fix/r04-h-correction`

**Verdict of the independent reviewer:** R04 FINAL ACCEPTANCE PASS — READY FOR EXPLICIT OWNER FREEZE AUTHORIZATION.

## Evidence packages

The packages are kept outside the repository, with access restricted to the owner. Their raw traces, cookies and
credentials are not copied here.

| Package | Role |
|---|---|
| `F:\DineFlow-Review-Packages\R04_I_CLAUDE_20261223T060253Z-independent` | Independent technical acceptance of `469ebad` |
| `F:\DineFlow-Review-Packages\R04_HANDOFF_ENV_20261223T065624Z-claude` | Isolated Skydive and phone environment, physical closeout, database backups |
| `F:\DineFlow-Review-Packages\R04_FINAL_CLAUDE_20261223T082505Z-acceptance` | Final acceptance, A13 diagnosis, resource reconciliation, freeze readiness |

`EVIDENCE_INDEX.json` in the final package has sha256 `c75b67c5011ea1bd4d3251e336e96eb5bd78e32e6dcf5a83ddcec458ad2e79d2`
and lists 31 files.

## Independently verified

- **Official gate:** `pnpm verify:m2` run `20261223T062045Z-6d4ad1f4` exited 0.
  - 49 fresh, 1 mixed, 1 deferred and 1 manual check; `acceptanceEligible: true`; 0 gaps.
  - Financial proof: 301500 / 57000 / 244500 / 6113 / 6113 / 256726 paid, 9 receipts, discrepancy 0.
- **Suites:**
  - typecheck, lint and unit tests passed (API 34, operations 13, guest 69);
  - integration tests 69/69;
  - build passed;
  - TLS tests 18/18.
- **Decisive lost-response reconciliation (real browser):**
  - orders went from 2 to 3 and the bill from 26000 to 39000 paise: exactly one Dosa line was added;
  - the check itself changed nothing across 14 tables;
  - a late original submission was refused with 409 `SUBMISSION_VOIDED`.
- **Scripted browser checks:** 77 in total, 0 failures.
- **A13 (sign-out 401s):** diagnosed, reproduced and rated P3, non-blocking. See `R04_A13_DISPOSITION.md`.
- **Owner physical phone test:** see `R04_PHYSICAL_VERIFICATION.md`.
- **Protected resources:**
  - All 89 protected tables are unchanged, in both data and catalog fingerprints.
  - Roles, refs, tags and the 120 historical files are unchanged.
  - All four database backups match their recorded hashes.

## Accepted limitations and deferred findings

- **Registered for M3** (`M3_FOLLOWUP_REGISTER.md`). Not implemented in R04:
  - R04I-C-02, P2;
  - R04I-C-01, P3;
  - R04I-C-04, P3;
  - R04F-A13, P3.
- **M2-UX-02:** PARTIALLY SATISFIED. Scope and limitations are in `R04_PHYSICAL_VERIFICATION.md`.
- **Not tested on the phone:**
  - lost-response recovery;
  - closing and reopening the browser during the warning;
  - residual-cart branches;
  - refusal of a duplicate settlement.

  These were verified in desktop Chromium only. They are not marked as passed physically.
- **Stress testing:** the eight M2F runs with injected latency were executed by the implementer only. They were not
  run independently.
- **Backups:**
  - A database restore was proven only with `seed-baseline.dump`.
  - `post-skydive.dump` and `post-phone.dump` were verified by hash and table of contents only. The owner did not
    require a restore test for the freeze.
- **Build output:** the accepted candidate build stays in place. The original frozen-M2 build backup is kept and was
  verified (176 of 176 files); it was not restored.
- **Antigravity stop command:** it returned a non-zero exit code. The logs don't explain why. The final stopped state
  was verified independently.
- **R04P01 runtime:** it was deleted earlier by another agent and cannot be recovered.
- **Approved deferral:** G05-REQ-11 is deferred to M4.
- **Not certified and not claimed:** screen-reader support, full-palette contrast, visual polish and production
  readiness.
- **Credentials:** the temporary demo credentials used during phone testing are treated as compromised. They must not
  be reused or published.
- **Publication:** GitHub publication requires a separate review. This acceptance does not approve publication.
