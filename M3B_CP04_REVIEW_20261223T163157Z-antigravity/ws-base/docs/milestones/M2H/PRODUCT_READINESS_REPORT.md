# M2H — Product Readiness & Responsive/Accessibility Baseline

## Six-Role Operational Readiness (Ramanam — Authentic South Indian)

All six operational experiences passed end-to-end verification inside the fresh acceptance run `20261220T172029Z-580e7800` on `b557f41` (`m2g_concurrent_master` `20261220T182000Z-fd8c8e41`, `m2d_browser`, `m2e_browser`, `m2f_browser`, isolated `T1`–`T8`, and `m2g_responsive_and_a11y` `20261220T182420Z-4b9eb036`):

- **Guest** — QR menu, customization, cart submission, service requests, bill preview, post-revocation privacy flush, settled receipt
- **Waiter** — live floor, table activation, Order inbox (unified `PENDING` cache with sidebar badge), Staff POS, Ready to serve, Service requests, table closure/cleaning
- **Kitchen** — station-scoped queues across Dosa, Idli & Steaming, Main Kitchen, and Beverages; cross-station `403` enforcement; preparation exceptions
- **Cashier** — checkout queue, bill finalization, Cash/UPI/Card settlement, receipt issuance, `403` guard on historical `UNPAID_EXCEPTION` recovery
- **Manager** — waivers, unpaid-departure exception handling, historical `T4-A` recovery (`9th` receipt)
- **Owner** — restaurant/menu configuration, staff management, responsive operations shell

## Responsive & Accessibility Baseline (`24/24 PASS`)

Observed report: [evidence/responsive-qa-results.json](evidence/responsive-qa-results.json) (`20261220T182420Z-4b9eb036`).  
Representative screenshots copied to `evidence/screenshots/` (indexed in [evidence/MACHINE_EVIDENCE_INDEX.json](evidence/MACHINE_EVIDENCE_INDEX.json)):

- Master simulation (`1440px`): `master-cp02-waiter-floor-7occupied-1440.png`, `master-cp04-kitchen-main-multi-table-1440.png`, `master-cp07-cashier-queue-before-t4a-recovery-1440.png`, `master-cp08-manager-recovered-t4a-1440.png`, `master-cp09-final-floor-all-available-1440.png`
- Responsive matrix: `resp-guest-320.png`, `resp-guest-390.png`, `resp-waiter-320.png`, `resp-waiter-1440.png`, `resp-kitchen-1440.png`, `resp-cashier-1440.png`, `resp-owner-390.png`, `resp-owner-1920.png`

Note: Intentional `overflow-x: auto | scroll` strips (e.g., Guest horizontal Ramanam category pills at `320px`) are excluded from clipped-button failures while keeping page-level horizontal overflow (`0`) and non-scroll viewport clipping strict (`ac96c93`).
