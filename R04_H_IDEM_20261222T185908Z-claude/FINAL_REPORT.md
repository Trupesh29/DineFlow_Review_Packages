# R04-H correction cycle 3: final implementation and verification report

**Verdict: the approved defects and the confirmed related ones are corrected and regression verified. Ready
for Codex independent acceptance.** This is the implementer's verification, not independent acceptance.
Nothing was pushed; no M3 work.

## Candidate
`fix/r04-h-correction` @ `08d8c29645e43e13444621644b77205d09763489` (tracked tree clean).

| Commit | Change |
|---|---|
| `d33eb10` | api: serialise requests sharing an idempotency key (20 mutation paths) |
| `d29acec` | guest: retry an unanswered order as the same request |
| `b88d2b4` | guest: do not keep a previous release's cart after a lost credential |
| `08d8c29` | guest: abandon a pending order with its cart; guard credential recovery (from review) |

On top of `72869fe` (cycle 2), which is on top of `9ce0f7c` (frozen M2 record). No schema, migration,
dependency, contract or `tests/e2e` change. One test file added to `apps/api` `test:int:raw`.
Root causes, fixes and limits: `ROOT_CAUSE_REPORT.md`.

## Official M2 gate
`pnpm verify:m2`, run `20261222T191717Z-52233d04`, **exit 0, PASS**, 19:17:17Z-19:41:56Z, on `08d8c29`,
acceptance profile, `isDirtyTracked: false`. One launch, no rerun.
- 49 VERIFIED_FRESH, 1 VERIFIED_MIXED (M1-INF-01), 1 deferred (G05-REQ-11), 1 manual pending (M2-UX-02),
  0 failed, 0 blocking gaps.
- `m2f_upgrade` was not re-executed: `REUSED_VALID` from `20261217T153140Z-fe12082c` (source `3a434b0`).
- Tests: guest 51, API unit 34, operations 6, integration 63.
- Financial reconciliation: payable 256726 = paid 256726, discrepancy 0.
- Evidence: `docs/evidence/verification-runs/M2/20261222T191717Z-52233d04` (git-ignored).

## Focused regression (before the gate)
| Check | Result |
|---|---|
| Race test before fix | every one of 20 paths wrong (`evidence/int-red-4.log`) |
| Integration suite after | 63/63 |
| Guest tests | each new behaviour failed first; 51/51 |
| API lint and typecheck, guest lint and typecheck | clean |
| Real browser, real API | 26/26 (`evidence/guest-after-08d8c29-*.json`) |
| M2F spec, 100-400 ms injected latency | 3 of 3 runs, 4/4 tests each |

### Requested backend conditions
| Condition | Evidence |
|---|---|
| Same key and payload: consistent result | three concurrent and one later replay per endpoint give identical bodies |
| Same key, different payload | 409 `IDEMPOTENCY_CONFLICT` per endpoint. Replacement request answers any repeat with `USE_RECOVERY_ENDPOINT`, as before |
| Exactly one order | race test; browser pair now 201/201 with one id (was 201/500) |
| No duplicate lines, tasks, financial entries, audit or outbox | row-change and trail assertions per endpoint |
| Retries and lost response | integration and browser: commit, lose answer, retry, recover, one order |
| Authorization and turnover | old credential 401 after close; old cookie 401 after recovery; A10 tests in gate |

## Review
Read by diff: the server billing, session, service and idempotency changes since `9ce0f7c`; guest privacy,
cart, retry, request cache and realtime code; idempotency keys used by the staff app; staff-app changes in
this candidate (scanned for cache, authorization and amount logic: copy changes only in that respect).
Two defects found and fixed (`08d8c29`). Staff UI layout changes and verification-harness code were not
re-reviewed; they rest on the earlier R04-H verification and this gate. No independent reviewer was used.

## Decisions you may want to revisit
- A previous-release cart is dropped on first load when there is no valid credential. That is what the
  previous release did on the same answer, but a guest mid-visit at upgrade who never signed in loses it.
- Limits listed in `ROOT_CAUSE_REPORT.md`; the main one: editing the cart after a lost answer and submitting
  places a new order with every line.

## Sensitive material: keep local
`evidence/diag/**` holds Playwright traces containing credentials and session cookies. Do not publish or push
any of this package.
