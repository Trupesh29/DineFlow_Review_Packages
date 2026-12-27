# CP02 independent review handoff

Review the uncommitted candidate on Trupesh2. **Do not commit without separate owner authorization.** Do not start CP03.

## Confirm the candidate

| Item | Value |
|---|---|
| Base | `95f8ef713cd042d4f56b2e807b2616c0affb8657` |
| Modified | 11 files |
| New | 5 files, listed with hashes in `SOURCE_CHANGE_MANIFEST.json` |
| Diff SHA-256 (Git Bash: `git diff HEAD \| sha256sum`) | `65297125d2cff4943057fc3c1de3d64ea54fae97b3c9d2b2156d5952362fe797` |

## Prepare, in Git Bash

Work in your own folder. The scripts write into the package that contains them. `W` is a scratch copy, `D` a folder for the decoder.

```bash
P=F:/DineFlow-Review-Packages/<your-package>; W=<scratch>/ws; D=<scratch>/decoder
mkdir -p $P/evidence/private $P/evidence/workflows $W $D
cp -r F:/DineFlow-Review-Packages/M3B_CP02_20261223T115635Z-claude/tools $P/
git -C F:/DineFlow archive HEAD | tar -x -C $W
cd $W && pnpm install --frozen-lockfile
for f in contracts api-client ui; do pnpm --filter @dineflow/$f build; done
pnpm --filter @dineflow/api prisma:generate && pnpm --filter @dineflow/api build
```

## Original code: expect 7 failed, 6 passed

```bash
cp F:/DineFlow/apps/api/src/modules/restaurant/tests/qr-management.int.test.ts $W/apps/api/src/modules/restaurant/tests/
bash $P/tools/int.sh $W $P/evidence/int-original.log src/modules/restaurant/tests/qr-management.int.test.ts
```

## Candidate

```bash
bash $P/tools/sync.sh $W; cd $W && pnpm install --frozen-lockfile
for f in contracts api-client api operations; do pnpm --filter @dineflow/$f build; done
bash $P/tools/int.sh $W $P/evidence/int-full.log          # expect 82 passed
(cd apps/operations && node node_modules/vitest/vitest.mjs run)   # expect 41 passed

cp $P/tools/decode.mjs $D/ && cd $D && npm init -y && npm install --ignore-scripts jsqr@1.4.0 pngjs@7.0.0
node $P/tools/env-up.mjs
DECODER=$D/decode.mjs node $P/tools/qr-e2e.mjs corrected $W/apps/api $W/apps/operations/dist test permanent print rotate states missing reach
X=tests/e2e/m3b/pos-draft-visit.spec.ts
node $P/tools/spec-e2e.mjs candidate $W/apps/api $W/apps/operations/dist path1=$X@path1 path3b=$X@path3b lost=$X@lost
node $P/tools/3-scenario.mjs T1 $W/apps/api $W/apps/operations/dist
node $P/tools/env-down.mjs
```

The first two scripts use `/tmp` briefly and a database on port 5435 that the repository's own runner creates and removes.

## Please challenge

1. Any way to replace a locator while a visit is OPEN or CLOSING, including through table updates.
2. The lock order against opening, closing and cleaning.
3. The address rules: a value that passes but would print a wrong or unsafe address.
4. Whether `GUEST_PUBLIC_ADDRESS_PERMANENT` is the right way to remove the test mark. **This second setting is my design choice**, made to satisfy D-07.
5. Whether the API should require the rotation reason, not only the screen.
6. Labels with very long table or area names.
7. A second decoder, or a real phone, on the exported files.

## Limits

I wrote the code and its tests. Phone scans, paper prints and the full M1 and M2 gates were not run.
