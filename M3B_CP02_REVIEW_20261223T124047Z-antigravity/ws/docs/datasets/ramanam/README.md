# Ramanam — Authentic South Indian Dataset

> **Approved Product Decision:** Ramanam — Authentic South Indian is DineFlow's single active restaurant dataset across development, demonstrations, and automated verification. The supplied Ramanam menu (`Ramanam_Menu.pdf`) is the authoritative menu dataset. DineFlow's original design system, architecture, functionality, and business policies remain unchanged. Saffron House is retired as an active dataset or regression dependency.

## Documentation Package

- [MENU_EXTRACTION_REPORT.md](./MENU_EXTRACTION_REPORT.md) — Source PDF analysis, page-by-page breakdown, dietary/feature tags, and terms notes.
- [SOURCE_RECONCILIATION.md](./SOURCE_RECONCILIATION.md) — Page-by-page reconciliation of extracted, imported, and unresolved (`M.R.P.`) entries.
- [DATA_MODEL_MAPPING.md](./DATA_MODEL_MAPPING.md) — Mapping to DineFlow's Prisma schema, source-derived vs demonstration operational config, and M.R.P. limitation.
- [DEMONSTRATION_SETUP.md](./DEMONSTRATION_SETUP.md) — Safe dataset selection (`DINEFLOW_DATASET`), demo credentials, and non-destructive dev DB guidance.
- [VERIFICATION_RESULTS.md](./VERIFICATION_RESULTS.md) — Seed idempotency, database integrity, frontend screenshots (390px & 1440px), and full regression results.
