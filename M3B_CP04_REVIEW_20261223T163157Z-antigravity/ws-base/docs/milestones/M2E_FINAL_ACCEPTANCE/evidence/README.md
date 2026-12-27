# Acceptance Evidence Index

## Reproduced blocker

- Result JSON: [zero-total-bill-probe.json](zero-total-bill-probe.json), SHA-256 `1A3C09F6848BE88C28A77827993ADD9AF4EED06843F3EBC27B5861DA223EB4F3`.
- Original API log: `docs/evidence/verification-runs/M2E_ZERO_TOTAL/20261215T105741Z-c56ccb9a/api.log`, SHA-256 `DF8CDD0014CA604673F5416587AFBCE203DE7D2CCBDD9951B23D719F753A7742`.
- Original immutable probe directory: `docs/evidence/verification-runs/M2E_ZERO_TOTAL/20261215T105741Z-c56ccb9a/`.
- Disposable DB was `dineflow_verify_m2e_20261215t105741z_c56ccb9a`; result JSON records `cleanup.ok: true` and `disposableDatabaseAfterCleanup: false`.

## Positive M2E browser and settlement

- Manifest: `docs/evidence/verification-runs/M2E_RAMANAM/20261215T105826Z-fba31bf9/manifest.json`.
- Supplemental unchanged runner: `docs/evidence/verification-runs/M2E_RAMANAM/20261215T113830Z-0b38f8fd/manifest.json`.
- Row-level, read-only SQL proof captured before cleanup: [m2e-persisted-identities-20261215T113830Z-0b38f8fd.json](m2e-persisted-identities-20261215T113830Z-0b38f8fd.json), SHA-256 `11FDE0DB8D44BA735131243F0F2BC8576C48A1A58863FBACC54FBBB700FEE41A`.
- Post-run DB/container absence proof: [m2e-cleanup-20261215T113830Z-0b38f8fd.json](m2e-cleanup-20261215T113830Z-0b38f8fd.json), SHA-256 `E077C90D58023D8F1FD4130A86DBC7E2CE49A86EF193D5833F420A942AA4C664`.
- Source screenshots/PDF samples: `docs/evidence/verification-runs/M2E_RAMANAM/20261215T105826Z-fba31bf9/screenshots/`.
- Actual guest/staff PDF text extraction: [receipt-pdf-text-extraction.txt](receipt-pdf-text-extraction.txt); both source PDFs are one page and were also visually reviewed from their rendered images.
- Selected screenshots and rendered PDF pages are copied into this report's `screenshots/` folder for convenient review; originals remain intact.

## Full foundation regression

- `pnpm verify:m1` manifest: `docs/evidence/verification-runs/M1/20261215T110929Z-815f36c0/manifest.json`.
- Additional runner IDs, test counts, database cleanup, and preserved older resources are in [REGRESSION_RESULTS.md](../REGRESSION_RESULTS.md).

## Evidence integrity

The source-run records are retained at their original paths. This acceptance folder contains an exact copy of the successful probe result and selected image evidence; no secret ownership proofs or application secrets are included.
