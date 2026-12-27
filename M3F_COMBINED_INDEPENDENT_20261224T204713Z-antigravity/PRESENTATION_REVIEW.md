# CP18 — Role Colours, Contrast & Floor Terminology

## Assessment: PASS (`FRESH_INDEPENDENT`)
- **`roleColours.test.ts`: 12/12 PASS** (`15ms`) — exact Q-01 approved role palette (`KITCHEN #604731`, `CASHIER #244238`, `WAITER #52765c/#d9e1ca`, `OWNER #efdfd2/#292521`, `MANAGER` untouched `#7a2e2e`), shared white/ivory surfaces, status colours separate from role accents, text contrast `>= 4.5:1`, focus/button edge `>= 3:1`, **zero missing `--df-*` tokens** across both apps and `packages/ui`.
- **`role-colours.spec.ts`: 2/2 PASS** (`@at390`, `@at1440`) — real computed pixel contrast with opacity compositing across all 5 roles at both mobile `390px` and desktop `1440px`.
- **`ReleasePhoneForm.test.tsx`: 20/20 PASS** — exact `C06-F-06` floor wording `"No phone yet"` strictly for `NONE` state only.
