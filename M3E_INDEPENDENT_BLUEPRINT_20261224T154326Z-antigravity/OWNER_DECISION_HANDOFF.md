# M3E Owner Decision Handoff (OD-E1 through OD-E7)

Status: **AWAITING OWNER DECISION — NO IMPLEMENTATION AUTHORIZED.**

| ID | Claude Proposal | Independent Recommendation | Key Condition |
|---|---|---|---|
| **OD-E1** | `localStorage` per staff member & visit, shared across tabs | **APPROVE** (include `restaurantId` in key + defensive `try/catch` JSON parse) | Document that Web Locks require HTTPS/localhost (best-effort on plain HTTP LAN) |
| **OD-E2** | Explicit choice when ≥2 open visits; single open visit preselected & named | **APPROVE** | Zero open visits disables Confirm with clear message |
| **OD-E3** | Keep `CLOSING`/`CLOSED` visit drafts visible & read-only until discard/sign-out | **APPROVE** | Never migrate draft to new visit at same table |
| **OD-E4** | Explicit sign-out clears that user's carts; session expiry keeps them | **APPROVE** | Synchronize wipe across tabs; keep unanswered `posSubmission` records |
| **OD-E5** | Exact notice: *"A note is a request to the kitchen, not an allergy guarantee. If the guest has an allergy, speak to the kitchen before you send."* | **APPROVE** | Linked via `aria-describedby`, visible before Confirm |
| **OD-E6** | Fix all 6 small gaps (`PF-01`..`PF-06`) in M3E | **APPROVE ALL 6** (`PF-01` P2 is essential once carts persist) | Keep edits strictly local; no broad visual redesign |
| **OD-E7** | Run `CP12 → CP13 → CP14` sequentially under one authorization, then combined independent acceptance | **APPROVE** | Stop gate after each checkpoint author PASS; no commit until owner approves freeze |
