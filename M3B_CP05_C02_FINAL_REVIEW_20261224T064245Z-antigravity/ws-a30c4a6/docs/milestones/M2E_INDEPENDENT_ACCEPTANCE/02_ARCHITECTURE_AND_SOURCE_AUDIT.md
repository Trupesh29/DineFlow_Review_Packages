# Architecture and Source Audit

## Scope

Reviewed the M2E billing API module, cashier billing feature, guest bill/receipt page, owner/manager workspace composition, schema migration, integration test and verification runners at f13b6096d35b9bb5b7006e71af72cd7b90066536.

## Findings

- Billing is implemented as a domain module under apps/api/src/modules/billing. It owns its service, controllers, calculator, module wiring, and M2E tests.
- The API keeps billing logic behind server-side service methods and transaction boundaries. Guest bill and receipt reads use separate guest-facing routes.
- Operations UI keeps cashier billing in the cashier-billing feature and composes it into the owner/manager workspace. No extra package or state-management dependency was introduced for M2E.
- The database migration is additive and named 20261215000000_m2e_billing_revisions_payments_receipts. Historical migration SQL was not changed; the upgrade verification applied all eight migrations successfully.
- Focused inspection did not demonstrate a new circular dependency or cross-restaurant access path.
- The OwnerWorkspace default state is tables for every user. For a manager without admin:manage, that selection renders an Owner-only configuration message even though billing:read is present and Billing & Checkout is available in navigation. The browser probe reproduced this at OwnerWorkspace.tsx:24, 53–67.
- The API permission model has billing:settle, not a distinct billing:finalize permission. Some M2E verification prose calls the permission billing:finalize. This is documentation drift, not a server authorization bypass.

## Assessment

The domain boundary and server-authoritative workflow are intact. The manager landing state and the M2E lifecycle edge case are user-facing acceptance issues; they do not require architectural expansion.
