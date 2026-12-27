# Source Attribution and Diff Audit

## Candidate resolution

- Branch: `feat/m2f-exceptions-closure`
- Current and tested candidate: `d76dc461f0fe04b995425c45e79cfb48706b9bdd`
- Previous independent source checkpoint: `8dd3d9f237680d616bf07681e9dcc2dda494a7e2`
- Previous independent report: `docs/milestones/M2F_FINAL_CODEX_ACCEPTANCE/`
- Existing verified tags were read and left unchanged. No M2F tag exists or was created.

The reported abbreviated `47c4db5` is the real commit `47c4db5deb920b61cb87afa70256452e203b927c`, which adjusts A10 guest menu/cart locators. The earlier `task-3566` is resolved in the prior independent source audit to `55af4524801f701eb997072fd955bccd89225ce4`, which triggers the genuine background orders GET. No unresolved task identifier was used as source evidence.

## Relevant intervening source/test changes

| Commit | Actual change | Phase 3 disposition |
|---|---|---|
| `294e85dcc67a47de80c7ba679186727b40d1f0b8` | Emits `df:ready` after staff/guest auth and room join; flushes revocation event before delayed disconnect. | The post-auth room join remains vulnerable to revocation while authentication is pending. |
| `5de44512a5dd38099a524470c6a871e1dd4daabe` | Bounded timeouts for M2A/M2B/M2E integration setup and concurrency. | Test-only timeout changes. |
| `29120545ae342d3408cb2f03799709149044ee05` | M2D verifier API/Nginx logs and bounded readiness diagnostics. | Runner diagnostics change; not rerun fully after RT-01. |
| `6e7c29510bc08bfc3f785e8c21fe05f919e537a8` | Waits for disconnect in existing M2D revocation integration assertions. | Targeted current M2D revocation case passes. |
| `28c209a82553459bd31acdaa310730f10fe425e0` | Clears `socket.data`, leaves protected rooms and schedules transport disconnect on revocation. | Established-socket test passes; does not register/cancel in-flight handshakes. |
| `baa3c5b8683a18d740da8bc57138a05740a75f56` | Clears the guest localStorage cart on `guest.revoked`; adds immediate client cleanup. | Browser cart clearing observed; private cache/history coverage remains incomplete. |
| `cbe71c266bd91978d527af975b1ac871c0d97428` | Adds deterministic F01 row-lock orderings, expanded F02 scalar/count snapshot, M2D queued-event sequencing, A10 and 320px E2E checks. | F01/F02 selected test passed; snapshot/event limitations remain. |
| `c9cd61607cc823589e23678118a076088877d663` | Corrects A10 QR lookup. | Browser verifier passes. |
| `47c4db5deb920b61cb87afa70256452e203b927c` | Corrects exact guest menu/cart locator names. | Browser verifier passes. |
| `d76dc461f0fe04b995425c45e79cfb48706b9bdd` | Clicks Service tab and exact Request button in A10. | Browser verifier passes; title still claims navigation/reconnect actions absent from body. |

The larger diff also changes bounded integration timeouts in `auth.int.test.ts`, `m2e.int.test.ts`, and `m2a.int.test.ts`, plus M2D/M2F verifier behavior and the F01/F02/A10 E2E tests. No historical migration SQL, dependency version, or financial policy changed in this path.

## Preserved prior findings

- F03's defined held-GET scenario and conditional broader deferral remain as previously recorded; the relevant business behavior was not changed.
- F04's `WaiterFloorPanel` close/clean reconciliation implementation is unchanged.
- F05's M1A ownership guard and `scripts/verification/harness-lib.mjs` ownership/cleanup mechanism are unchanged.
- No M2G scope was started, no freeze was authorized, no remote operation occurred, and no Git tag changed.
