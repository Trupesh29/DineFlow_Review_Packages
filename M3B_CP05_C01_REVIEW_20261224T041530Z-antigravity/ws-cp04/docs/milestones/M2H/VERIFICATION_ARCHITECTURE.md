# M2H — Verification Architecture & CLI Guide

## Unified Controller

`pnpm verify:m2` executes [scripts/verification/verify-m2.mjs](file:///F:/DineFlow/scripts/verification/verify-m2.mjs), a thin orchestrator over existing repository scripts with zero duplicate test frameworks.

### Supporting Modules (`scripts/verification/m2h/`)

- `requirements-registry.mjs` — validates all 12 domains, origin file references, ID presence, risk levels, and targeted selectors.
- `storage-preflight.mjs` — enforces minimum free-space reserves on `C:` (8 GB), `D:` (5 GB), and `F:` (10 GB) before provisioning.
- `provenance.mjs` — captures Git branch/HEAD/dirty tracked state, lockfile & Prisma schema SHA-256, 8 verified tag targets, exclusive run dir creation, atomic JSON writes, sensitive-data redaction, and reuse validation.
- `resource-audit.mjs` — dual-method PostgreSQL row/content fingerprinting on protected DBs, 120 historical file checksums, Docker container/volume/network/image snapshots, listener checks, and post-run zero-diff reconciliation.
- `finance-verifier.mjs` — independent minor-unit (integer paise) verification of `financial-ledger.json` without importing production billing helpers.
- `m2h-negative-controls.test.mjs` — automated negative controls covering `EI-01`–`EI-12`.

## Supported CLI Profiles

```powershell
# Default acceptance profile (freeze-eligible when clean & PASS)
pnpm verify:m2

# Lightweight smoke profile (NOT freeze-eligible)
pnpm verify:m2 -- --profile smoke

# Targeted domain/requirement profile (NOT freeze-eligible)
pnpm verify:m2 -- --profile targeted --domain verification_integrity

# Full profile (reruns even unaffected historical stages)
pnpm verify:m2 -- --profile full

# Help / dry-run
pnpm verify:m2 -- --help
pnpm verify:m2 -- --dry-run
```

## Negative Controls (`EI-01`–`EI-12`)

Executed in both `targeted` (`30/30 PASS` including `harness-safety.test.mjs` — run `20261220T153819Z-ef5c4123`) and `acceptance` (`17/17 PASS` M2G/M2H suite + `7/7 PASS` dev-config — run `20261220T172029Z-580e7800`):

- `EI-01`: Run-directory collision & unsafe M2 path rejection
- `EI-02`–`EI-04`: Checksum, missing report, malformed manifest, and dirty/changed source reuse rejection
- `EI-05`: Unsafe artifact path traversal & NUL byte rejection
- `EI-06`, `EI-08`, `EI-09`, `EI-11`: Forged ownership proof, reconciliation failure, storage shortage, and tag mismatch fail-closed checks
- `EI-07`: Dual-method fingerprint detects controlled disposable DB content mutation with identical row count
- `EI-10`: Interrupted state preservation (`stage-state.json` durability)
- `EI-12`: Sensitive fixture detection and redaction before report persistence
