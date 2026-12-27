# DineFlow — Milestone Roadmap & SGP Verification

Draft v0.2. No coding authorized by this planning document. No time estimate until team size, skills and deadline are known. Order milestones by dependency, not number of pages. Each milestone produces a runnable slice, migrations, tests, design evidence, and decision updates. P0 first; P1 only after core; P2 if capacity and separate approval. See SCOPE.md for priority boundaries and REVIEW.md for audit.

| Milestone | Deliverable | Exit gate |
|---|---|---|
| M0 Discovery and approvals | Confirm academic rubric, scope, static QR security, fiscal/demo boundaries, target restaurant and UX tasks | Decision gates relevant to M1/M2 signed; at least a validation plan; no claims of interviews if not conducted |
| M1 Foundation | pnpm workspace, two Vite apps, Nest API, PostgreSQL/Prisma, Docker Compose, CI, tokens, auth/permissions, restaurant config, fixtures | Clean setup, migrations, auth negative tests, builds, no leaked secrets |
| M2 Core vertical slice | One table activation → QR order → acceptance → station task → ready → served → bill → manual settlement → close → cleaning | Multi-client E2E real DB; duplicate submission/acceptance/settlement tests; consistent bill; no old-session access |
| M3 Professional guest + POS | Menu categories/options/search, quote validation, sold-out sync, guest cart/tracking, staff additions, order inbox, two+ stations | Guest and POS same accepted quote model; unavailable item conflict; cancellation policy verified; phone/tablet QA |
| M4 Floor and staff coordination | Live floor, session details/timeline, primary assignments, shared requests, serving queue, escalation | Atomic task claim, independent alerts/states, cross-device refetch, stale/disconnect behavior |
| M5 Operational intelligence | Outbox reliability hardened, configurable rules, Restaurant Pulse, actionable exception links | Timer rules without new event, dedupe/resolution, restart recovery, scope/room tests |
| M6 Cashier and analytics polish | Receipts, approved adjustments if gate cleared, sales/menu/kitchen/service/occupancy reports; optional briefing/day close | Metric reconciliation, fiscal/demo labels, no fake figures, historical occupancy denominator verified |
| M7 Design and reliability | Responsive refinements (design system and states applied starting M1/M2), accessibility, load/security/recovery tests | Measured targets reported, failures fixed or disclosed; backup restore, cold-start demo rehearsal |
| M8 Deployment and evidence | Optional basic public landing after core; approved cloud environment, local fallback demo, documentation, report, presentation | Clean deployment smoke test, actual multi-device demo, evidence index, known limitations |

M2 requires minimal realtime/outbox implementation; M5 hardens and expands it, rather than postponing live synchronization. Build one simple configured dish per station initially; expand without rewriting the workflow. All milestones use feature branches and reviewable commits; no destructive database changes without backup and approval.

## Test matrix (initial required scenarios)

