# CP02 correction: independent retest handoff

**Do not commit without separate owner authorization.** Do not start CP03.

## Confirm

| Item | Value |
|---|---|
| Base | `95f8ef713cd042d4f56b2e807b2616c0affb8657` |
| Tracked diff (`git diff HEAD \| sha256sum`) | `65297125d2cff4943057fc3c1de3d64ea54fae97b3c9d2b2156d5952362fe797`, unchanged |
| Only changed file | `apps/api/src/modules/restaurant/tests/qr-management.int.test.ts` |
| Its new SHA-256 | `51376981f6ad16f597003ff503be557f58d3c20941bdc98fab4326966dc6c97f` |
| Other 15 candidate files | Unchanged; hashes in `SOURCE_CHANGE_MANIFEST.json` |

## Prepare, in Git Bash

```bash
P=F:/DineFlow-Review-Packages/<your-package>; W=<scratch>/ws; T=src/modules/restaurant/tests/qr-management.int.test.ts
mkdir -p $P/evidence/runs $P/evidence/private $W; cp -r F:/DineFlow-Review-Packages/M3B_CP02_CORRECTION_20261223T125128Z-claude/tools $P/
git -C F:/DineFlow archive HEAD | tar -x -C $W; cd $W && pnpm install --frozen-lockfile
for f in contracts api-client; do pnpm --filter @dineflow/$f build; done; pnpm --filter @dineflow/api prisma:generate
```

## Original service: expect 8 failed, 8 passed

```bash
cp F:/DineFlow/apps/api/$T $W/apps/api/$T
bash $P/tools/int.sh $W $P/evidence/int-original.log $T
```

## Candidate

```bash
bash $P/tools/sync.sh $W; cd $W && pnpm install --frozen-lockfile
for f in contracts api-client; do pnpm --filter @dineflow/$f build; done
bash $P/tools/repeat.sh $W $P/evidence/runs 10 2     # 10 runs, 2 at a time: expect 16 passed in each
bash $P/tools/int.sh $W $P/evidence/int-full.log      # expect 85 passed
```

To see the old failure on demand, copy `tools/race-probe.int.test.ts` into the same tests folder of `$W` and run it with `int.sh`. Expect 1 failed. Remove it afterwards.

## Please challenge

1. Any real change by a rotation that the comparison would now miss.
2. Whether each of the 8 ignored columns is written only by the dispatcher once the row exists.
3. The two small label observations: accept as P3, or correct before the commit?

I ran these steps during the work, but not this exact list from start to finish.
