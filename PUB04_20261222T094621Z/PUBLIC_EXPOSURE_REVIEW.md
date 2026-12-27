# Public Exposure Review (`PUB-D02`: Public)

## Reachable History & Binary Scan Summary
- **Total Reachable Blobs (`HEAD` + `10` tags):** `2,348` (`60.17 MiB` total; `0` `>=50 MiB`; largest `7.61 MiB` `docs/design/visual-atlas.html`).
- **Text Blobs (`1,926` `<=2 MiB` + `visual-atlas.html`):** `0` real secrets/keys/`.env`; `14` test matches verified synthetic.
- **Binary Blobs (`421`, `35.56 MB`, see `BINARY_REVIEW_INVENTORY.json`):**
  - `319` milestone screenshots (`25.70 MB`) & `62` design handoff screenshots (`5.99 MB`): visually sampled `guest-menu-1440.png` and `owner-menu-1440.png` (synthetic Ramanam demo data & `Aarav Mehta`). *Limitation: `379` remaining PNGs not individually opened.*
  - `20` Ramanam dish photos (`apps/guest/public/images/ramanam/*.jpg`, `0.78 MB`): visually sampled `masala-dosa.jpg` — clean dish photo; owner must confirm IP/redistribution rights for public repo.
  - `17` committed `M2G` `.log` blobs (`2.97 MB`) & `1` `.mjs` probe (`15.6 KB`) with NUL bytes: scanned via UTF-8 regex — **`0` secret hits**.
  - `2` sample receipt PDFs (`0.11 MB`): inspected `m2e-guest-receipt-sample.pdf` — synthetic demo receipt (`Non-fiscal academic demonstration receipt`).
  - **`0` binary font files** in reachable history.

## Disclosures Requiring Explicit `PUB-04E` Owner Acceptance
1. **No `LICENSE` file** in repo root (default copyright applies; confirm team/university public sharing consent).
2. **Author email & local paths:** Reachable commits include author email and `README.md`/`docs/` contain `F:\DineFlow\...` paths.
3. **`20` Ramanam dish `.jpg` assets** in `apps/guest/public/images/ramanam/`.
4. **Already-committed `M2F`/`M2G`/`M2C`/`R03` milestone evidence** (`1,356` files under `docs/milestones/`/`docs/evidence/`) will be public because it is reachable from `HEAD` and tags.
