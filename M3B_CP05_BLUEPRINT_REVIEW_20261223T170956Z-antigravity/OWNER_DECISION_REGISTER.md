# M3B CP05 — Owner Decision Register (`D5-1` through `D5-12`)

*(All twelve decisions require explicit owner approval. None are approved by this review.)*

| ID | Summary (from sealed `OWNER_DECISION_REGISTER.md`) | Alternatives | Independent Recommendation | Scope / Dependency |
|---|---|---|---|---|
| **D5-1** *(Priority)* | What does retired `POST /guest/orders/initial` answer? | A: `410 CLAIM_REQUIRED` no DB; B: `404` remove; C: `409` keep replay | **APPROVE Option A (`410 CLAIM_REQUIRED`)** — zero DB access, clear message for stale pages, closes release blocker cleanly. Explicitly supersedes replay half of `M3-I-ACC-06` and `G06` rule 13 row. | Core MUST #1; `C5-LEG-01..03` |
| **D5-2** | Keep `POST /guest/orders/initial/reconcile` until M3C? | Yes vs remove now | **APPROVE (keep until M3C)** — creates no order or access; preserves R04 recovery. | `C5-LEG-04` |
| **D5-3** | Guest page never sends first order again, still checks one on record | Keep check vs delete all first-order code | **APPROVE (never send, keep check)** — safe for in-flight records. | `C5-LEG-05,06`, `C5-MIG-03` |
| **D5-4** | Waiting order from unverified phone (`CP03-F-01`) | A: refuse + reject-then-POS; B: allow accept; C: auto-cancel | **APPROVE Option A** — preserves `D-B`/CP04 check 06, prevents silent cancellation, prevents double food via reject-first text. | Core MUST #2; `C5-PEND-01..06` |
| **D5-5** | Extend cutover check (`claim-transition-preflight.mjs`) | Extend script vs manual runbook | **APPROVE (extend script)** — closes `CP03-F-03` by checking pending orders, live credentials, migrations, and `one_approved_credential_per_session` index (read-only). | Core MUST #3; `C5-PRE-01..04` |
| **D5-6** | Test isolation (`CP04-R-01`) | Restore menu + guard vs per-file DB vs dynamic totals vs fixed order | **APPROVE (restore + guard)** — removes root cause without weakening exact fixed totals (`16800`, `33600`, `13000`, `6000`). | Core MUST #5; `C5-R01-01..07` |
| **D5-7** *(Priority)* | `G06` record in repo + naming collision with `DECISIONS.md:58` | Keep `G06_DIRECT_CLAIM.md` + disambiguation note vs renumber | **APPROVE WITH CLARIFICATION** — keep `docs/decisions/G06_DIRECT_CLAIM.md`, set status Approved, update rule 13 per `D5-1`, add explicit disambiguation note separating *decision record* `G06` from *open gate* `G06`. Leave `G03` untouched. | Core MUST #6; `C5-G06-01..04` |
| **D5-8** | Old waiter verification, replacement request, and promotion routes | Defer to M3C vs close now | **APPROVE (defer to M3C)** — unverified phone cannot order; keeps CP05 bounded. | Out of CP05 scope |
| **D5-9** *(Priority)* | Missing M3B gate (`M3-RES-02`, P1, mandatory for M3B) | A: small M3B registry & runner now; B: defer to M3C; C: full controller | **APPROVE Option A (explicit scope expansion)** — smallest implementation satisfying mandatory P1 requirement. | Core MUST #7; `C5-GATE-01,02` |
| **D5-10** | Regression scope before M3B freeze | All 55 checks + 20× races + 2 orders full API | **APPROVE** — thorough without pulling M3G full M1/M2 gates into CP05. | Core MUST #8 |
| **D5-11** | Open independent checks (CP03 base `a30c4a6`, QR/POS browser reruns) | Include in CP05 acceptance vs defer | **APPROVE (SHOULD)** — closes remaining CP03/CP04 independent gaps cleanly; real phones & response-time stay M3G. | `C5-IND-01,02` |
| **D5-12** | Defective `m2e.int.test.ts:602-606` price mutation check | Repair now vs defer to M3F | **APPROVE (SHOULD)** — confirmed missing `expectedVersion` and ignored response; quick clean fix with `D5-6`. | Test integrity |

*No contradictions found between `EXECUTIVE_BLUEPRINT.md` and `OWNER_DECISION_REGISTER.md`.*
