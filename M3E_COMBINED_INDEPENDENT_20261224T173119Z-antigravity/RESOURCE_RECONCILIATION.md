# Resource Reconciliation (Before vs After)

| Resource | Before | After | Diff |
|---|---|---|---|
| Protected DB tables | `95` (`ramanam` 39, `dev` 27, `test` 27, `m1a_spike` 2) | `95` (`ramanam` 39, `dev` 27, `test` 27, `m1a_spike` 2) | `[]` |
| Protected DB migrations | `10` / `6` / `5` / `1` | `10` / `6` / `5` / `1` | `[]` |
| Public sequences | `0` across all 4 DBs | `0` across all 4 DBs | `[]` |
| Test-container DB count | `12` | `12` | `0` |
| Docker containers | 3 running protected + 3 exited historical | 3 running protected + 3 exited historical | `0` |
| Docker volumes / networks | `19` / `6` | `19` / `6` | `0` |
| Owned disposable PG17 | created `dineflow-m3b-cp05-6af83947-pg` | removed (`remaining: []`) | clean |
| Scratch workspace | created `F:\DineFlow-m3e-ind-scratch` | deleted | clean |
| `F:\DineFlow` HEAD / staged | `04330d63...` / `0` | `04330d63...` / `0` | `0` |
| Live candidate digest | `7bdbaefb...` | `7bdbaefb...` | `unchanged` |

Raw evidence: `evidence/db-before.json`, `evidence/db-after.json`, `evidence/reconciliation-after.json`, `evidence/preflight.json`.
