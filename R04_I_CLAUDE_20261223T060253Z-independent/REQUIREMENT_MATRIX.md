# Requirement matrix: R04 independent acceptance of `469ebadd5271a622ea0c83f8c7517f015b1380f7`

Status vocabulary: **PASS-FRESH** (executed in this review), **PASS-REUSED** (earlier evidence, reuse justified),
**FAIL**, **NOT RUN**, **MANUAL_PENDING**, **DEFERRED_APPROVED**, **OWNER DECISION**.
Browser checks ran against this reviewer's owned, loopback-only disposable runtime: label
`dineflow.r04iclaude.run=20261223T061500Z-r04iclaude`, non-superuser role `dineflow_r04ic_rt`, a fresh `pnpm build` of
the candidate, and 6 provision/teardown cycles, each verified clean.

## A. Decisive order reconciliation (R04-I-01)
| Requirement | Method / evidence | Status |
|---|---|---|
| Lost committed answer, then 1 to 2 edit: Submit withheld, "Check earlier order" required | `decisive-independent.mjs` (390px), `logs/decisive-independent.log` | PASS-FRESH |
| Original outcome displayed (order number + lines) | Same; notice text in `role=status` | PASS-FRESH |
| Explicit "Yes, order these too" before the extra is sent | Same | PASS-FRESH |
| Before: 2 orders / 2 Dosas / 26000; after: 3 / 3 / 39000; never 4 / 52000 | Same; SQL per visit | PASS-FRESH |
| No mutation before confirmation (14-table global count delta = 0 across the check) | Same | PASS-FRESH |
| Exact deltas of the confirmed extra: +1 order, line, task, bill line; audit/event/outbox +2 (submit + accept); 0 payments/receipts | Same | PASS-FRESH |
| Outcome COMMITTED (`edited`, `initialEdited`), NOT_COMMITTED/voided (`never`, nolocks B), UNVERIFIABLE (`lostExpiry`), rejected keeps cart (jsdom `GuestOrderSettlement`) | `logs/guest-g1.log`, `nolocks.log`, guest unit tests 69/69 | PASS-FRESH |
| Voided key: late original refused `409 SUBMISSION_VOIDED`, no order | `never`, nolocks B, `reconciliation.int.test.ts` | PASS-FRESH |
| Unchanged retry repeats the same key; repeated failures create nothing | `never` (1 key), nolocks A | PASS-FRESH |
| Quantity increase/decrease, item add/remove, empty cart | `edited`, `closure`, jsdom settlement tests (quantity reduced / cart emptied / added item) | PASS-FRESH |
| Reload, browser close/reopen | `initialEdited`, `closure`, `lost` | PASS-FRESH |
| Two tabs with Web Locks | `tabs` (4 checks) | PASS-FRESH |
| Two tabs **without** Web Locks (`navigator.locks` removed) | `nolocks-independent.mjs` A + B (reviewer-written) | PASS-FRESH |
| Slow / lost connection: after commit and before arrival | explicit route holds (`edited`, `never`, nolocks B) | PASS-FRESH |
| First visit and approved visit | `initialEdited` / `edited` + decisive | PASS-FRESH |
| Staff POS: lost answer, larger re-entry blocked, check, "Send these too" | `pos` (`guest-g2.log`) | PASS-FRESH |
| Staff POS: switch to another table and back (1024px) | `pos-switch-independent.mjs` (5 checks) | PASS-FRESH |
| Staff POS: second staff member on the same terminal | `WaiterPosPanel.lostAnswer.test.tsx` ("does not let another staff member settle it") | PASS-FRESH (unit only) |
| Credential expiry / turnover with an unsettled order | `lostExpiry`, `lostTurnover`, `turnover`, `expiry` | PASS-FRESH |
| Intentional additional orders still work | decisive third order; `tabs`; gate m2c–m2g suites | PASS-FRESH |
| Unverifiable outcome: staff assistance shown, no automatic order | `lostExpiry`; source `orderSubmission.ts` | PASS-FRESH |
| Three reconcile routes: DTO, authorization, transaction, lock, compatibility | Source review; `reconciliation.int.test.ts` (in 69/69 twice) | PASS-FRESH |
| Reconcile routes documented in the API contract | Not in any repo document | **OWNER DECISION** (R04I-C-03) |

