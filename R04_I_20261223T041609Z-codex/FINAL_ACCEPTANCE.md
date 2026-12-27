# R04 independent final acceptance

**Verdict: R04 FAIL — MATERIAL INTEGRITY/SECURITY DEFECT.**

Candidate: fix/r04-h-correction at 08d8c29645e43e13444621644b77205d09763489. Frozen M2 application a781987bf0d9f4871066c6e7a63ba2244891cc6d and freeze documentation 9ce0f7cb9c58f40bed19a528541814d0b3d4ce38 are historical and separate. No R04 freeze or publication decision is made.

## Decisive fresh result

Docker became available in the ordinary Windows environment. A read-only baseline captured four protected databases, 12 other databases, roles, containers, volumes, networks, tags, untracked files, historical evidence and build output. An owner-only, loopback-bound disposable Ramanam fixture was provisioned with a non-superuser application role and the expected 16 categories, 106 items (104 fixed, two price-required), four stations, two areas, eight tables and six users.

The first browser attempts used old ignored dist output from the frozen M2 build; their 409 responses are invalid for this candidate and remain retained as diagnostic evidence. After backing up dist and building the exact committed candidate (pnpm build exit 0), a fresh fixture reproduced the material path:

1. Guest initial Plain Dosa order was accepted.
2. Guest submitted one more Plain Dosa; the server committed and returned 201, but the browser response was deliberately lost. Staff accepted this order.
3. The unchanged cart still showed that item. Guest increased its quantity from one to two and pressed Submit order. The browser sent a different idempotency key; the server returned 201 for a distinct third order. Staff accepted it.
4. Owned DB row checks: three orders, total ordered quantity four, three kitchen tasks, billed quantity four and bill subtotal 52000 paise. The initial one plus the edited two would total three Dosas, 39000 paise; the lost accepted line was added again without a clear reconciliation or confirmation. This is an unintended additional 13000 paise in the draft bill, before tax. No payment was taken.

The focused candidate probe completed exit 0 with duplicateOrderConfirmed=true. That exit code means the probe executed successfully; it is a **failed acceptance outcome**. Evidence: edited-retry-candidate.log and edited-retry-candidate-result.json.

Root cause: cartStore.ts:77-82 replaces the idempotency key when serialized cart payload changes; CartDrawer.tsx:91-112 submits every cart line with the new key after an unanswered response. orders.service.ts:482-499 and 533-582 correctly treats the new key as a new pending order. Neither the guest flow nor staff acceptance reconciles the earlier committed line before the edited submission. Same-payload replay protection does not cover changed-payload retries.

## Gate and resource disposition

No fresh pnpm verify:m2 was run: the independently reproduced material defect requires implementation, so the expensive gate cannot establish R04 acceptance. The prior official M2 run 20261222T191717Z-52233d04 remains PASS on this SHA, with financial reconciliation 256726 paise payable/paid and zero discrepancy; it does not cover the edited lost-response sequence. The reused m2f_upgrade stage is historical. G05-REQ-11 stays approved for M4; M2-UX-02 stays MANUAL_PENDING. Original T1 runtime loss remains a historical evidence limitation, not a claimed recovery.

Both owned fixtures were cleaned under their ownership labels; their ephemeral secret files were removed. The original build output was restored from a hash-validated backup. Final preflight comparison against before-resume-20261223T042556Z reports no protected/other database, role, cluster, container, volume, network, port, tag, ref, historical file, untracked-file, dist or prior-package difference. Git remains at the exact candidate with clean tracked/staged state, ten tags and 1118 untracked files. No source, security setting, persistent database, historical evidence or remote resource was changed.

## Smallest justified correction and acceptance criteria

Resolve the unanswered original attempt before allowing a changed cart to submit. Present a clear guest decision for newly requested quantities/items and submit only intended new lines; preserve unchanged replay semantics. The business meaning of an edit after a lost answer needs explicit owner confirmation before changing policy. Regression must hold a real committed response, edit quantity and items, and assert exact order, line, kitchen-task, bill, audit and outbox deltas; cover initial and approved guest flows, empty cart, reload, repeated retry, expiry, credential turnover and two tabs. After correction, run focused tests and one justified official gate with protected-resource reconciliation. Focused Skydive/phone handoff is not yet eligible.

Trace and runtime logs remain owner-only; do not publish, upload or stage them. No tag, push, deployment or M3 work was performed.
