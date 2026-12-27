# Manual Product Walkthrough

> **Historical pre-continuation snapshot.** The dated live walkthrough, role results, persistent Ramanam read-only checks, and explicit remaining gaps are in [10_CONTINUATION_RESULTS.md](10_CONTINUATION_RESULTS.md). The action-level status matrix is in [01_IMPLEMENTED_FEATURE_MATRIX.md](01_IMPLEMENTED_FEATURE_MATRIX.md).

## Continuation observations (2026-12-14)

- A dedicated review stack remained available through actual guest, waiter, kitchen, owner, manager, and cashier browser interactions. All writes were limited to its owned disposable Ramanam DB.
- T1 completed the accepted-order → station preparation → serving → WATER complete → BILL outstanding workflow. Pre-cleanup DB totals were 3 orders, 4 lines/tasks, 4 served tasks, 4 bill items, 1 draft bill, 71000 + 1775 + 1775 = 74550 paise, and a CLOSING session.
- T2 was operated in a separate guest browser and remained isolated: its Masala Dosa was accepted, prepared at Dosa, served, and its WATER completed while T1's BILL stayed open. Separate-bill totals and checkout isolation were not checked.
- Owner controls actually exercised were price edit/restore, availability toggle/restore, PRICE_REQUIRED guard, area/table creation and capacity update, QR rotation/old-QR rejection/disable, station assignment remove/restore, and read-only settings/audit. New category/dish and modifiers/variants remain unverified.
- Cashier and manager signed in. Manager configuration was denied by `admin:manage`; cashier showed a shell without queue rows/actions. Settlement/receipt implementation remains deferred by scope.
- The final persistent-Ramanam browser pass used only GETs: public root readiness, real T1 QR/menu, staff login page, and unauthenticated owner-route redirect. No persistent session was created.

## Environment distinction

Normal local environment: Docker `dineflow-postgres-dev` and `dineflow-postgres-test` healthy; M1A DB also healthy. API :3000, guest :5175, operations :5174 and proxy :8080 were not listening. No root `.env`. Do not confuse this with disposable review stacks.

Persistent DB inspection was read-only. Ramanam slug/name matched `ramanam` / `Ramanam`; migration count was 6/7. `dineflow_dev` had 5 applied migrations. Neither DB was changed.

## Direct browser inspection

On the run-owned disposable M2D stack, opened `http://127.0.0.1:8080/` and followed the sample QR link. Public root displayed “Every table. Every order. One flow.” and clearly disclosed that full landing is deferred to P2. Sample QR route identified the foundation shell and required a real QR. The runner stopped the stack before `/ops/login` could be manually inspected; visible login and authenticated-role walkthrough therefore remains **NOT VERIFIED**.

## Automated real-browser product workflows

- M2A–M2C run `20261214T120322Z-07cd97e2`: owner config persisted across reload; waiter opened a table; guest browsed the active menu and invalid QR was rejected; guest initial order was verified/promoted; additional ordering and waiter POS were exercised; rejected/withdrawn paths and separate guest browser isolation passed. Evidence directory: `docs/evidence/verification-runs/M2_BROWSER/20261214T120322Z-07cd97e2/`.
- M2D run `20261214T120404Z-cd36e675`: kitchen station preparation, waiter serving, guest tracking, WATER request, BILL → CLOSING, BILL UI restrictions and responsive assertions passed. Persisted ₹745.50 proof is in its run manifest.

These Playwright scenarios are actual browser executions, but not a complete manual review of every route, role, negative path, performance profile or multi-table operational situation. Cashier settlement is not implemented in the frozen scope.
