# Payment & Receipt Verification

## Mandatory Ramanam Settlement Proof (`verify:m2e:ramanam` run `20261214T190502Z-ab65960a`)

- **Table T1 (`CASH`)**:
  - Orders: `2 x Masala Dosa` (`₹340`) + `1 x Fresh Lime Soda (Sweet)` (`₹80`) + POS `1 x South Indian Filter Coffee` (`₹80`) + Guest `1 x Thatte Idli` (`₹210`) = Subtotal `₹710.00` (`71000` paise).
  - Tax: CGST `2.5%` = `₹17.75` (`1775` paise), SGST `2.5%` = `₹17.75` (`1775` paise).
  - Total Payable: `₹745.50` (`74550` paise).
  - Cash Tender: `₹800.00` (`80000` paise) -> Change Due: `₹54.50` (`5450` paise).
  - DB Proof: `billStatus: "SETTLED"`, `sessionStatus: "CLOSING"`, `tableStatus: "OCCUPIED"`, `billReqStatus: "COMPLETED"`.
- **Table T2 (`UPI_EXTERNAL`) — Two-Table Isolation**:
  - Order: `1 x Masala Dosa` (`₹170`) = Subtotal `₹170.00` (`17000` paise), CGST `₹4.25` (`425`), SGST `₹4.25` (`425`), Total `₹178.50` (`17850` paise).
  - T2 remained `DRAFT` while T1 settled, then settled via `UPI_EXTERNAL`.
  - Combined `T1 + T2` effective collection: `₹924.00` (`92400` paise).
- **Table T3 (`CARD_EXTERNAL`)**:
  - Settled `₹178.50` via `CARD_EXTERNAL`.
- **Overall DB Proof**: `settled_bills: 3`, `current_revisions: 3`, `effective_payments: 3`, `receipts: 3`, `closed_sessions: 0`, `occupied_tables: 3`.
