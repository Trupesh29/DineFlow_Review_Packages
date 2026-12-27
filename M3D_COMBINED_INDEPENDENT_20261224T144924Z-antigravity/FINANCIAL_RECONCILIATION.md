# M3D Financial Reconciliation (`M3-FIN-01`)

- **Run:** Fresh independent execution of unmodified `T1`–`T8` on isolated disposable DB clones (`evidence/essential-logs/financial.json`).
- **Result:** **`8/8 PASS`**, `8/8` equal CP03, `8/8` equal CP04, `0` page errors, `0` HTTP 5xx (`1m17s`).
- **Effective payments:** **`256,726` paise**, **`9` receipts**, `0` unsettled liability.
  - `T1`: `CASH 44100` (1 receipt)
  - `T2`: `UPI_EXTERNAL 44100` (1 receipt)
  - `T3`: `CASH 16800` (1 receipt; adjustments `13000 + 28000 + 16000 = 57000`)
  - `T4`: `CASH 13650`, `CARD_EXTERNAL 23100` (`FAILED UPI_EXTERNAL 23100`, 2 receipts)
  - `T5`: `CARD_EXTERNAL 65100` (1 receipt)
  - `T6`: `CASH 16800`, `UPI_EXTERNAL 14176` (2 receipts)
  - `T7`: `CASH 18900` (1 receipt)
  - `T8`: `0` (0 receipts)
- **Totals verified:** Cash `110,250`, UPI `58,276`, Card `88,200` (`110250 + 58276 + 88200 = 256,726`).
