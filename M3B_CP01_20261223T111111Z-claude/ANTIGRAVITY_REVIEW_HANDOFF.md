# CP01 independent review handoff

Review the uncommitted candidate on Trupesh2. **Do not commit without separate owner authorization.** Do not start CP02.

## Confirm the candidate

| Item | Value |
|---|---|
| Base | `6f15076bfbf62ee243dd88793ddfbe07f1de7569` |
| Tracked change | `apps/operations/src/features/waiter-pos/WaiterPosPanel.tsx` only |
| New files | `WaiterPosPanel.draftVisit.test.tsx` beside it, and `tests/e2e/m3b/pos-draft-visit.spec.ts` |
| Diff SHA-256 (Git Bash: `git diff HEAD \| sha256sum`) | `ed6871f4c993d911ac12429b997bd2a050833c4500ab2f9f83e8c5b1addb4942` |
| New file hashes | `SOURCE_CHANGE_MANIFEST.json` |

## Repeat the component tests

```powershell
cd F:\DineFlow\apps\operations; node node_modules/vitest/vitest.mjs run --cache=false src/features/waiter-pos
```

Expected: 26 passed. For the original source, use the command in [FAILING_REPRODUCTION.md](FAILING_REPRODUCTION.md): 17 failed, 9 passed.

## Repeat the browser tests

1. Copy `tools` into your own new package folder. The scripts write into the folder that contains them.
2. Build the candidate **outside** the repository:

```powershell
cd F:\DineFlow\apps\operations; node node_modules/vite/bin/vite.js build --outDir <your-folder>\ops-corrected --emptyOutDir
```

3. From the copied folder, in Git Bash:

```bash
node tools/env-up.mjs
SERIAL=1 node tools/e2e.mjs corrected <your-folder>/ops-corrected path1 path2 path3 path3b stale lost discard access widths
SERIAL=1 node tools/e2e.mjs original F:/DineFlow/apps/operations/dist path1 path2 path3 path3b
node tools/env-down.mjs
```

Expected: 9 pass on the candidate; 4 fail on the original with an order at the wrong visit. Close heavy programs first: at 100% CPU the tests reach their 30 s limit.

## Please challenge

1. Any way a filled order can still reach another visit, including two quick floor changes.
2. The check at sending. It uses the floor the browser last received; the server decides the rest.
3. The pin while an order is unanswered: can staff get stuck? They can choose another table once the dishes are discarded.
4. Whether the guard on late answers goes beyond CP01. It prevents a wrong change to another visit's order.
5. Whether any existing behaviour changed that is not listed in the [report](CP01_IMPLEMENTATION_REPORT.md).
6. The proposed P3 for undimmed disabled buttons.

## Limits

I wrote both the correction and its tests. The full M1 and M2 gates were not run. RAM-UPG-F01 stays open.
