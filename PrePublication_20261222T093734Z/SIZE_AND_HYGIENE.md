# Repository Size, LFS, and Hygiene Review

- **Total Reachable Unique Blobs (`HEAD` + `10` tags):** `2,348` blobs, **`63,094,004` bytes (`60.17 MiB`)** (`git count-objects`: `1` pack `51.38 MiB` + `6.67 MiB` loose, `0` garbage).
- **Files `>= 50 MiB` (GitHub warning) or `>= 100 MiB` (GitHub block):** **`0`**.
- **Largest Reachable Blob:** `docs/design/visual-atlas.html` (`7,983,602` bytes / `7.61 MiB`, sha `9f80698422881891aa6addb017c895d4d299b72d`). Next largest are committed M2C/R03 PNG screenshots (`0.71–0.96 MiB`) and M2F/M2G logs (`0.32–0.66 MiB`).
- **Git LFS:** `git-lfs/3.7.1` installed on host, **`NO_GITATTRIBUTES`**, `0` LFS pointers or objects in repository. No LFS required.
- **`.gitignore` & Tracked Hygiene:**
  - `.gitignore` excludes `node_modules/`, `dist/`, `build/`, `*.tsbuildinfo`, `apps/api/src/generated/`, `.env`, `.env.local`, `.env.*.local`, `test-results/`, `playwright-report/`, `coverage/`, `tools/ai-skills/*.zip`, `.verification-cache/`, `docs/evidence/verification-runs/`.
  - `git ls-files` confirms `0` `node_modules/`, `dist/`, `build/`, `.env`, `.pem`, `.key`, or `.zip` files are tracked.
  - **Untracked owner/evidence items (`1,118` entries):** Excluded from push unless separately staged. Includes `docs/milestones/M2H` (`906`), `R03_INTEGRATED_REVIEW` (`82`), `M2H_INDEPENDENT_ACCEPTANCE` (`58`), `M2F_RT01_INDEPENDENT_ACCEPTANCE` (`36`), `M2G_INDEPENDENT_ACCEPTANCE` (`31`), `docs/evidence/diagnostic-runs` (`3`), `M2F_INDEPENDENT_ACCEPTANCE` (`1`), and `Ramanam_Menu.pdf` (`1`, `9.79 MiB`).
