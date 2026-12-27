# Cutover preflight (D5-5)

`scripts/verification/m3/claim-transition-preflight.mjs`. It reads only, in one read-only transaction with time limits, and exits 0 only if everything is in order.

| Check | Refuses when |
|---|---|
| Open visits (kept) | any visit is open or in checkout |
| Waiting orders (new) | any order is still pending |
| Live phones (new) | any unverified or approved phone still has access |
| Migrations (new) | one is missing, unfinished, altered, recorded twice or unknown |
| Database rules (new) | `one_approved_credential_per_session` or one of four other rules is missing, different or not in force |
| Other connections (kept) | anything else is connected |

All problems are named at once. Every error or odd answer is a refusal. No address, user or password is printed.

**A trap found and closed.** One migration file (`20261213140000_m2b…`) has mixed line endings on this computer, and the original Ramanam database was migrated from that very version. Its checksum fits neither form Git produces, so a plain comparison would have refused a correct database. That one checksum is listed explicitly; the content is the same as in Git.

**Proof:** 9 unit tests, and 19 cases with the real command on real disposable databases: 2 ready, 17 refused with the expected reason, database unchanged each time (`evidence/green/preflight-real-final.json`).

**Not done:** the check was not run against any protected database. The cutover itself remains open (CP03-F-03).
