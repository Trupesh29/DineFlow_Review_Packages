# Prioritized Correction Plan

## P1 — Required before M2E acceptance

1. Prevent zero-total bills from entering FINALIZED in M2E unless an approved, reachable no-charge outcome exists in the current milestone. Keep manager no-charge/session closure policy in M2F. Add a regression proving an empty visit cannot become stranded, then rerun the committed M2E integration and browser workflows.

## P2 — Correct before owner-facing readiness

2. Await/reflect the finalize and settlement mutation result before showing success or updating queue/detail state. Preserve the idempotency key across safe retry.
3. Return only actionable pending-work blockers for draft bills; do not label finalized/settled lifecycle facts as blockers.
4. Replace or suppress the guest checkout-preparation banner after a settled receipt is available while preserving M2F's CLOSING session semantics.
5. Select the Billing & Checkout tab by default for a manager who has billing:read but lacks admin:manage.
6. Add a focused mobile viewport test that performs a financial action and verifies visible, operable tender/payment controls at 390px.

## P3 — Audit clarity

7. Align M2E verification documents with the actual billing:settle permission and current payment/receipt enums.
8. Capture print-media receipt output if receipt printing is part of the M2E owner acceptance checklist.

No code was changed in this independent report. The plan does not authorize M2F work or change its deferred manager no-charge and session-close scope.
