# M3B CP04 — Twenty-Check Acceptance Matrix

| # | Check | Status | Independent Evidence |
|---:|---|---|---|
| 1 | `M3-I-ACC-08` | **PASS** | `green-standalone.log` (`53/53`) |
| 2 | `Release roles` | **PASS** | `green-standalone.log` |
| 3 | `Release repeated` | **PASS** | `green-standalone.log` |
| 4 | `M3-I-ACC-07` staff half | **PASS** | `green-standalone.log`, `ops-unit.log`, `release-e2e.log` (`@expired`) |
| 5 | `M3-I-ACC-09` | **PASS** | `green-standalone.log` |
| 6 | `Unverified stays refused` | **PASS** | `green-standalone.log` |
| 7 | `M3-S05` | **PASS** | `green-standalone.log`, `int-races-20x.log` (`20×` each) |
| 8 | `M3-I-SYNC-03` | **PASS** | `green-standalone.log`, `int-races-20x.log` (`20×` each) |
| 9 | `Deadline while waiting` | **PASS** | `green-standalone.log`, `int-races-20x.log` (`4` locks × `2` edges × `20×`) |
| 10 | `Two sweeps` | **PASS** | `green-standalone.log`, `int-races-20x.log` (`20×`) |
| 11 | `Reject and withdraw against expiry` | **PASS** | `green-standalone.log`, `int-races-20x.log` (`20×` each) |
| 12 | `M3-T03` | **PASS** | `release-e2e.log` (`@swap`) |
| 13 | `Staff decide after release` | **PASS** | `release-e2e.log` (`@decide`) |
| 14 | `Release form` | **PASS** | `ops-unit.log` (`56/56`, includes `15` `ReleasePhoneForm` tests) |
| 15 | `Widths and keyboard` | **PASS** | `release-e2e.log` (`@keyboard`) |
| 16 | `Reason stays private` | **PASS** | `green-standalone.log` |
| 17 | `Limiter` | **PASS** | `green-standalone.log` |
| 18 | `CP04-ADD-01` | **PASS** | `green-standalone.log` |
| 19 | `CP04-ADD-02` | **PASS** | `ops-unit.log`, `release-e2e.log` (`@stale`) |
| 20 | `Explicit D-H` | **PASS** | `green-standalone.log` |
