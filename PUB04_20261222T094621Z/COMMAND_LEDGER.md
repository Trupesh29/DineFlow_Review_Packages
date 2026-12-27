# Command Ledger

- **Mode:** Read-only audit + single authorized `git remote set-url origin` (`GIT_OPTIONAL_LOCKS=0`). Zero pushes, fetches, commits, tags, DB, or Docker commands.

| UTC Time | Command / Action | Exit | Notes |
| --- | --- | --- | --- |
| `09:46:21Z` | Preflight Git baseline, `remote.origin`, revalidated `8/8`, `64/64`, `17/17` indexes | `0` | All indexes matched byte-for-byte. |
| `09:46:25Z` | `Invoke-RestMethod https://api.github.com/repos/Trupesh29/DineFlow29` + `git ls-remote` | `0` | Confirmed repo ID `1494150094`, `public`, `main`=`4847e4e1...`. |
| `09:46:30Z` | Inventory `421` binary blobs + audit `20` freeze-doc links | `0` | `0` font files; `6` local-only freeze links identified. |
| `09:47Z` | `git remote set-url origin https://github.com/Trupesh29/DineFlow29.git` + verify | `0` | Fetch & push URLs aligned; no `pushurl` override; `ls-remote` OK. |
| `09:47Z` | Extract & inspect 4 representative binaries (`PNG`, `JPG`, `PDF`) + scan `17` `.log`/`1` `.mjs` blobs | `0` | `0` secret hits; synthetic demo data only. |
| `09:49Z` | Post-run Git reconciliation & `EVIDENCE_INDEX.json` verification | `0` | All local refs/tags/files unchanged except `origin` URL. |
