# Carried forward, unchanged

| Where | What |
|---|---|
| **M3G** | M3-REG-01, M3-REG-03 with M3-G-REG-04 (RAM-UPG-F01), M3-MAN-01 with PH01 to PH16, M3-T12, widths. By freeze note: load, memory, response times, polling, D-C02, C06-F-03 |
| **M3H** | No registry row. Plan wording: "Independent rerun and freeze review, preferably by Codex. The report states who reviewed and whether they also wrote the code" |
| **M4** | G05-REQ-11 |
| **CP03-F-03, real cutover** | Stop everything first, backup and restore, zero open visits, preflight. **Q01**: the order sequence exists, is set up right, may be used, stands at the right place, also after a restore. The M3D preflight does not notice a dropped sequence |
| **CP12-L-01** | Old staff pages must be reloaded, enforceably |
| **CP12-L-02** | A later cleanup must keep the keys of open visits and unsettled orders |
| **Hosting G03 and the separate G06** | TLS, least rights, sequence state. **CP12-F-03**: payments, ordering and accepting need a secure address. **CP12-F-04**: sign-in in production needs HTTPS |
| **Accepted P4** | C07-F-03, C06-F-04, C06-F-05, C08-F-01, C09-F-01, M3F-N-06, M3F-N-07 |
| **Not tested anywhere** | Firefox, Safari, real tablets |

Putting the sequence into a throw-away database in a test does not approve it for the real one. M3F stays internal and not deployable. Nothing in this list is closed by planning.

## Accepted behaviour M3G must not disturb

- One phone a visit; old ways in are closed; raw release reasons only in audit and on the credential.
- Order numbers from the database sequence, at least six digits, gaps allowed, never reset.
- Receipt numbers: six attempts, no migration.
- POS carts by account, restaurant and visit; unsettled orders are kept; no send with changed content.
- Failed sign-out stays locked, only "try again".
- 89 routes for nine kinds of people.
- Role colours and "No phone yet".

Added by CP19: M3G-N-09 (decision), M3G-N-10 and M3G-N-11 (tests). Nothing above is closed.
