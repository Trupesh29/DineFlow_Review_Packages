# R04-H Requirement Retest Ledger

Scope labels:
- **TARGETED**: an R04-H focused check (DIAGNOSTIC_ONLY runner or owned runtime). Not acceptance-eligible on its own.
- **FULL_INT**: the full API integration suite through the official harness (`pnpm --filter @dineflow/api test:int`).
- **GATE**: the official `pnpm verify:m2` on commit `4aba0be`.

Targeted results are **not** relabelled as full M2 acceptance.

| # | Requirement / check | Method | Scope | Result | Evidence |
|---|---|---|---|---|---|
| 1 | Finalize blocked while guest BILL request OPEN/ACKNOWLEDGED | r04h.int + runtime API | TARGETED, FULL_INT | PASS (red on HEAD code, green after) | `evidence/int-runs/l01-red-prefix.log`, `ledger.jsonl`, `browser/results.json#L01` |
| 2 | Blocked finalize causes zero DB change | before/after snapshot | TARGETED | PASS | `results.json#L01.directFinalize` |
| 3 | Close blocker names the exact open operation | runtime API + int | TARGETED | PASS (`ACTIVE_SERVICE_REQUESTS`, BILL:1, hint) | `results.json#L01.closeWhileRequestActive` |
| 4 | Begin checkout completes request; finalize; settle 19950; duplicate rejected; close; clean | cashier UI 1440 + API | TARGETED | PASS | `l01-cashier-*.png`, `results.json#L01.final` |
| 5 | Begin/finalize race leaves no stranded request | r04h.int (concurrent) | FULL_INT | PASS | `int-runs/full-working-tree.log` |
| 6 | Injected failure after revision insert rolls back | r04h.int | FULL_INT | PASS | same |
| 7 | FIN-01 zero bill NO_CHARGE path | int + runtime | FULL_INT, TARGETED | PASS | `results.json#FIN-01` |
| 8 | Normal no-request checkout unchanged | r04h.int + m2e/m2f suites | FULL_INT | PASS | 60/60 |
| 9 | W01 Requests reachable at 8 widths, keyboard, aria-current, resize | Playwright | TARGETED | PASS | `w01-*.png`, `results.json#W01` |
| 10 | W01 role nav counts (Owner 5, Manager 1) | Playwright | TARGETED | PASS | `results.json#W01.otherRoles768` |
| 11 | G01 card geometry at 7 widths, all card cases, no intra-word break | Playwright | TARGETED | PASS | `g01-*.png`, `results.json#G01` |
| 12 | Owner availability save/restore and table capacity save across reload | Playwright + API | TARGETED | PASS | `owner-save-reload-1440.png`, `results.json#OWNER`, `#G01.soldOutToggle` |
| 13 | G03 modal focus/inert/scroll lock/Escape/transition/error/submit | Playwright + vitest | TARGETED | PASS (390/768/1440; 4 unit tests) | `g03-*.png`, `results.json#G03` |
| 14 | G02 target size (WCAG 2.2 SC 2.5.8) | geometry | TARGETED | PASS (AA; Edit/Remove via spacing exception) | `results.json#G02` |
| 15 | K01 no false Denied (first login, slow, role switch); distinct empty/403/500 | Playwright with route stubs | TARGETED | PASS | `k01-*.png`, `results.json#K01` |
| 16 | Kitchen cross-station read/write 403; own and manager 200 | API | TARGETED | PASS | `results.json#KITCHEN-RT.sec` |
| 17 | Realtime station isolation (`df:invalidation`) | socket.io clients | TARGETED | PASS (0 leaked events) | `results.json#KITCHEN-RT.leak` |
| 18 | Reconnect convergence, bounded | socket.io + REST | TARGETED | PASS (reconnect 24 ms, converged 53 ms, bound 10 s) | `results.json#KITCHEN-RT.reconnect` |
| 19 | M01 manager copy; permissions unchanged | Playwright + API | TARGETED | PASS | `m01-*.png`, `results.json#M01` |
| 20 | STATUS-01 OCCUPIED tone identical owner/waiter; contrast | computed style | TARGETED | PASS (5.62:1, 6.28:1) | `status-*.png`, `results.json#STATUS-01` |
| 21 | Roster 5 canonical + 1 fixture chef; menu 106 = seed; no Saffron House | DB + seed JSON | TARGETED | PASS | `results.json#DATA` |
| 22 | Invalid login returns clean 401 with requestId (no guessing) | API | TARGETED | PASS (401 INVALID_CREDENTIALS) | `results.json#DATA.invalidLogin` |
| 23 | Console listener is live (non-vacuous) | control probe | TARGETED | PASS | `results.json#console.listenerControlCaptured` |
| 24 | Guest menu network-error state | route stub | TARGETED | OBSERVATION OBS-G06 (misleading empty state; not fixed) | `guest-menu-error-*.png` |
| 25 | typecheck, lint, unit tests, build (working tree) | pnpm | TARGETED | PASS (api 34, guest 5, ops 6) | `evidence/build/` |
| 26 | Full official M2 gate on commit | `pnpm verify:m2` | GATE | see IMPLEMENTATION_REPORT.md | `evidence/gate/verify-m2.log` |

## Not covered / pending (disclosed)

- Formal screen-reader pass (NVDA/VoiceOver) for G03: pending.
- Full-palette contrast audit: only status pills were measured.
- Physical phone/LAN testing: owner task.
- K01 original transient symptom: not reproducible on demand; the code path is removed.
- Root cause of the original R04 invalid-login report: unresolved. The current behaviour is a correct 401.
- G05-REQ-11: deferred to M4 (unchanged).
