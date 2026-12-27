# R04 independent final acceptance

## Verdict: **R04 TECHNICAL ACCEPTANCE PASS — READY FOR FOCUSED MANUAL RETEST**

Candidate: `fix/r04-h-correction` @ **`469ebadd5271a622ea0c83f8c7517f015b1380f7`** (tree `284ee972…`, clean
tracked and staged state). Rejected prior candidate `08d8c29645e4…`. The frozen M2 application `a781987…` and freeze
documentation `9ce0f7c…` are untouched, and the historical M2 acceptance remains separate. This verdict authorizes no freeze, tag,
publication or M3 work.

**Reviewer disclosure:** this is a fresh Claude Code session (Opus 5.5), the same model family as the R04
implementer. It is not a different model family and not a human independent review.

## Why PASS
1. **The decisive defect is fixed, verified with the reviewer's own probe.** A real browser lost a committed
   answer and the cart was edited from 1 to 2 Dosas. Submit was withheld. "Check earlier order" reported the
   original order by number and changed **zero rows in 14 tables**. The guest then had to answer "Yes, order these
   too". Before that answer: 2 orders, 2 Dosas, 26000 paise. After it: 3 orders, 3 Dosas, 3 kitchen tasks,
   **39000 paise**, and exactly +1 order, line, task and bill line. There was no 4th Dosa and no 52000.
2. **Reconciliation lifecycle covered fresh**, 77 scripted real-browser checks, 0 failures:
   - Outcomes: committed, voided (late original refused with `409 SUBMISSION_VOIDED`), unverifiable, rejected.
   - Cart edits: unchanged retry under the same key, increase and decrease, add and remove, empty cart.
   - Session events: reload, browser close, credential expiry, turnover.
   - Concurrency: two tabs with Web Locks, **and two tabs without Web Locks** (reviewer-written).
   - Visits and POS: first and approved visits; Staff POS including a table switch and back (reviewer-written).
   - Responsive and keyboard checks of the notices at guest 320/390/768 and POS 768/1024/1440.
3. **Source review** found the server design sound. One per-key advisory lock serializes submit and reconcile. A
   reconcile either returns the stored response or writes a VOIDED tombstone in the same transaction, so a late
   original can never commit. No schema or migration changed. Authorization matches each submit route. The client
   keeps an immutable attempt (key + exact payload) per visit in its own storage key, so a changed cart can never
   take a new key while an attempt is PENDING or UNKNOWN.
4. **Earlier R04 corrections rerun fresh** against the candidate build: L01, FIN-01 NO_CHARGE, W01, G01, G03, G02,
   K01, M01, STATUS-01, owner save/reload, guest menu error state, roster/menu data (5 canonical users + 1 audit
   fixture chef, 106 items, no Saffron House), station isolation, and realtime reconnect.
5. **Official gate, one launch:** `pnpm verify:m2` (acceptance), run `20261223T062045Z-6d4ad1f4`, **exit 0, PASS**,
   06:20:45Z–06:46:08Z, `isDirtyTracked: false`, `acceptanceEligible: true`, 0 blocking gaps.
   - Coverage: 49 VERIFIED_FRESH, 1 VERIFIED_MIXED, 1 DEFERRED_APPROVED (G05-REQ-11), 1 MANUAL_PENDING (M2-UX-02).
   - All stages fresh except `m2f_upgrade` (REUSED_VALID). That reuse is justified: no Prisma, migration or upgrade
     script change since its source `3a434b0`.
   - Master financial proof: gross 301500, adjustments 57000, net 244500, CGST/SGST 6113 each, payable = paid
     256726, 9 receipts, discrepancy 0.
6. **Implementer counts confirmed fresh:** integration 69 (twice), guest 69, API unit 34, staff 13. typecheck, lint
   and build are clean. TLS harness 18/18, including negative controls. The 8 injected-latency M2F runs were
   **not rerun** (implementer evidence only); M2F itself ran fresh once inside the gate.
7. **Resources:** final comparison against the post-takeover baseline shows **zero differences** in protected and
   other databases (data and catalog), roles, containers, volumes, networks, listeners, 10 tags, refs, 120 historical
   files, 1,118 untracked files and the build output. The original build output was restored byte-for-byte.

Note: the gate also passed on the defective `08d8c29`. It does not exercise the lost-answer edit path, so the gate
alone cannot prove this fix; findings 1 and 2 do.

## Findings (details in `FINDINGS_LEDGER.md`): none material
| ID | Severity | Disposition |
|---|---|---|
| R04-I-01 lost answer + edited cart | P1 in `08d8c29` | **CLOSED, fixed and independently verified** |
| R04I-C-03 three reconcile routes not in any API contract doc | P2 governance | **Owner decision** before freeze |
| R04I-C-02 order display number `ORD-HHMMSS-rand` can collide (unique per restaurant) | P2, pre-existing since M2C | Follow-up outside R04; R04 makes it fail-safe |
| R04I-C-01 POS warning can be off-screen; disabled Confirm unexplained | P3 usability | Owner decision; no integrity impact |
| R04I-C-04 POS success handler after a table switch | P3, pre-existing, narrowed | Observation |
| R04I-C-05 concurrent R04_K runtime | process | Resolved under Option C (stop-only) |

## Changed and removed tests
No acceptance assertion was weakened. Since frozen M2, test changes are additions, except 4 deleted lines in
`tests/e2e/m2f-exceptions-recovery-closure.spec.ts`. Those lines are replaced by a narrower route predicate and
deterministic waits (a poll until no read is in flight; visibility of PREPARING/CLOSING), with no retries and fixed
10-second failure bounds. The four removed guest unit tests never existed at frozen M2. They asserted the
now-forbidden behaviour (new key after an edit, after emptying, or after bootstrap expiry, and keeping the cart on
recovery failure). Their replacements:
- "cannot be sent until the earlier order is checked…" and "treats an added item the same way"
- "sends nothing more when the quantity was reduced or the cart emptied"
- "asks the guest to see staff when the bootstrap has expired, and never resends by itself"
- "still confirms the order when the phone can no longer be signed back in"

**Idempotency count reconciliation:** there are 19 locked `findIdempotencyRecord` call sites (billing 8, orders 7,
sessions 4). The implementer's "20 paths" matches those plus the service-request create, which uses an unlocked
lookup with a unique-constraint/P2002 guard (OBS-2; still exactly-once).

## Still pending (not acceptance failures)
- MANUAL_PENDING: owner physical phone/LAN test (M2-UX-02), formal screen-reader pass, full-palette contrast audit.
- DEFERRED_APPROVED: G05-REQ-11 (M4).
- NOT RUN: 8-run injected-latency stress of M2F.
- Historical: the original R04P01 T1 runtime was deleted by another agent and is not recoverable; fresh equivalent
  fixtures were used.

## Exact next action
The owner should decide R04I-C-03: approve the three reconcile routes as an API-contract addition and record it.
Optionally decide on R04I-C-01. Then run the focused manual retest in `SKYDIVE_PHONE_HANDOFF.md`, which needs a
separately approved isolated LAN runtime with an explicit network scope. R04 freeze and any publication stay with
the owner.
