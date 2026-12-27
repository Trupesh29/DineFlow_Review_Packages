# M2F Final Independent Codex Acceptance

**Verdict:** M2F CONDITIONAL — SPECIFIC DEFECTS OR ESSENTIAL VERIFICATION GAPS REMAIN.

This package records an independent review of the actual candidate on branch `feat/m2f-exceptions-closure`. The application and committed-test checkpoint is `8dd3d9f237680d616bf07681e9dcc2dda494a7e2`; the evidence-only commit at the head of review was `d67bb90e2873f83fab16e85ad02035431e10b286`. All audit commands were run with that exact tracked source state. No tracked application, test, migration, or harness source was changed by this review.

## Review documents

- [Final independent acceptance report](FINAL_INDEPENDENT_ACCEPTANCE_REPORT.md)
- [Findings and requirement closure matrix](FINDINGS_CLOSURE_MATRIX.md)
- [Source attribution and diff audit](SOURCE_ATTRIBUTION_AND_DIFF_AUDIT.md)
- [Ownership and resource safety](OWNERSHIP_AND_RESOURCE_SAFETY.md)
- [Browser concurrency and guest privacy](BROWSER_CONCURRENCY_AND_PRIVACY.md)
- [Transaction and financial proof](TRANSACTION_AND_FINANCIAL_PROOF.md)
- [Regression execution ledger](REGRESSION_LEDGER.md)
- [Machine-readable findings](findings.json)

## Evidence locations

The `evidence/` folder contains this review's command logs, fresh F05 probes, final protected-resource inventories, and the independently authored F04 deterministic browser probe and manifest. Larger pre-existing workflow evidence remains in `docs/evidence/verification-runs/`; historical audit reports remain in their original milestone directories. Failed attempts are preserved.

The `probes/` folder contains only audit-attributed scripts; it is not part of the candidate application. Candidate screenshots are linked from their original verification directories rather than copied and represented as independent captures.

## Scope boundary

This is a conditional acceptance decision, not a freeze authorization. No tag, push, merge, hosted CI, or M2G work was performed. Ramanam remains the sole active dataset. The unrelated untracked `Ramanam_Menu.pdf` and other pre-existing untracked evidence were left untouched.
