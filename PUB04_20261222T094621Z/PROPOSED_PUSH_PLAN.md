# Proposed Atomic Push Plan (TEXT ONLY — NOT EXECUTED)

> **Do NOT execute until `PUB-04D` independent review and explicit `PUB-04E` owner authorization.**

## 1. Pre-Push Checks (at `PUB-05` start)
- Confirm `git ls-remote --symref origin HEAD` still shows `refs/heads/main` at `4847e4e1901eb54d047f73e8db36dd0b60525823` and `0` conflicting tags.
- Confirm local `HEAD` = `9ce0f7cb9c58f40bed19a528541814d0b3d4ce38`, `HEAD^` = `a781987bf0d9f4871066c6e7a63ba2244891cc6d`, `0` staged/tracked diffs.

## 2. Exact Proposed Atomic Push Command (1 Branch + 10 Annotated Tags)
Remote `main` (`4847e4e1...`) remains untouched. No `--all`, `--tags`, `--mirror`, or `--force`.

```powershell
git push --atomic origin `
  9ce0f7cb9c58f40bed19a528541814d0b3d4ce38:refs/heads/feat/m2f-exceptions-closure `
  refs/tags/m1-foundation-verified:refs/tags/m1-foundation-verified `
  refs/tags/m2b-verified:refs/tags/m2b-verified `
  refs/tags/m2c-verified:refs/tags/m2c-verified `
  refs/tags/m2d-verified:refs/tags/m2d-verified `
  refs/tags/r03-verified:refs/tags/r03-verified `
  refs/tags/m2e-verified:refs/tags/m2e-verified `
  refs/tags/m2f-verified:refs/tags/m2f-verified `
  refs/tags/m2g-verified:refs/tags/m2g-verified `
  refs/tags/m2h-verified:refs/tags/m2h-verified `
  refs/tags/m2-verified:refs/tags/m2-verified
```

## 3. Post-Push Verification Plan (`PUB-06`)
- Run `git ls-remote --heads --tags origin` and verify exact branch SHA `9ce0f7cb...`, all `10` tag object SHAs + peeled commit SHAs (`m2h-verified` & `m2-verified` peeling to `a781987b...`), and `refs/heads/main` still at `4847e4e1...`.
