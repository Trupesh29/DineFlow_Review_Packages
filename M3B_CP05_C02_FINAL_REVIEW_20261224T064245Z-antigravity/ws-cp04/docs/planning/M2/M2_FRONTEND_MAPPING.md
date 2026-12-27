# DineFlow — M2 Frontend Reference Mapping

**Visual Authority:** `docs/design/frontend-handoff/SCREEN_SPEC.md` + `packages/design-tokens/tokens.css` (`--df-*` tokens)  
**Rule:** Implement functional M2 slices only. Use real backend data; never hardcode counts, orders, prep estimates, or revenue. Every view must handle loading, empty, error, stale-data, unauthorized, and retry states (`G03-states`).

---

## 1. Guest Application (`apps/guest/src/features/`)

| M2 Screen / Feature | Visual Reference IDs | Route / Component Location | M2 Slice Behavior |
| --- | --- | --- | --- |
| **QR Entry & Public Menu** | `A01-menu`, `A02-qr-states` | `/guest/table/:qrId` (`features/menu/`) | Resolves `qrId`; shows restaurant identity, table label, browse-only banner if inactive; category tabs & dish list. |
| **Dish Customization** | `A03-customization` | `DishDetailSheet` (`features/menu/`) | Bottom sheet / modal for required `MenuVariant` and `ModifierOption`s; live price delta; disabled when sold out. |
| **Cart & Quotation** | `A04-cart`, `A09-conflicts` | `CartDrawer` (`features/cart/`) | Zustand browser-local cart; calls `POST /guest/orders/quote` to display subtotal + 5% Demo Tax (`250 bps CGST + 250 bps SGST`); preserves cart on `409 PRICE_CHANGED` / `MENU_ITEM_UNAVAILABLE` with explicit review. |
| **Pending Verification & States** | `A02-qr-states` | `VerificationBanner` (`features/guest-access/`) | Shows short `correlationRef` (e.g., `DF-7K2M`) and own `PENDING` submission only; handles `PROVISIONAL` → `POST /guest/session/promote`, `EXPIRED`, `REVOKED`, and `CLOSED` states; replacement request button if `APPROVED` exists. |
| **Approved Order Tracking** | `A05-orders` | `OrdersTab` (`features/orders/`) | Shows session orders, decision status (`PENDING`/`ACCEPTED`/`REJECTED`), per-line prep/serving status, and `Withdraw` for own `PENDING`. |
| **Service Requests** | `A06-service` | `ServiceTab` (`features/service/`) | `WATER`, `NAPKINS`, `ASSISTANCE`, `BILL` buttons; shows `OPEN`/`ACKNOWLEDGED`/`COMPLETED`/`DISMISSED` status; no duplicate open request. |
| **Consolidated Bill & Receipt** | `A07-bill`, `A08-receipt` | `BillTab`, `ReceiptView` (`features/bill/`) | Shows running/finalized bill with itemized snapshots, adjustments, Demo CGST/SGST, `Request Bill` (`BILL`), and printable non-fiscal `Receipt` when `SETTLED`. |

---

## 2. Operations — Waiter (`apps/operations/src/workspaces/waiter/`)

| M2 Screen / Feature | Visual Reference IDs | M2 Slice Behavior |
| --- | --- | --- |
| **Live Floor & Table Activation** | `B01-tasks-mobile`, `B02-adaptive-desktop`, `B03-floor-mobile`, `B04-activate` | Grid of tables (`AVAILABLE`/`OCCUPIED`/`CLEANING`/`DISABLED`) + `Open Session` modal (`guestCount`, `primaryWaiterId`). |
| **Order Inbox & Physical Verification** | `B05-inbox` | Lists `PENDING` QR orders with `correlationRef` badge; Waiter confirms `correlationRef` matches guest phone and clicks `Verify & Accept` (or `Verify Browser Only` + `Reject` with reason). |
| **Staff POS** | `B06-pos`, `B07-pos-mobile` | Table-locked catalog + cart; submits `POST /staff/sessions/:id/pos-orders` (atomic create-and-accept). |
| **Serving Queue & Pre-Prep Cancel** | `B08-serving`, `B09-session` | Shows `READY` unserved items (`Mark Served`), `QUEUED` line cancel with reason, and session timeline/detail. |
| **Service Requests & Closure/Cleaning** | `B10-assistance`, `B11-close-clean` | Acknowledge/complete/dismiss requests; `Close Session` (`departureConfirmed`, `NO_CHARGE` or `SETTLED`) and `Mark Clean` (`CLEANING` → `AVAILABLE`). |

---

## 3. Operations — Kitchen (`apps/operations/src/workspaces/kitchen/`)

| M2 Screen / Feature | Visual Reference IDs | M2 Slice Behavior |
| --- | --- | --- |
| **Station-Scoped Queue** | `C01-kds`, `C02-ticket-mobile`, `C03-stations` | Displays `QUEUED` and `PREPARING` tasks for assigned station(s) only (no prices); `Start` (`QUEUED`→`PREPARING`) and `Ready` (`PREPARING`→`READY`) touch controls (`--df-control-kitchen: 48px`). |
| **Blocked Prep & Availability** | `C04-coordination`, `C05-availability` | `Report Issue / Block` action (`blockedReason`), `Unblock`, and station item availability toggle (`available` true/false). |

---

## 4. Operations — Cashier (`apps/operations/src/workspaces/cashier/`)

| M2 Screen / Feature | Visual Reference IDs | M2 Slice Behavior |
| --- | --- | --- |
| **Checkout Queue & Bill Inspector** | `D01-cashier-desktop`, `D03-bill-review` | Lists `OPEN` (with `BILL` request), `CLOSING`, `FINALIZED`, `PAYMENT_UNCERTAIN`, and `SETTLED` bills; `Begin Checkout`, `Finalize` (blocks on pending work), `Reopen`. |
| **Manual Settlement & Uncertainty** | `D02-settlement-mobile`, `D07-external-settlement` | `CASH` (`cashTenderMinor` + calculated `changeMinor`), `UPI_EXTERNAL` / `CARD_EXTERNAL` (`externalReference`, `CONFIRMED`/`UNCERTAIN`/`FAILED`), and uncertainty resolution. |
| **Receipt View** | `D04-receipt` | Printable non-fiscal demonstration receipt with `REVERSED` watermark if reversed under G05. |

---

## 5. Operations — Manager / Owner (`apps/operations/src/workspaces/owner/`)

| M2 Screen / Feature | Visual Reference IDs | M2 Slice Behavior |
| --- | --- | --- |
| **Essential Restaurant Config** | `E12-menu-admin`, `E13-tables-admin`, `E14-staff-admin`, `E15-stations-rules`, `E16-settings-audit` | Functional CRUD slices for tables/QR, stations, station assignments (`F-03`), menu items/variants/modifiers, and tax bps settings. *(No full Pulse/analytics/Day Close in M2.)* |
| **Exception Approval & History** | `B09-session`, `D03-bill-review`, `D05-transactions` | Manager actions: post-start prep cancel, served waiver, reopen finalized bill, reverse settlement, unpaid departure closure, historical bill settlement. |
