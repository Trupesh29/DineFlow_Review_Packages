# Ref and Remote Ledger

- **Before Alignment:** `remote.origin.url = https://github.com/Trupesh29/DineFlow.git` (`fetch` & `push`, no separate `pushurl`).
- **GitHub Public API Verification (`api.github.com/repos/Trupesh29/DineFlow29`):**
  - `id`: `1494150094`, `full_name`: `Trupesh29/DineFlow29`, `private`: `false`, `visibility`: `"public"`, `default_branch`: `"main"`, `owner.login`: `"Trupesh29"`, `clone_url`: `https://github.com/Trupesh29/DineFlow29.git`.
- **Aligned Local Config (`git remote set-url origin https://github.com/Trupesh29/DineFlow29.git`):**
  - `origin` (fetch & push): `https://github.com/Trupesh29/DineFlow29.git` (`git remote get-url --push --all origin` verified).
- **Remote State (`git ls-remote`):** `HEAD` → `refs/heads/main` = `4847e4e1901eb54d047f73e8db36dd0b60525823`, `0` remote tags.
- **Ancestry:** `origin/main` (`4847e4e1...`) is a strict ancestor of `HEAD` (`9ce0f7cb...`) (`0` remote-only commits, `174` ahead).

## Candidate Refs
- **Branch:** `refs/heads/feat/m2f-exceptions-closure` (`9ce0f7cb9c58f40bed19a528541814d0b3d4ce38`)
- **Tags (`10` annotated):**
  - `m2h-verified` (`efbdde4b13ebb8699ee6fcc8092f5e2af6071e35` → `a781987bf0d9f4871066c6e7a63ba2244891cc6d`)
  - `m2-verified` (`3b1e9732bd0c09e6bdc31850e3adbc61137d2c0d` → `a781987bf0d9f4871066c6e7a63ba2244891cc6d`)
  - `m1-foundation-verified` (`fc3d8ec9...` → `6fea9d5e...`), `m2b-verified` (`4c9beb5c...` → `4814721a...`), `m2c-verified` (`d3c10fda...` → `b5f3fd73...`), `m2d-verified` (`258a4bc5...` → `ca21679b...`), `r03-verified` (`fd142c8e...` → `df56bec5...`), `m2e-verified` (`e936ca65...` → `cd5ba1a3...`), `m2f-verified` (`80fb0bbc...` → `90210fbe...`), `m2g-verified` (`c54a7c52...` → `6a4a8da8...`).
- **Withheld:** `main` (`2e109dcf...`), `codex/*`, `recovery/*`, `refs/codex/*`, and remote `origin/main` (`4847e4e1...`) left untouched.
