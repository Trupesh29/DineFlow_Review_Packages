# Resource Reconciliation (Before vs After Commit)

| Resource | Before Commit | After Commit | Diff |
|---|---|---|---|
| Protected DB tables | `95` (`ramanam` 39, `dev` 27, `test` 27, `m1a_spike` 2) | `95` (`ramanam` 39, `dev` 27, `test` 27, `m1a_spike` 2) | `[]` |
| Protected DB migrations | `10` / `6` / `5` / `1` | `10` / `6` / `5` / `1` | `[]` |
| Public sequences | `0` | `0` | `[]` |
| Test-container DBs | `12` | `12` | `0` |
| Docker containers / volumes / networks | 3 running + 3 exited / `19` / `6` | 3 running + 3 exited / `19` / `6` | `0` |
| Scratch workspace | absent | absent | `0` |
| `F:\DineFlow` HEAD | `04330d63f816b9db25a640db4afb5faef3447f8b` | `29a261535d981439c787ab9e976a36fe10792052` | +1 local commit |
| Staged / unstaged tracked | `0` / `10M` | `0` / `0` | clean |
| Historical untracked | `1,118` (`6944461c...`) | `1,118` (`6944461c...`) | `0` |
| Annotated tags | `11` | `11` | `0` |
