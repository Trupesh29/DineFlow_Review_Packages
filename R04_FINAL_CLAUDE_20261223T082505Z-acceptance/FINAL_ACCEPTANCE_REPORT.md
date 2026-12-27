# DineFlow R04: final independent acceptance and freeze readiness

- **Reviewer:** Claude Code, independent; review and diagnosis only.
- **Run:** `20261223T082505Z-r04final`.
- **Candidate:** `469ebadd5271a622ea0c83f8c7517f015b1380f7`, tree `284ee972d84b48176e9d109fd016647cebba7f14`, branch `fix/r04-h-correction`.
- **Package:** `F:\DineFlow-Review-Packages\R04_FINAL_CLAUDE_20261223T082505Z-acceptance` (owner-only ACL).

## Verdict

# R04 FINAL ACCEPTANCE PASS — READY FOR EXPLICIT OWNER FREEZE AUTHORIZATION

This is a readiness verdict, not a freeze. **No application change, commit, tag, push, deployment, merge, M3
work or freeze was made.** The full M2 gate was not repeated: no material evidence gap required it, and no
application file changed since gate run `20261223T062045Z-6d4ad1f4` (0 tracked modifications, same HEAD and tree).

## Why PASS, and what it rests on

1. **A13 (the primary remaining gate) was diagnosed, reproduced and classified P3.** The two 401s after a manager
   signs out are:
   - one refused `/auth/me`;
   - one refused `/billing/bills`.

   The client starts both during its own logout. The server's `staff.revoked` socket event arrives before the
   logout response, so the still-mounted billing view refetches once. Real-browser probes showed no data
   exposure, no protected 2xx after logout, no retry loop, no exception, and no stale data for the next account
   in the same tab (kitchen and cashier). Back and deep-link navigation stay safe, and an old cookie is refused
   server-side. Details: `A13_DIAGNOSIS.md`.
2. **Technical acceptance of 469ebad stands:**
   - `pnpm verify:m2` passed (`acceptanceEligible:true`, 0 gaps).
   - The decisive Dosa reconcile probe passed (2→3 orders, 26000→39000 paise).
   - 77 independent scripted browser checks: 0 failures.
   - Static, unit, integration and TLS suites: all green.
3. **The owner phone test covers the full T3 core lifecycle over LAN HTTPS**, with DB corroboration of the order,
   service request, kitchen task, bill, cash payment, receipt and closure/turnover.
4. **Resources reconcile exactly:**
   - 89 protected tables: data and catalog fingerprints unchanged.
   - Roles, refs, tags and 120 historical files unchanged.
   - The untracked delta 1118→1120 is exactly the two owner-approved R04 docs.
   - All four backups match SHA256SUMS.
   - The handoff runtime is stopped with data retained.
   - The A13 runtime was created and removed by label with zero residue.

## Accepted limitations, which do not block freeze but must be recorded

| Item | Status |
|---|---|
| R04F-A13 sign-out 401 noise | P3, for the M3 register (proposed text in A13_DIAGNOSIS.md §6) |
| R04I-C-02 display-number collision risk | P2, pre-existing since M2C. Registered for M3 |
| R04I-C-01 POS warning off-screen; R04I-C-04 POS cart after table switch | P3. Registered for M3 |
| Phone: lost-response, close/reopen during warning, residual-cart branches, duplicate-settlement refusal | NOT TESTED on the phone. Verified in desktop Chromium only |
| M2-UX-02 | PARTIALLY SATISFIED; scope and limits in EVIDENCE_MATRIX.md |
| Phone screenshots | Observed by ChatGPT only. Not stored locally, not fabricated |
| Some lifecycle steps | Owner-attested only (QR block, old-guest denial, empty cart) |
| 8-run injected-latency M2F stress | Implementer-only. Not independently executed |
| Backup restores | Restore proven only for seed-baseline. post-skydive and post-phone are hash- and TOC-verified, not restore-tested. A restore was judged not essential |
| Original frozen-M2 build | Not restored to the repo. The candidate build is live and matches HEAD. Backup verified 176/176 |
| Antigravity "nonzero stop" | Cause not determinable from the logs (env-actions.log shows a clean stop). Final state verified independently |
| R04P01 runtime | Deleted earlier by another agent and unrecoverable (already disclosed). Package and folder remain |
| Screen-reader, full contrast, visual polish, production readiness | Not certified, not claimed |
| G05-REQ-11 | Deferred, approved, to M4 |

## What would have changed the verdict

- Any protected 2xx after logout.
- Bill data visible after sign-out, or to the next account.
- A repeating 401 series.
- An uncaught exception.
- Any protected-resource drift.

None was observed. A13 alone is not a material defect.

## Package contents

| File | Content |
|---|---|
| `FINAL_ACCEPTANCE_REPORT.md` | This report |
| `A13_DIAGNOSIS.md` | A13 diagnosis and disposition |
| `RESOURCE_RECONCILIATION.json` | Resource, backup and build-output reconciliation |
| `EVIDENCE_MATRIX.md` | Evidence classes, phone-test table, M2-UX-02 wording |
| `FREEZE_READINESS.md` | Proposed freeze docs and tag; nothing created |
| `OWNER_HANDOFF.md` | One-page summary and the decisions needed |
| `EVIDENCE_INDEX.json` | sha256 of every file in the package |
| `tools/` | a13-probe.mjs, a13-deeplink.mjs, runtime.mjs, lib.mjs, web-proxy.mjs, preflight.mjs |
| `logs/` | Probe runs, runtime up/down, snapshot comparisons |
| `evidence/` | Probe JSON, preflight snapshots |

## Command summary (no secrets)

1. **Identity:** `git rev-parse HEAD HEAD^{tree}`, status counts and tags.
2. **Backups:** `sha256sum -c SHA256SUMS` in the handoff backups folder; read the env-actions log.
3. **Process and Docker state:** `docker ps -a`, volumes, listeners, node processes.
4. **Snapshots:**
   - `preflight.mjs snapshot final-audit`, then `compare before-env final-audit`.
   - Original build backup re-hashed against its manifest (176/176) and against the R04_I-verified frozen-M2 build.
   - Live build vs candidate manifest.
5. **A13 runtime:** `runtime.mjs up` (owned, labelled, loopback), `a13-probe.mjs` ×2, `a13-deeplink.mjs`,
   `runtime.mjs down` (`cleanupOk:true`), then `preflight.mjs snapshot after-a13` and `compare` (0 differences).
6. **Disk free:** C 55, D 58, F 54 GiB.
