# Resource Reconciliation (Before vs After Commit)

| Resource | Before Commit | After Commit | Diff |
|---|---|---|---|
| Protected DB tables | `95` (`ramanam` 39, `dev` 27, `test` 27, `m1a_spike` 2) | `95` | `[]` |
| Protected DB migrations | `10` / `6` / `5` / `1` | `10` / `6` / `5` / `1` | `[]` |
| Public sequences | `0` | `0` | `[]` |
| Test-container DBs | `12` | `12` | `0` |
| Docker containers / volumes / networks | 3 running + 3 exited / `19` / `6` | unchanged | `0` |
| Scratch workspace | absent | absent | `0` |
| `F:\DineFlow` HEAD | `29a261535d981439c787ab9e976a36fe10792052` | `74c0753fde932b77abf9ebde396745a9d883c6dc` | +1 local commit |
| Staged / unstaged tracked | `0` / `28M` | `0` / `0` | clean |
| Historical untracked | `1,118` (`6944461c...`) | `1,118` (`6944461c...`) | `0` |
| Annotated tags | `11` | `11` | `0` |