| ID | Scenario | Expected result | Evidence type |
|---|---|---|---|
| E01 | Two staff activate same table concurrently | One active visit, loser conflict | DB integration |
| E02 | QR inactive/active table and prior credential | Browse-only inactive; old credential cannot access new visit | API/browser |
| E03 | Copied QR/provisional token | No full bill/other order access; rate limited; verify before approval | Negative API/socket |
| E04 | Retry same order key/payload | One order; changed payload conflict | API + DB |
| E05 | Two waiters accept simultaneously | One accepted decision, one task/line, one bill line/line | Concurrent DB |
| E06 | Menu price or availability changes while accepting | Conflict or consistent serialized acceptance; no silent repricing | Race test |
| E07 | Station routing and partial readiness | Correct queue, per-line status, waiter serving independent | Multi-client |
| E08 | Two waiters claim request | One owner; primary table owner unchanged | Concurrent DB |
| E09 | Overdue condition and resolution | One alert, shared visibility, resolves after claim/complete | Controlled clock integration |
| E10 | Waiter POS addition | Same session bill, no duplicate line | E2E |
| E11 | Finalize vs new order/acceptance | Consistent closing gate, pending work explicit | Race test |
| E12 | Reopen unpaid checkout | Revision history preserved; correct new total | Integration |
| E13 | Wrong payment amount/role/duplicate | Reject invalid; one full settlement + receipt | API + DB |
| E14 | Paid but still seated; then close and clean | Table occupied until departure, then cleaning, then available | E2E |
| E15 | Socket disconnect during changes | Reconnect REST snapshot correct; no stale false success | Browser/network |
| E16 | Outbox crash before/after publish | Durable retry, duplicate notification harmless | Integration |
| E17 | Guest and unauthorized role call internal routes/rooms | Denied/redacted, revoke works | Security tests |
| E18 | Seeded report values | Reconcile against fixture records and known formula | Analytics integration |
| E19 | Mobile/touch/keyboard/reduced motion | No clipping, correct states, focus and contrast reviewed | Manual + automated |
| E20 | 100-client proposed load | p95 reported vs targets, errors and resource use documented | Load report |
| E21 | Clean migration and backup restore | Reproducible setup and data integrity | Ops evidence |

Each test starts from known fixtures, records environment and expected/actual output. No checkbox marked pass before actual execution.

## Academic research and demo plan

Research candidate: session-centric real-time coordination of dine-in service. Interview a small number of restaurant owners/waiters/kitchen workers if accessible and consented; ask about handoffs, missed requests, checkout and devices. Record anonymous observations, not private customer records. Compare baseline workflow with DineFlow tasks using same scenario: order entry, staff confirmation, locating ready item, service request and billing. Measure task time, errors, completion and user-rated usability; use measured latency and race tests for engineering evaluation. Report sample size, confounders, limitations and failures. No fabricated claims of novelty, savings, accuracy, or live restaurant adoption.

Demo: seed fictional restaurant, open table on staff device, scan QR on phone, submit order, confirm on waiter device, show stations on kitchen screen, mark ready and served, request water and claim via another waiter, add POS order, reconcile bill, record demo cash, close and clean, show Pulse/analytics from those persisted events. Demonstrate retry or refresh recovery and one negative access test. Keep local environment rehearsed if internet fails; cloud and local demo databases are independent, not synchronized.

## Handoff evidence and definition of done

For each milestone record commit SHA, setup instructions, migration IDs, test commands and exits, test artifacts/screenshots, permissions covered, known defects, remaining scope and decision changes. Build/lint/typecheck both apps and API, integration and E2E relevant to changes, manual visual QA. Use PASS/FAIL/NOT RUN/NOT APPLICABLE. Failed mandatory gate blocks completion. Faculty report should distinguish design, actual implementation and future extensions. Team workload and actual dates remain open; assign milestones after team/deadline confirmed.


## Phase 13H release gate additions

E22: Guest and Operations builds stay isolated; QR direct link reload and public/staff routing tested; public demo cannot write live data. E23: Bill request and checkout race; exactly one request, resolves on begin-checkout, no order acceptance while closing. E24: Approved color pairs and all component state/keyboard/reflow checks incl. 320 px and wide kitchen. E25: Menu/kitchen customizations preserve distinct preparation lines; no silent partial quantity or cancellation. E26: Cash tender/change exact arithmetic if approved, pending external failure and unknown response recovery; paid != departed. E27: No invented shift counts, false utilization, unlabelled fixtures, unsupported profit, historical occupancy without complete data. E28: Verify all six approved layouts against UX_WORKSPACES.md; P2 not required unless approved.

M0 exit must record team/deadline, faculty deliverables, security/financial gates affecting M2, baseline demo policies, compatible dependencies, target devices and evaluation protocol. M1 can be separately authorized for non-sensitive foundations before all business policy gates close. No milestone is authorized by Phase 13H alone.
