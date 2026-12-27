# Local and Remote Ref Comparison

- **Local Repo Root:** `F:/DineFlow` (`git version 2.53.0.windows.3`)
- **Configured `origin` (redacted):** `https://github.com/Trupesh29/DineFlow.git` *(discrepancy vs prompt target `https://github.com/Trupesh29/DineFlow29`)*.
- **`git ls-remote --symref origin HEAD`:** `ref: refs/heads/main HEAD`, `4847e4e1901eb54d047f73e8db36dd0b60525823 HEAD`.
- **`git ls-remote --heads --tags origin`:** `4847e4e1901eb54d047f73e8db36dd0b60525823 refs/heads/main` (`0` remote tags).
- **Direct check `git ls-remote --symref https://github.com/Trupesh29/DineFlow29.git HEAD`:** `ref: refs/heads/main HEAD`, `4847e4e1901eb54d047f73e8db36dd0b60525823 HEAD` (matches `origin`, consistent with rename redirect).
- **Ancestry (`git merge-base --is-ancestor 4847e4e1... HEAD` = `0`, `git rev-list --left-right --count 4847e4e1...HEAD` = `0 174`):** `origin/main` is a strict ancestor of both `a781987b...` and `HEAD` (`9ce0f7cb...`), with `0` remote-only commits and `174` local commits ahead.

## Local Branches & Annotated Tags
- **Branches:** `feat/m2f-exceptions-closure` (`9ce0f7cb...`, active), `main` (`2e109dcf...`, `[origin/main: ahead 76]`), `codex/github-actions-storage-optimization` (`691bd8a...`), `codex/m2e-final-acceptance` (`1cc3dc3...`), `recovery/m2c-aborted-20261214` (`ff855ed...`).
- **Annotated Tags (10/10 verified):**
  - `m2h-verified`: tag `efbdde4b13ebb8699ee6fcc8092f5e2af6071e35` → peeled `a781987bf0d9f4871066c6e7a63ba2244891cc6d`
  - `m2-verified`: tag `3b1e9732bd0c09e6bdc31850e3adbc61137d2c0d` → peeled `a781987bf0d9f4871066c6e7a63ba2244891cc6d`
  - `m1-foundation-verified` (`fc3d8ec9...` → `6fea9d5e...`), `m2b-verified` (`4c9beb5c...` → `4814721a...`), `m2c-verified` (`d3c10fda...` → `b5f3fd73...`), `m2d-verified` (`258a4bc5...` → `ca21679b...`), `r03-verified` (`fd142c8e...` → `df56bec5...`), `m2e-verified` (`e936ca65...` → `cd5ba1a3...`), `m2f-verified` (`80fb0bbc...` → `90210fbe...`), `m2g-verified` (`c54a7c52...` → `6a4a8da8...`).

## Proposed Explicit Ref Mappings (NO `--all`, NO `--tags`, NO `--force`)
| Source Local Ref / SHA | Destination Ref | Rationale |
| --- | --- | --- |
| `9ce0f7cb9c58f40bed19a528541814d0b3d4ce38` | `refs/heads/feat/m2f-exceptions-closure` | Publishes frozen M2H/M2 docs + accepted app lineage without triggering `main` CI. |
| `refs/tags/m2h-verified` (`efbdde4b...`) | `refs/tags/m2h-verified` | Publishes M2H accepted app checkpoint (`a781987b...`). |
| `refs/tags/m2-verified` (`3b1e9732...`) | `refs/tags/m2-verified` | Publishes consolidated M2 accepted checkpoint (`a781987b...`). |
| Earlier `8` verified tags | Optional explicit push | Eligible (all ancestors of `HEAD`), include only if owner wants full milestone tag history public. |
| `main`, `codex/*`, `recovery/*`, `refs/codex/*` | **WITHHELD** | Do not overwrite `origin/main` (`4847e4e1...`) or push internal/recovery refs. |
