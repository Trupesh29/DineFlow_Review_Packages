# Baselines and overlays

## Starting point
| | Verified |
|---|---|
| HEAD, tree, parent | `d4c46dd…`, `0fe43f0…`, `397f609…` |
| C01 candidate | `0a858fc0…`, 40 modified + 17 added; all 57 files copied to `evidence/original-candidate/` and read back equal |
| Review packages | the newest independent review is `M3B_CP05_C01_REVIEW_20261224T041530Z-antigravity` (322 indexed files). Every M3 package is complete: nothing missing, changed or listed twice. |
| Protected databases | 95 tables, 12 older databases and 10 migrations identical to the end of C01 |

**Two differences from the end of C01, both explained and neither caused by this work.** Docker restarted at 04:11 UTC, before this session and before the review package was made. The three running containers have the same ids, images and volumes but a new start time, and Docker's own `bridge` network has a new id.

**Older packages with findings of their own, unchanged and not part of M3:** `R04_DIAGNOSIS_20261222T141310Z-codex` lists its files by title, not path; `R04_HANDOFF_ENV_20261223T065624Z-claude` was indexed while its logs were still growing (7 files differ); `PUB_R04_PRIVATE_PUSH_20261223T090030Z` has an index in another format; five folders have no index. Details: `evidence/packages-before.json`.

## Old versions rebuilt for the negative controls
Each copy was compared file by file with its frozen source: nothing missing, nothing changed. The only extra files are the ones named here. Hashes: `evidence/red/baselines/*.json`.

| Copy | Source | Overlay |
|---|---|---|
| CP04 | commit d4c46dd | `order-number.int.test.ts`, `testing/menu-fixture.ts`, `testing/guest-admission.ts` |
| pre-C01 CP05 | d4c46dd plus the sealed 54 files, b8d60133 | `order-number.int.test.ts` |
| CP03 base | commit a30c4a6 | `guest-claim.int.test.ts` exactly as frozen in 397f609 |

**Why the support files cannot hide the old fault:** `menu-fixture.ts` only reads the menu and compares it with the seed before the tests. `guest-admission.ts` is not imported by this test; it is there because the work order names it. Neither touches order numbers. The allocator and the changed order services were never copied.
