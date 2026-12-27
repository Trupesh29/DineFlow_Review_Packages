# For the independent review

Nothing here is independent acceptance. All runs are the author's.

## Before you start
1. **Do not change files in `F:\DineFlow` shortly before or during a run, and check the CPU.** After each change the open Antigravity IDE starts dozens of git processes for up to a few minutes. The computer was then at 100 % and database round trips took 8 ms instead of 0.5, enough to push checks with a 5-second limit over it. `node tools/quiet.mjs <name>` waits for a quiet computer.
2. **Decoder:** put `tools/decode.mjs` in a folder of its own and install `pngjs@7.0.0` and `jsqr@1.4.0` there. Give its path as `<decoder>`. The repository does not need them.
3. **Fresh copy:** candidate files, `pnpm install --frozen-lockfile`, `prisma generate`, `pnpm build`, and an empty folder `.verification-cache` (two old harness tests expect it).
4. `node tools/env-up.mjs` starts your own PostgreSQL server; `node tools/env-down.mjs` removes it.

## Open points of your last review
| Point | Command | Expected |
|---|---|---|
| Journey | `M3B_ROOT=<copy> DECODER=<decoder> node tools/journey.mjs <name>` | 1 of 1; add `no-address` to see your timeout again |
| m2a | `bash <full path>/tools/m2a-isolation.sh <copy> <out>` and `m2a-controls.sh` | on 0a858fc0: three pairs fail with 409; on this candidate all pass |
| Old versions | `bash <full path>/tools/history.sh <CP04 copy> <pre-C01 copy> <copy> <out>` | 1 of 13, 1 of 13, 13 of 13 |
| C5-IND-01 | `node tools/int-order.mjs <a30c4a6 copy> <out> src/modules/sessions/tests/guest-claim.int.test.ts` | 26 of 28 fail |
| Races | `bash tools/final-int.sh <copy> <scratch copy>`; `node tools/number-repeats.mjs <scratch copy>` | 460, 60 and 260 |
| Everything | `bash <full path>/tools/cycle.sh <copy> <scratch copy> <a30c4a6> <CP04> <pre-C01> <decoder>` | stops at the first unexpected result |

**The missing file in your red run was `apps/api/src/testing/menu-fixture.ts`**, not `guest-admission.ts` (see your `cp04-order-number.log`). The test never imports `guest-admission.ts`. Overlays and hashes: `BASELINE_AND_OVERLAY_MANIFEST.md`.

## Please judge
- The change in `order-number.int.test.ts` (`ASSERTION_PARITY.md`). It goes beyond the m2a file you named and needs your and the owner's agreement.
