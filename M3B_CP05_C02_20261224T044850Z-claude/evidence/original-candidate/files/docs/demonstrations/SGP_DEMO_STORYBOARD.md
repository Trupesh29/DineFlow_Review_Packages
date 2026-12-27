# DineFlow — Sixth-Semester SGP Presentation & Demo Storyboard

**Target Length:** 10–12 minutes (Live Multi-Actor Walkthrough)  
**Active Restaurant:** Ramanam — Authentic South Indian

---

## Act 1 — Restaurant & Floor Readiness (1 min)
- Open **Owner Console** (`/ops/owner`) on desktop (`Owner`). Highlight Ramanam's 16 categories, 106 menu entries, 4 kitchen stations, and 8 tables (`T1`–`T8`).
- Show **Guest scanning `T8`** while `T8` is `AVAILABLE` (unactivated): guest can browse the real menu (`₹` prices) with zero ordering buttons. Show toggling `T8` disabled (`INVALID_QR` / `TABLE_DISABLED`) and re-enabling it cleanly.

## Act 2 — QR Dining, Start Ordering & Waiter Confirmation (2.5 min)
- **Waiter** activates `T1` (`2` guests) on **Live floor** (`/ops/waiter`).
- **Guest** scans `T1` QR (`390px` mobile browser), presses **Start Ordering**, customizes **Fresh Lime Soda** (`Sweet`, ₹80) + **2 × Masala Dosa** (₹170 each) and submits the order, which shows as `PENDING`.
- Highlight control: scanning alone gives no access, a second phone that scans `T1` can only browse and is told to ask the waiter, and nothing reaches the kitchen until **Waiter** clicks **Accept order** in **Order inbox**.

## Act 3 — Multi-Station Kitchen & Live Exceptions (3 min)
- **Waiter POS** submits an order on `T5` spanning all 4 stations (`Masala Dosa`, `Idli Vada`, `Rasam`, `Sweet Lassi`).
- Show **Kitchen Dosa** (`kitchen-dosa@ramanam.demo`) sees *only* the Dosa tab; **Kitchen Primary** (`kitchen@ramanam.demo`) sees Beverages, Idli & Steaming, Main Kitchen.
- Advance dishes (`Start preparing` → `Mark ready`), then trigger a realistic kitchen exception on `T3` (**Report issue** / Block `Malabari Parotta with Kurma`) — demonstrate `Mark ready` is disabled in the UI (`409` enforced on server), **Waiter** cancels pre-prep vs **Manager** cancels post-prep (`POST_PREP_WAIVER`) and waives served item (`SERVED_WAIVER`).

## Act 4 — Cashier Checkout, Uncertainty Recovery & Turnover (3 min)
- **Guest `T1`** requests **Water** (Waiter acknowledges & completes) and requests **Bill** (`CLOSING` blocks new food orders).
- **Cashier** (`/ops/cashier`) demonstrates **Blocking Guard** (`Cannot finalize yet` when stations still pending on `T5`), then finalizes `T1` (`₹441.00`) and records Cash `₹500.00` → **`₹59.00` change** + **non-fiscal itemized receipt**.
- Highlight `T4`: External UPI `UNCERTAIN` → `Mark payment failed` → Manager closes `T4-A` as `UNPAID_EXCEPTION` → Table cleaned and reused by `T4-B` cleanly → Manager later recovers historical `T4-A` (`₹231.00` Card) without leaking data between parties.

## Act 5 — Guest Privacy Flush & Clean Closing Turnover (1.5 min)
- **Waiter** closes `T1` / `T6` settled visits (`Confirm departure` → `CLEANING` → `Mark table clean` → `AVAILABLE`).
- Show revoked Guest A's open tab immediately clears cart, React Query cache, and private receipts, returning old tokens to `401 Unauthorized` while incoming Family B on `T6` sees zero prior-guest records.
