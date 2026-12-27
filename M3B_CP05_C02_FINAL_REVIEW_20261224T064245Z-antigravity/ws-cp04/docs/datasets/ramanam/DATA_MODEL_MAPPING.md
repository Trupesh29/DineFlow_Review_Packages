# Data Model Mapping & Operational Distinction

## 1. Source-Derived Entities (from `Ramanam_Menu.pdf`)

- **`Restaurant`**: `name: "Ramanam — Authentic South Indian"`, `slug: "ramanam"`, `currency: "INR"`, `timezone: "Asia/Kolkata"`.
- **`MenuCategory`**: 16 categories preserving original PDF ordering (`sortOrder` 1–16).
- **`MenuItem`**: 106 dishes with exact names, descriptions, integer-paise prices (`INR * 100`), and source-derived `dietaryTags` (`Veg`, `Jain`, `Spicy`, `Chef Special`, `Sharing`, `Combination`, `MRP`).
- **`ModifierGroup` / `ModifierOption`**: Created strictly where the PDF states explicit selectable choices (`French Fries`, `Onion / Capsicum Rava Dosa`, `Onion / Capsicum Rava Masala Dosa`, `Double Roast Topping`, `Steamed Rice with Rasam or Sambhar`, `Fry / Roasted Papad`, `Bournvita Hot / Cold`, `Fresh Lime Soda`, `Fresh Fruit Juice`).
- **`Anna Thoda Extraa` (p.22)**: `Butter` (₹25), `Cheese` (₹40), `Ghee` (₹50), `Raita` (₹60) are imported as standalone items in the `Anna Thoda Extraa` category rather than speculatively attached to every dish.

## 2. Demonstration Operational Configuration (NOT source facts)

`apps/api/prisma/seed-data/ramanam/operational-config.json` defines DineFlow demonstration settings:
- **Kitchen Stations:** `Dosa`, `Idli & Steaming`, `Main Kitchen`, `Beverages` (logical South Indian demonstration routing).
- **Dining Areas & Tables:** `Main Hall` (`T1`–`T5`), `Courtyard` (`T6`–`T8`) with generated opaque `qrIdentifier` values.
- **Demonstration Staff:** `waiter@ramanam.demo`, `kitchen@ramanam.demo`, `cashier@ramanam.demo`, `manager@ramanam.demo`, `owner@ramanam.demo`.
- **Demonstration Tax Policy (G04):** `demoCgstBps: 250`, `demoSgstBps: 250`.

## 3. Model Limitations

- **`M.R.P.` items:** `MenuItem.basePriceMinor` requires a non-null integer `BigInt`. `M.R.P.` items are imported with `available: false` and `basePriceMinor: 0` until configured by an owner.
- **Imagery:** Dish photos in the PDF are illustrative divider collages; no unverified per-dish images are attached (`imageUrl: null`).
