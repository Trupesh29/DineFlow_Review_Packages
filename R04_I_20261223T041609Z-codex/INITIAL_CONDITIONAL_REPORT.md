# R04 independent final acceptance

Verdict: **R04 CONDITIONAL — SPECIFIC BLOCKERS REMAIN**.

Candidate: fix/r04-h-correction at 08d8c29645e43e13444621644b77205d09763489. Frozen M2 application a781987bf0d9f4871066c6e7a63ba2244891cc6d and freeze documentation 9ce0f7cb9c58f40bed19a528541814d0b3d4ce38 remain historical, separate from R04. No R04 freeze or publication decision is made.

## Independent findings

1. **P1, edited lost-response retry, source-confirmed risk; runtime outcome unverified.** The guest store retains an idempotency key only while serialized cart items match. Editing an unanswered cart generates a new key (cartStore.ts:77-82); CartDrawer.tsx:91-112 submits every current line with that new key. The approved guest API path scopes idempotency by credential and key, then creates another PENDING order and lines for a fresh key (orders.service.ts:482-499, 533-582). The initial anonymous path can also obtain a fresh bootstrap and create a separate order. If the first committed order has already been accepted, the second may be accepted and charged for overlapping lines. This is a source-level inference, not a reproduced duplicate bill. The retained report explicitly lists this limitation. Existing retry tests exercise unchanged payload replay, not the edited path.
2. **Environment readiness blocker.** Read-only protected-resource preflight exited 1 before baseline capture because the Docker Desktop Linux engine pipe was absent. One hidden Docker Desktop start exited without creating the pipe; the final check found no Docker process or engine. Protected database fingerprints, owned fixture isolation and final DB/Docker comparisons therefore could not be established. No fresh integration/browser checks or official pnpm verify:m2 were run by this review.
3. **Historical T1 evidence limit.** The original audit runtime was deleted after a stop instruction and no backup is documented. The incident report and surviving artifacts can be reviewed; original runtime recovery cannot be claimed.

## Reused evidence, with limits

The implementer ran the official M2 gate once on this exact clean SHA: run 20261222T191717Z-52233d04, exit 0, PASS, no mandatory blocking gaps. Its manifest records financial gross 301500, adjustments 57000, net 244500, CGST 6113, SGST 6113, payable and paid 256726 paise, nine payments/receipts, zero discrepancy. The m2f_upgrade stage was REUSED_VALID from 20261217T153140Z-fe12082c under the controller's migration/schema impact policy; it is historical evidence, not a fresh upgrade exercise. Implementer reports 63 integration, 51 guest, 34 API unit, 6 operations, 26 browser and 12 latency checks. This review independently verified the package hash indexes and manifest candidate linkage, but did not reproduce those runtime results. G05-REQ-11 remains an approved M4 deferral; M2-UX-02 remains MANUAL_PENDING.

The tracked delta from 9ce0f7c to HEAD is 40 files, 3254 insertions and 317 deletions. This does not substantiate a prior displayed +212125 count as tracked source changes; the source of that aggregate was not proven. Branch/HEAD, clean tracked and staged state, 1118 protected untracked files, ten annotated tags and disk thresholds were checked. No protected resource was deliberately mutated. Docker/database equality cannot be certified without before and after fingerprints.

## Shortest safe next steps

Restore ordinary Docker engine availability without changing security or Docker settings in this review. In a new owned, isolated fixture, capture protected baselines; reproduce lost committed response followed by cart edit for initial and approved guest orders, inspect order/line/task/bill row deltas, and exercise empty cart, reload, changed quantity/items, repeated retry, recovery expiry, credential turnover and two tabs. Resolve expected guest intent with the owner before implementing any policy change. If duplication is confirmed, correct the retry flow so a changed cart cannot silently duplicate unresolved lines, and add real API/browser regression with financial assertions. Then rerun only justified checks and one fresh official gate with final resource reconciliation. A focused browser/phone handoff is not yet eligible.

No source, tags, databases, Docker settings, remote services or historical evidence were changed by this review.
