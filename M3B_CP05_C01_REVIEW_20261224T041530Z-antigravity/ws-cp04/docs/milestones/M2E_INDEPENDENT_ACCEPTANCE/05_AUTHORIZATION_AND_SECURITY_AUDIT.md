# Authorization and Security Audit

## Runtime authorization

Focused integration coverage confirmed:

- Anonymous operations billing requests are rejected.
- Waiter and kitchen identities cannot read cashier billing.
- Valid cashier/manager authorization can use billing operations; the manager settlement path succeeds.
- Cross-restaurant bill access is not found.
- Guest bill/receipt endpoints require an approved current guest session; provisional and revoked guest sessions are denied.
- CSRF/origin and monetary input rejection cases are exercised in the M2E integration suite.

The runtime permission used for beginning checkout, finalization and settlement is billing:settle. The permission constants and role matrix are authoritative; no separate billing:finalize permission is present. The Owner workspace gates Billing & Checkout navigation on billing:read and does not give the manager admin:manage.

## Manager workspace

An independent browser probe logged in as Ananya Patel, MANAGER, on Ramanam. The Billing & Checkout navigation was visible. The default active tab was Tables & QR, which rendered the Owner-only admin:manage message. This is a navigation/landing issue, not an authorization bypass: configuration queries are disabled without admin:manage and billing remains selectable.

## Evidence accuracy

Some M2E implementation/verification prose refers to billing:finalize. That mismatches the runtime permission billing:settle and should be corrected for audit clarity. The M2E database report also contains payment/receipt enum drift; see M2E-F03. Runtime behavior was validated independently.
