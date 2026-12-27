# Frontend, Responsive, and Receipt Verification

The committed Ramanam M2E browser runner passed as run `20261215T105826Z-fba31bf9`. Its screenshots were preserved in that run's original evidence folder and a small review set was copied into this acceptance folder.

## Product and responsive checks

- Cashier empty-bill blocker state and positive checkout state captured.
- 390px cash validation and 390px external-UPI settlement were executed, not merely resized for screenshots.
- Guest settled receipt/banner persisted after reload.
- Manager landing defaulted to the permitted billing workspace.
- After T1 settlement, the cashier view displayed T2 and T3 still `DRAFT`, outstanding ₹357.00 and collected ₹745.50; the separate connected cashier received the T1 collected-state update without manual reload.
- After T2 settlement, the cashier view displayed T3 payable ₹178.50 and collected ₹924.00. T3 was then settled with `CARD_EXTERNAL`; after reload the runner asserted `Collected (3)`. The independent final DB snapshot confirms ₹1,102.50 collected across the three distinct bills.
- The runner exercised its documented viewport widths and three connected table/method workflows.

Selected captures: [empty bill](screenshots/m2e-empty-bill-state-1440.png), [cross-table state after T1](screenshots/m2e-two-table-isolation-after-t1-1440.png), [cashier state after T2 and before T3](screenshots/m2e-card-payment-after-t2-1440.png), [cash settlement at 390px](screenshots/m2e-cashier-cash-payment-390.png), [guest settled state at 390px](screenshots/m2e-guest-settled-bill-390.png), [Manager landing](screenshots/m2e-manager-landing-1440.png), [guest print layout](screenshots/m2e-guest-receipt-print-390.png), and [staff print layout](screenshots/m2e-staff-receipt-print-1440.png).

## Actual receipt output

Both one-page A4 Chromium PDFs from the fresh verification run were rendered and visually reviewed. See [guest PDF rendering](screenshots/guest-receipt-pdf-render.png) and [staff PDF rendering](screenshots/staff-receipt-pdf-render.png); source PDFs remain in the immutable run evidence directory.

The guest output shows Ramanam, Table T1, receipt number, itemization, subtotal ₹710.00, aggregate 5% demo tax ₹35.50, amount paid ₹745.50, cash tender ₹800.00/change ₹54.50, and the non-fiscal academic disclaimer. It fits one page without clipping. The staff output additionally shows receipt revision #1, separate demo CGST/SGST of ₹17.75 each, cashier identity, and settlement timestamp; it also fits one page. The guest display intentionally aggregates demo tax; the authoritative immutable snapshot retains the revision and separate components. This is not a blocker against the stated financial snapshot requirements.

OS printer hardware is outside this browser/PDF verification. No application source or design tokens were changed.
