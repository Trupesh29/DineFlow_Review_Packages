# M2F Final Independent Closure

**Verdict: M2F CONDITIONAL — Specific reproducible material defects and required verification gaps remain.**

This package records the independent review of the final M2F correction checkpoint. It is append-only and separate from Antigravity's correction reports.

## Read first

- [Final acceptance report](M2F_FINAL_ACCEPTANCE_REPORT.md)
- [Finding closure matrix](FINDINGS_CLOSURE_MATRIX.md)
- [Checkpoint and evidence attribution](CHECKPOINT_AND_EVIDENCE_ATTRIBUTION.md)
- [Financial and lifecycle verification](FINANCIAL_AND_LIFECYCLE_VERIFICATION.md)
- [Frontend and version verification](FRONTEND_AND_VERSION_VERIFICATION.md)
- [M1A resource safety verification](M1A_RESOURCE_SAFETY_VERIFICATION.md)
- [Regression results](REGRESSION_RESULTS.md)
- [Resource and cleanup report](RESOURCE_AND_CLEANUP.md)
- [Machine-readable findings](findings.json)

## Material findings

- **F04 / V03 remains open.** A delayed real close response for Family A changed Family B's currently OCCUPIED T1 to CLEANING while retaining table version 5. The server still had Family B OPEN. See run `20261216T144804Z-f864f630` and [the screenshot](screenshots/stale-close-family-b-overwritten-20261216T144804Z-f864f630.png).
- **F05 / M1A guard remains open.** The committed M1A integration test accepted a foreign marker and a fabricated proof in two disposable-database probes. Both runs passed all three integration assertions while the marker proof did not match the provisioning proof. See [probe evidence](evidence/m1a-forged-marker-probe-20261216T150104Z-3499a43e.json).
- The fresh complete `pnpm verify:m1` run on the current checkpoint failed in its Node 24.24.0 clean install stage. The standalone Stage 7 run passed. The standard and alternate-order integration commands each retained a timeout failure.

No application source, dependency manifest, migration, Git tag or remote branch was changed by this audit. The acceptance probes and report are contained in this directory.