## B. Earlier R04 corrections (fresh rerun of R04-H tools on the candidate build)
| ID | Evidence | Status |
|---|---|---|
| L01 checkout completes the BILL request; informative close blocker; duplicate settlement rejected; CLEANING to AVAILABLE | `logs/r04h-verify-l01.log`, `evidence/r04h-browser/results.json#L01` | PASS-FRESH |
| FIN-01 NO_CHARGE closure (zero bill) | `#FIN-01` | PASS-FRESH |
| W01 five waiter nav entries with counts at 8 widths, keyboard, aria-current | `#W01` | PASS-FRESH |
| G01 guest card geometry at 7 widths | `#G01` | PASS-FRESH |
| G03 modal focus/Escape/inert/scroll lock/return | `#G03` + `useModalDialog.test.tsx` | PASS-FRESH |
| K01 loading vs denial | `#K01` | PASS-FRESH |
| M01 manager identity, permissions unchanged (403 config, 200 billing) | `#M01` | PASS-FRESH |
| STATUS-01 shared status tones owner = waiter | `#STATUS-01` | PASS-FRESH |
| G02 touch targets (WCAG 2.2 SC 2.5.8) | `#G02` | PASS-FRESH |
| Guest menu error handling (was OBS-G06) | `#GUEST` ("We couldn't load the menu") | PASS-FRESH |
| Cart init/promotion, hidden service-request reconciliation, legacy cart | `init`, `promotion`, `requests`, `legacy` sections | PASS-FRESH |
| Historical unpaid settlement policy | gate financial proof: 1 unpaid closed session, accounted | PASS-FRESH (gate) |
| Original T1 runtime | Deleted by another agent (R04_H incident); not recoverable; equivalent fresh fixtures used | HISTORICAL LOSS, not claimed recovered |

## C. Connected operations, security and gate
| Area | Evidence | Status |
|---|---|---|
| Official `pnpm verify:m2` (acceptance) | run `20261223T062045Z-6d4ad1f4`, exit 0, 25m22s, `acceptanceEligible: true`, 0 blocking gaps | PASS-FRESH |
| Coverage: 49 VERIFIED_FRESH, 1 VERIFIED_MIXED (M1-INF-01), 1 DEFERRED_APPROVED (G05-REQ-11), 1 MANUAL_PENDING (M2-UX-02), 0 failed | gate `manifest.json` | PASS-FRESH |
| m1 foundation (incl. HTTPS Nginx, Playwright E2E), altorder integration, M2G concurrent master, responsive/a11y, m2d/m2e/m2f browser, isolated T1–T8 | gate stages, all PASS fresh | PASS-FRESH |
| `m2f_upgrade` populated-DB upgrade | REUSED_VALID from `20261217T153140Z-fe12082c` (source `3a434b0`); impact globs (migrations, schema, script) unchanged to candidate; no Prisma change since frozen M2 | PASS-REUSED (justified) |
| Configuration counts 16 / 106 / 104 / 2 / 4 / 2 / 8 | runtime seed counts x6; `verify-data` | PASS-FRESH |
| Roster: canonical 5 + 1 audit fixture chef = 6; no Saffron House | `verify-data` | PASS-FRESH |
| Station isolation (403 cross-station), realtime leak 0, reconnect convergence 46 ms | `verify-realtime` | PASS-FRESH |
| Authorization/privacy/credential lifecycle | gate auth/m2b/realtime-revocation int tests; `revocation`, `expiry` sections | PASS-FRESH |
| Idempotency: 19 locked lookups (billing 8, orders 7, sessions 4), same-payload replay, conflict, voided | source + `idempotency.int.test.ts` + `duplicates` | PASS-FRESH |
| Offline TLS harness: host OpenSSL >= 3 fail-closed, independent validation, 18 tests including negative controls | `logs/m1-tls-test.log`; gate m1 stage HTTPS | PASS-FRESH |
| M2F test-race fixes: deterministic waits, no retry-to-green | source diff of `m2f-exceptions-recovery-closure.spec.ts`; gate m2f_browser | PASS-FRESH (review + 1 run) |
| 8 injected-latency M2F runs (implementer's claim) | not rerun | NOT RUN (implementer evidence only) |
| typecheck / lint / unit (api 34, ops 13, guest 69) / full integration 69 | `logs/` + the gate | PASS-FRESH |

## D. Manual and deferred
| Item | Status |
|---|---|
| Physical phone / LAN, owner QR test (M2-UX-02) | MANUAL_PENDING (see `SKYDIVE_PHONE_HANDOFF.md`) |
| Formal screen-reader pass, full-palette contrast audit | MANUAL_PENDING (not claimed) |
| G05-REQ-11 | DEFERRED_APPROVED (M4) |
| Notice wording UX review | Reviewer read the text: clear and actionable; POS placement issue R04I-C-01 |
