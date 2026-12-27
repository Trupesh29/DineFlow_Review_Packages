# Frontend Verification

- **Design System Preserved:** Phase 13A–13H DineFlow palette (`#7A2E2E` Burgundy, `#C66A3D` Terracotta, `#F9F5EF` Ivory, `#292521` Charcoal, `#52765C` Sage, `#F7F5F2` Canvas), Manrope + Playfair Display typography, Ramanam — Authentic South Indian identity.
- **Cashier Command Center (`CashierWorkspace.tsx`, `CashierBillingFeature.tsx`, `ReceiptPrintableCard.tsx`)**:
  - Summary KPIs (`Bill requests`, `Outstanding`, `Collected`), `Checkout queue` & `Transactions` tabs, itemized bill review, blocker banner, `Begin checkout`, `Finalize bill`, `CASH` tender + live change calculator, `UPI_EXTERNAL` & `CARD_EXTERNAL` external verification + confirmation modal, printable receipt.
  - Also accessible in `OwnerWorkspace.tsx` via the `Billing & Checkout` tab (preserving `Tables & QR` as initial tab for Manager `admin:manage` boundary).
- **Guest Bill & Receipt (`GuestBillView.tsx`, `GuestTablePage.tsx`)**:
  - Dedicated `Bill` tab displaying itemized orders, subtotal, Demo CGST/SGST (`2.5%` + `2.5%`), total payable, `Request bill` action, finalized state banner, and printable non-fiscal demonstration receipt.
- **Responsive Viewports Verified (`verify:m2e:ramanam`)**:
  - Desktop `1440x900` and mobile `390x844` screenshots captured in `docs/milestones/M2E/screenshots/`, plus 7-viewport overflow check (`320`, `375`, `390`, `768`, `1024`, `1280`, `1440`) with `0` horizontal overflow.
