# Findings ledger

| ID | Severity | Classification | Evidence | Root cause confidence | Acceptance criterion |
|---|---|---|---|---|---|
| R04-I-01 | P1 financial integrity | CONFIRMED MATERIAL BLOCKER | edited-retry-candidate.log; edited-retry-candidate-result.json; three orders, qty four, three tasks, billed qty four, subtotal 52000 paise | High: new key after edit, whole cart resubmitted, distinct order accepted | Reconcile lost committed order before changed-cart submission; no unintended duplicate order, task or bill lines; explicit owner-approved guest intent; real browser/API row assertions |
| R04-I-02 | Diagnostic validity | RESOLVED | Old dist index dated frozen M2; attempts 1-3; candidate build log | High | Use fresh candidate build; old-build 409 not evidence of candidate behavior |
| R04-I-03 | Resource safety | VERIFIED CLEAN AFTER OWNED RUNS | preflight before/after and compare files; runtime down logs | High | No protected difference; owned fixtures and secrets cleaned; dist restored |
| R04-I-04 | Evidence limit | HISTORICAL LOSS | R04-H incident report | High | Original T1 runtime not claimed recovered |
| R04-I-05 | Existing exceptions | DISTINCT FROM R04 PASS | M2 manifest/freeze records | High | G05-REQ-11 M4 deferral and M2-UX-02 manual pending remain recorded |
| R04-I-06 | Count provenance | UNRESOLVED AGGREGATE | git diff 9ce0f7c..HEAD = 40 files, 3254 insertions, 317 deletions | High for tracked delta | Do not call prior +212125 a tracked-source delta |
