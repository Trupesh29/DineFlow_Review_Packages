# M3E Implementation Blueprint (Proposed — Awaiting Owner Approval)

Ordered sequential checkpoints under one authorization (`OD-E7`), estimated **~3–4 hours** total active engineering:

1. **M3E CP12 — Visit-Keyed Carts & Stale-Response Safety (`R1`):** `M3-POS-01`, `M3-POS-02`, `M3-POS-03`, `PF-02`, `PF-03`, `PF-05`.
   - Scope: `apps/operations/src/features/waiter-pos/` + `WaiterWorkspace.tsx` + auth sign-out hook.
   - Stop gate: Deterministic A→B→A late-response test passes; multi-visit isolation & floor-error tests pass.
2. **M3E CP13 — Cross-Tab Coordination & Permission Verification (`R1`):** `M3-POS-07`, `M3-POS-05`.
   - Scope: `apps/operations/src/features/waiter-pos/posSubmission.ts` (Web Lock + safe `JSON.parse`), integration tests verifying role/visit/restaurant guards.
   - Stop gate: Two-tab real-browser test yields one order on HTTPS/localhost; HTTP LAN limitation documented.
3. **M3E CP14 — Staff Notes, Fast Entry & Price Recovery (`R2`, privacy `R1`):** `M3-NOTE-02`, `M3-POS-04`, `PF-01`, `PF-04`, `PF-06`.
   - Scope: `WaiterPosPanel.tsx` note input, `aria-describedby` allergy notice, explicit price-change confirmation, accessible dialogs/buttons.
   - Stop gate: Empty note omits field (never `null`); distinct notes stay separate; staff notes never leak to guests.
4. **Combined Independent Acceptance + Single Local Commit** (`Trupesh29`, no AI trailers) only after separate owner authorization.
