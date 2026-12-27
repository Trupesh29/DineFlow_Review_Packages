# Source-to-Database Reconciliation

| PDF Page | Category | Extracted Entries | Imported Fixed-Price | Imported M.R.P. (`available: false`) | Modifier Groups |
| --- | --- | ---: | ---: | ---: | ---: |
| 6 | Soups | 2 | 2 | 0 | 0 |
| 6 | Starters | 8 | 8 | 0 | 1 (`French Fries`: Masala / Plain) |
| 8 | Traditional Idli | 5 | 5 | 0 | 0 |
| 8 | Rice Cakes | 6 | 6 | 0 | 0 |
| 10–12 | Dosa | 18 | 18 | 0 | 0 |
| 14 | Rava Dosa | 9 | 9 | 0 | 2 (`Onion / Capsicum Rava Dosa`, `Onion / Capsicum Rava Masala Dosa`) |
| 16 | Ayyoo Dosa | 12 | 12 | 0 | 0 |
| 18 | Vada | 3 | 3 | 0 | 0 |
| 18 | Uthappa | 7 | 7 | 0 | 1 (`Double Roast Topping`: 7 choices) |
| 20 | Sadam (Rice) | 6 | 6 | 0 | 1 (`Steamed Rice with Rasam or Sambhar`) |
| 20 | Parotta | 2 | 2 | 0 | 0 |
| 22 | Papadam | 3 | 3 | 0 | 1 (`Fry / Roasted Papad`) |
| 22 | Anna Thoda Extraa | 4 | 4 | 0 | 0 |
| 22 | Dessertam | 4 | 4 | 0 | 0 |
| 24 | Authentic Beverages | 8 | 8 | 0 | 1 (`Bournvita Hot / Cold`) |
| 26 | Ayyoo Beverages | 9 | 7 | 2 | 2 (`Fresh Lime Soda`, `Fresh Fruit Juice`) |
| **Total** | **16 Categories** | **106** | **104** | **2** | **9 Groups (25 Options)** |

## Unresolved / Model-Constrained Entries

- **Page 26 — `Aerated Soft Drinks` & `Bottled Water` (`M.R.P.`):** Neither item has a fixed numeric selling price in `Ramanam_Menu.pdf`. In `menu-items.json`, both carry `"priceType": "MRP"` and `"basePriceMinor": null`. Because `MenuItem.basePriceMinor` is a non-nullable `BigInt` (`CHECK >= 0`), the seed imports them with `basePriceMinor = 0n`, `available = false`, tag `"MRP"`, and description `"Listed at M.R.P. in source menu — owner price configuration required before ordering."` This prevents ₹0 ordering while keeping them visible in Owner Menu Administration.
