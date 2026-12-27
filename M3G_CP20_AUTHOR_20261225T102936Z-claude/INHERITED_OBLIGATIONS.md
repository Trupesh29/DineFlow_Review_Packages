# Inherited obligations, unchanged

| Where | What |
|---|---|
| **M3G** | M3-REG-01: full M1, M2 and R04 gates. RAM-UPG-F01 with M3-G-REG-04. Load, response times, polling by phones. M3-MAN-01 on real devices, M3-PH12 included. M3-T12. D-C02 historical reconciliation. C06-F-03 ignored fields |
| **M3H** | No row in the registry; the M3A plan asks for an independent rerun and freeze review |
| **M4** | G05-REQ-11 |
| **Real cutover, CP03-F-03** | Separate approval, stop everything first; schema, constraint and migration checks; Q01: sequence exists, settings, rights, position. CP12-L-01: old pages must be made to go away |
| **Hosting, G03 and hosting G06** | CP12-F-03: other screens need `crypto.randomUUID`. CP12-F-04: secure-only cookies, HTTPS |
| **Any later clean-up** | CP12-L-02: keep request keys of open visits and of unanswered attempts |
| **P4** | C08-F-01, C09-F-01, M3F-N-06 (UTC day in receipt numbers) |
| **Browsers** | Firefox, Safari and tablets: not tested |

Hosting G06 is not the historical G06 on direct claim. Internal milestone, not deployable.

## State after CP20

- Load, response times and polling: measured here. Phones on a real network: CP21.
- MG-08 to MG-23: CP21, NOT_RUN.
- MG-26, MG-27, MG-39, MG-40, NG-10 and NG-17: combined run, NOT_RUN.
- New: M3G-N-13, M3G-N-14 and M3G-N-15.
