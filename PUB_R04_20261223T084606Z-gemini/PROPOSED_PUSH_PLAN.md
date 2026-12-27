# Proposed Exact Push Plan (NOT EXECUTED)

> **PRECONDITION:** Do **NOT** execute any command below until **every** item in `OWNER_DECISION_REGISTER.md` is resolved and the owner issues explicit written push authorization.
> **Note:** This plan applies **only** to Option A (original-history publication). If Option B (sanitized fresh history) is selected, **do not push the 11 original tags** without separate review.

## 1. Pre-Push Safety Rules
- **NEVER** use `--all`, `--tags`, `--mirror`, or `--force`.
- **DO NOT** update `refs/heads/main`, open a PR, or merge.
- **DO NOT** enable GitHub Actions or workflows (prior quota reported full; verify current quota in GitHub UI first).
- Unsafe local refs (`refs/codex/turn-diffs/checkpoints/*`, `recovery/m2c-aborted-20261214`) are **excluded** because they reach `Ramanam_Menu.pdf` and extra untracked evidence.

## 2. Explicit Atomic Push Refspecs (Dry-Run First)
Proposed remote feature branch: `refs/heads/fix/r04-h-correction` → `5921e517253c3e2c82c2d374750317702e166df9`.

```powershell
git push --atomic --dry-run origin `
  5921e517253c3e2c82c2d374750317702e166df9:refs/heads/fix/r04-h-correction `
  refs/tags/m1-foundation-verified:refs/tags/m1-foundation-verified `
  refs/tags/m2-verified:refs/tags/m2-verified `
  refs/tags/m2b-verified:refs/tags/m2b-verified `
  refs/tags/m2c-verified:refs/tags/m2c-verified `
  refs/tags/m2d-verified:refs/tags/m2d-verified `
  refs/tags/m2e-verified:refs/tags/m2e-verified `
  refs/tags/m2f-verified:refs/tags/m2f-verified `
  refs/tags/m2g-verified:refs/tags/m2g-verified `
  refs/tags/m2h-verified:refs/tags/m2h-verified `
  refs/tags/r03-verified:refs/tags/r03-verified `
  refs/tags/r04-verified:refs/tags/r04-verified
```

## 3. Exact Tag Object & Peeled Target Table (11 Tags)
| Tag | Tag Object SHA | Peeled Commit SHA |
|---|---|---|
| `m1-foundation-verified` | `fc3d8ec935be64ece8761cc64e2f9cdc8a4fabfd` | `6fea9d5e71eb1c3b348e765544a32836a7f35d9e` |
| `m2-verified` | `3b1e9732bd0c09e6bdc31850e3adbc61137d2c0d` | `a781987bf0d9f4871066c6e7a63ba2244891cc6d` |
| `m2b-verified` | `4c9beb5cbf423d732b9a6f96f1c891fc90574e2c` | `4814721a135a618fd0ff2e1e2066804fd9c5f3fc` |
| `m2c-verified` | `d3c10fda2dfca34792c5943b0791afa5257b67d7` | `b5f3fd73618dd7c5d27e1aee6d29f6cd6d02597c` |
| `m2d-verified` | `258a4bc5ee040c8563b47a33397cd0a6448c7dfe` | `ca21679b778e5d7c023dc20e9fc489c93efd31b9` |
| `m2e-verified` | `e936ca65b629fc736c5519a75da27e45c9bd8c38` | `cd5ba1a3816d53c452b88ef05b960cc1f9656fdb` |
| `m2f-verified` | `80fb0bbc415fcbbd8fcc9614acc2fa53476b97b7` | `90210fbeebe683865931c1b26960edf82fb1b00c` |
| `m2g-verified` | `c54a7c52523b697f254ee0857cc6edc5626b8a10` | `6a4a8da890d3a818154bc6830bd54cfe97249bd4` |
| `m2h-verified` | `efbdde4b13ebb8699ee6fcc8092f5e2af6071e35` | `a781987bf0d9f4871066c6e7a63ba2244891cc6d` |
| `r03-verified` | `fd142c8e89901c9c9c7176a872c463094b043ad0` | `df56bec5a9f49ccd086b772e6ed2e4e7fff35577` |
| `r04-verified` | `87a41dc862ddc4c2804c29ccd2929a2749ab8844` | `469ebadd5271a622ea0c83f8c7517f015b1380f7` |

## 4. Post-Push Read-Only Verification (After Authorized Push Only)
```powershell
git ls-remote --heads --tags origin
```
Confirm `refs/heads/main` remains `4847e4e1901eb54d047f73e8db36dd0b60525823`, `refs/heads/fix/r04-h-correction` equals `5921e517253c3e2c82c2d374750317702e166df9`, and all 11 tag objects match the table above.
