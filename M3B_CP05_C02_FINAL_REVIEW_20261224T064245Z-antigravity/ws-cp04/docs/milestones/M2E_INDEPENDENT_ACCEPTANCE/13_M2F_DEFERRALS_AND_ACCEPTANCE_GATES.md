# M2F Deferrals and Remaining Acceptance Gates

## Preserved deferrals

- Manager-approved no-charge settlement and abandoned/zero-total visit recovery remain M2F policy and implementation gates.
- Session closure, freeing the table and completing any manager review remain M2F gates. The M2E run correctly left settled sessions CLOSING and tables OCCUPIED.
- Refunds, reversals, provider callbacks and external payment reconciliation are not claimed as M2E capabilities.
- No M2F functionality was started or added by this audit.

## M2E boundary

M2F deferral does not authorize M2E to create a bill that cannot be settled or recovered. Until the approved M2F no-charge path exists, M2E must fail safely before finalizing an empty zero-value visit. This is the single demonstrated P1 blocker.

## Gates to preserve

1. Correct zero-total handling and prove no unrecoverable FINALIZED zero bill can be created.
2. Exercise finalization and payment interaction at mobile width, including control visibility, amount, method and confirmation.
3. Verify printed/save receipt output if the owner checklist requires it.
4. Rerun the committed positive-total M2E workflow and integration suite after correction.
5. Preserve F-B02/F-B03 and the already accepted M1, M2B, M2C, M2D and R03 baselines unless a new reproducible regression appears.
