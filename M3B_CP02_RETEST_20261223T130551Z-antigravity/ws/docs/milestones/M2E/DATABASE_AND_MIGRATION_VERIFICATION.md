# Database & Migration Verification

- **Migration:** `apps/api/prisma/migrations/20261215000000_m2e_billing_revisions_payments_receipts/migration.sql`
- **Historical Migrations:** Untouched; `verify-m2b-upgrade.mjs` confirmed historical SHA-256 checksums for M1B, M1C, and M2A remain unchanged while upgrading cleanly through M2E (`ALL_UPGRADE_AND_CONSTRAINT_CHECKS_PASSED`).

## Schema & Constraints Added

- Enums: `BillRevisionStatus` (`CURRENT`, `SUPERSEDED`), `PaymentStatus` (`EFFECTIVE`, `UNCERTAIN`, `REVERSED`), `PaymentMethod` (`CASH`, `UPI_EXTERNAL`, `CARD_EXTERNAL`), `ReceiptStatus` (`ISSUED`, `VOID`).
- Tables: `bill_revisions`, `payments`, `receipts`, plus `bills.current_revision_id` FK.
- Partial Unique Indexes:
  - `bill_revisions_one_current_per_bill` (`WHERE status = 'CURRENT'`)
  - `payments_one_effective_per_bill` (`WHERE status = 'EFFECTIVE'`)
  - `payments_one_uncertain_per_bill` (`WHERE status = 'UNCERTAIN'`)
- SQL `CHECK` Constraints:
  - Non-negative amounts on `bill_revisions`, `payments` (`amount_minor > 0`), and `CASH` tender/change invariants (`payments_cash_tender_invariant`).
- Verified directly against PostgreSQL 17 in `m2e.int.test.ts` (duplicate `CURRENT` revision, duplicate `EFFECTIVE` payment, and invalid `CASH` tender rejected at DB level).
