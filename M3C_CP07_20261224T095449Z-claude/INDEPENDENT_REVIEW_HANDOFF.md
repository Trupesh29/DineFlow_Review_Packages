# For the combined independent review of M3C (CP06 and CP07)

Everything here is author-verified. Nothing is independently verified.

## Before you start
- **Leave `F:\DineFlow` alone while tests run** and let no other browser or agent work run beside them. `node tools/quiet.mjs <name>` waits for a quiet computer.
- Fresh copy: candidate files, `pnpm install --frozen-lockfile`, `prisma generate`, `pnpm build`, an empty `.verification-cache`.
- `M3B_ROOT=<copy> node tools/env-up.mjs` starts your own database server, `env-down.mjs` removes it. The decoder needs `pngjs` 7.0.0 and `jsqr` 1.4.0 beside it.

## Must be run fresh
| What | Command | Expected |
|---|---|---|
| Privacy, roles, old stored event, rollback, late events, cross-visit, races | `node tools/int-order.mjs <copy> <out> guest-revoked-sync` | 16 of 16 |
| The same on CP06 | overlay the test file on candidate 51971536 | 9 fail, 7 pass |
| Broken variants | `node tools/mutants.mjs <scratch copy> <out>` | all five noticed |
| Two waiter screens, open form, next party | `SUITE=m3c SPEC=staff-sync M3B_ROOT=<copy> DECODER=<decoder> node tools/m3b-e2e.mjs <label> <api> <ops dist> <guest dist> sync snapshot visits` | 3 of 3; on CP06 all fail |
| Retired routes and the fifth way | `node tools/int-order.mjs <copy> <out> retired-admission legacy-first-order` | 18 and 20 |
| Everything | `bash <full path>/tools/verify.sh <copy> <decoder>` | stops at the first failure |

## Carried over from CP06: the bootstrap qualification
`POST /guest/sessions/replacement-request` no longer checks the browser's bootstrap cookie and its token, because that needs the database. You accepted this for the author gate only. **It is not independently verified.** Please prove:
1. The answer is the same 410 whether the cookie is valid, wrong or missing, and reveals nothing about table, visit or phone.
2. Nothing is written, and no database statement is sent.
3. A foreign origin and a malformed body are still refused first, and the limit per address still answers 429.
4. No other route lost a guard: `claim`, `recover` and `initial/reconcile` still refuse a wrong or missing bootstrap.

Starting points: `retired-admission.int.test.ts` ("ask the database nothing", "origin, body and the limit per address"), `guest-claim.int.test.ts` ("forged and incomplete requests").

## Please judge
- G06 wording and the label "Not yet verified" (`FINDINGS_AND_DECISIONS.md`).
- CP06's added scope (order acceptance), which the owner has accepted.
- Old events still contain what staff typed. They are never sent, but whoever reads the database directly can see them.
