# D-17 closure record

**Status: ACCEPTED and closed by the owner on 2026-12-23.**

The controlled upgrade of `dineflow_ramanam` is accepted, with one non-blocking limitation, RAM-UPG-F01.

## Baselines

| Baseline | Tables | Role | Location |
|---|---|---|---|
| R04 | 89 | **Historical. Preserved, never overwritten** | `R04_FINAL_CLAUDE_20261223T082505Z-acceptance\evidence\preflight\after-a13.json` |
| Post-upgrade | 95 | **Authoritative for all M3 verification** | `RAMANAM_ORIGINAL_UPGRADE_20261223T102323Z-claude\POST_UPGRADE_BASELINE.json` |

- `dineflow_ramanam` 39, `dineflow_dev` 27, `dineflow_test` 27, `dineflow_m1a_spike` 2.
- Confirmed again after acceptance by a read-only fingerprint: no difference, 95 tables, 12 historical databases unchanged. Evidence: `evidence/databases-95.json`.
- For later runs, use `tools/db-fingerprint.mjs` with `evidence/databases-95.json` as the reference. It holds the same values in the format the tool reads.

| File | SHA-256 |
|---|---|
| `POST_UPGRADE_BASELINE.json` | `c7a8f211d3d96d954dbae926dd28952340c9562c2ddb101f61c28e1240b41155` |
| Upgrade package `EVIDENCE_INDEX.json` | `94ad620a8eb1c4d6629c41f605fa9971b27d5ca6331e743df6f9e4d776f80041` |

## RAM-UPG-F01: unexplained T3 connection failure

| Item | Value |
|---|---|
| Status | **OPEN. Root cause not established** |
| Class | Non-blocking verification limitation for this upgrade |
| Where | Browser scenario T3, on an isolated copy after the upgrade. The original was not involved |
| Symptom | One request ended with `fetch failed`. The underlying error code was not captured |
| Known | The request is not in the API log. No API error or 5xx. Scenario data was correct up to that point |
| Rejected explanation | An idle-connection limit in the test gateway. Two probes did not reproduce it |
| Repeats | 9 of 9 passed: 3 run together, 6 run with up to four scenarios at once. **This does not resolve the cause** |
| Correction | The upgrade report says six repeats ran "under the load of the failed run". Only two of them (e3, e4) overlapped the permission and financial tests. The report is frozen, so it is corrected here |
| Follow-up | Test M3-G-REG-04 in M3G: repeat T3 under load and record the underlying error |

**Preserved evidence** in `RAMANAM_ORIGINAL_UPGRADE_20261223T102323Z-claude\evidence\workflows`:

| Run | Result | SHA-256 |
|---|---|---|
| `T3-first-run-failed.json` | FAIL | `c27ed3a73dd60b1e11c3c8218398fe21ce9d275c74bc658915b5d6a27cb7744b` |
| `T3d1.json` | PASS | `f6253aadfc55e8d4888e5e25806e922d089836ea7fe2d2f6afea7fd8a1f57d26` |
| `T3d2.json` | PASS | `dd7d8020c724749899f9acf9c902e46b8b96cec120116a5253bfd5acca9c437a` |
| `T3d3.json` | PASS | `4b4e450a274f7efa3d67cf4a2a3cd382329e8619bbda4771fda4faab277a4194` |
| `T3e3.json` | PASS | `f1f416a14c9faa3647118cdc95282d6bbd55a56cecdcb648cf9e07054ff868f0` |
| `T3e4.json` | PASS | `3d6a27a0ee2d5a1463b8cf66dd54148772dbdb2a45b1884ae357aa6fabf9144f` |
| `T3e5.json` | PASS | `9c1eb1ddca6c5212871d87e81fe4921fb4f426bc15445787a35e775ca5c52001` |
| `T3e6.json` | PASS | `0fd7712caf6008895b0bb9efc393064ca2708646b02e4d7d01c7863386250029` |
| `T3e7.json` | PASS | `3607537fd952044f2c3244a5d5a39bc432489ee73064eb73655d145aa1d5dbfd` |
| `T3e8.json` | PASS | `c23e1edf08796c968be7f6b732514c66aa3eedc57e06fb429ff67b1f740c5fc4` |

## Backup limitation

The backup copies on F: and D: are on **the same physical disk** (disk 0, which also holds C:). They protect against mistakes and file damage. They do **not** provide independent protection against disk failure. This stays open until a copy is placed on another device.

## Not authorized

Further database changes, upgrade rehearsals, rollback, source edits, commits, tags, pushes and M3B.
