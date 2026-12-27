# Resource reconciliation

| Resource | Before CP08 and after the final run |
|---|---|
| Protected databases | 95 tables in 4 databases, identical; 12 older databases identical; read only |
| Real Ramanam database | Still at ten migrations; the new one is not applied |
| Git | HEAD b2ae031, tree, 26 refs, 11 tags unchanged; nothing staged; 1,118 older untracked files unchanged |
| Historical migrations | Ten files unchanged |
| Docker | 6 containers, 19 volumes, 6 networks identical; every server of this run removed |
| M3 packages | 40 packages, 6,463 entries: 6,462 exact, 1 known mismatch (M3C freeze, accepted), 0 missing, 0 duplicate |

## Time (UTC, 2026-12-24)

| Part | From | To |
|---|---|---|
| CP08 | 11:58 | 13:07 |
| CP09 | 13:11 | 13:32 |
| CP10 | 13:33 | 13:47 |
| CP11 | 13:47 | 14:01 |
| Final run | 14:01 | 14:26 |

Free memory was 1.6 to 2.4 GB when measured, partly below the preferred 2 GB. No run was interrupted and no test timed out. Free disk: C 49, D 57, F 46 GB.
