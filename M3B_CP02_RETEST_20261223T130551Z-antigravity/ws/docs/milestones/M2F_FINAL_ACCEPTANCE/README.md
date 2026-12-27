# M2F final independent acceptance

The verdict is **M2F CONDITIONAL**. See [the closure report](M2F_FINAL_CLOSURE_REPORT.md) and [finding matrix](FINDINGS_CLOSURE_MATRIX.md).

This review preserves the original audit and correction evidence. The `probes/` scripts use run-owned disposable PostgreSQL databases. Browser runners also own their proxy containers. Run them from the repository root with authorized Docker access after `pnpm build`.

The audit browser runner's PASS means the probe executed successfully. Its observations can still demonstrate a product defect. Run the committed `pnpm verify:m2f:ramanam` for the product acceptance verdict.

See [resource and cleanup verification](RESOURCE_AND_CLEANUP.md), [regression results](REGRESSION_RESULTS.md), and the saved manifests and observations in evidence/.

The archived probes now require M2F_PROBE_DATABASE_PASSWORD and DEMO_STAFF_PASSWORD in the environment. These replace local test credentials used at execution time. Only credential configuration was changed after execution. Do not point probes at a persistent database.

Text evidence has normalized line endings and trailing whitespace for local Git review. PNG files retain their original bytes.
