# Evidence provenance

| Label | Meaning here |
|---|---|
| AUTHOR_VERIFIED | Run by the author on the final candidate, or in CP08 with every input unchanged (`evidence/reuse-cp08.json`: 32 files compared) |
| FRESH_INDEPENDENT | **None.** An author cannot give it |
| NOT_RUN | Full M1 and M2 gates, load, physical phones, real cutover: later milestones |

- Tests that name the shared test server ran on this run's own server (`tools/isolate.cjs`), because the order forbids writing to the shared one. The repository's own guards stayed in force. Without that redirect the same tests use the shared server.
- M3C freeze package: one file differs from its index by four spaces per line, as the owner accepted. The rebuilt original is in the CP08 package.
- `R04_HANDOFF_ENV…`: 7 of 22 entries changed, a living log. `R04_DIAGNOSIS…` and `PUB_R04_PRIVATE_PUSH…`: other index formats, not verified.
