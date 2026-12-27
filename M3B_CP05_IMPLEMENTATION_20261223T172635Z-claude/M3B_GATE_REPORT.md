# M3B gate (D5-9: M3-RES-02, M3-G-RES-01, M3-G-RES-02)

```
M3B_QR_DECODER=<module exporting decode(png)> node scripts/verification/m3/verify-m3b.mjs --out <dir> --repository F:/DineFlow
```

| File in `scripts/verification/m3/` | Role |
|---|---|
| `m3b-registry.mjs` | The 31 frozen tests, each bound to exact checks; how many checks every file must contain |
| `m3b-suites.mjs` | Runs the suites in the run's own database, container, volume and network |
| `m3b-gate.mjs` | Judges the evidence |
| `verify-m3b.mjs` | Order of work, cleanup, verdict |
| `verify-m3b.test.mjs`, `m3b-planted.fixture.mjs` | The planted faults |

**What makes it fail:** a check that is missing, skipped, failed, there twice or not registered; a suite without a result; a result from another run or other source code; source changed during the run; a protected table, container, volume, network, file or ref changed; anything of the run left over. Cleanup happens also after a failure.

## Final run

Run `20261223T184330Z-1247c9d5`, source `403fbd7218ce14b1…` (342 files), exit 0: **326 of 326 checks passed, 31 of 31 requirements proven**, first attempt. Cleaned up: one container, one volume, one network, one database. Verdict and evidence: `evidence/green/gate/`.

An earlier trial run on the nearly finished candidate also passed (`evidence/dev/gate1/`).

## Planted faults, through the same gate

| Fault | Exit | Reason given |
|---|---:|---|
| none | 0 | passes |
| missing test | 1 | MISSING: ran 2 of 3 registered checks |
| skipped test | 1 | SKIPPED: planted check 2 |
| failed test | 1 | FAILED: planted check 2 |
| duplicate | 1 | DUPLICATE: planted check 1 |
| suite without a result | 1 | INCOMPLETE: left no result |
| evidence of another run | 1 | STALE: belongs to run 20260101… |
| evidence of other source code | 1 | STALE: made with other source code |
| leftover resource (C5-ADD-01) | 1 | LEFTOVER: network …-forgotten |

The test also checks that each fault is the **only** reason, and that nothing remains afterwards. By accident there was one more proof: the first version of the runner found no checks at all, and the gate failed.

## Limits
- It is not the M3G controller and does not replace the M1, M2 or load gates.
- The QR decoder is not part of the repository. Without it the gate fails.
- The vulnerability check of the QR library (CP02) needs the network and is not repeated; version, licence, dependencies and lockfile hash are.
- **It can fail at random:** the order-number collision (R04I-C-02) hit about one in five runs of one of its files today.
