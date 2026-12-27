# Evidence integrity

43 M3 packages, 6,971 indexed files, checked before and after this work with the same result:

| Check | Result |
|---|---|
| Exact SHA-256 | 6,969 |
| Different | 2, both acknowledged by the owner |
| Missing, duplicate, path outside the package | 0, 0, 0 |

The two M3D packages named in the order also match their stated index hashes; so does the freeze package. The hashes are in `evidence/packages-before.json`.

## The two acknowledged files

| | M3C freeze, `RESOURCE_RECONCILIATION.md` | M3D independent, `EXECUTIVE_RESULT.md` |
|---|---|---|
| Indexed | bc7948f1fea80a13dab4de188c33aa7ba2e6fe5e80061be783f0e10263ebd917 | aac250dd5df90c6cedcf5dc1035f2bdd8d74b9c47b5310952eeaa4f91a0f01da |
| Now | 6fd5ac07ac3adebedebb8fb2b5fb6115d0d4725c57e331d145634807f2ff6d38 | fccd3056df4373b7148d91035ad3226166806f64d3624fe8356a38a3118ccc86 |
| Changed (UTC) | 11:29:12, about 6 minutes after sealing | 15:08:40, about 9 minutes after sealing |
| Four spaces removed again, in memory | 9 lines: equals the indexed hash | 29 lines: equals the indexed hash |

Neither file was written to.

## Cause

- **Observed:** the same kind of change twice: four spaces before every non-empty line, one Markdown file each time, minutes after sealing, everything else in the package untouched. The repository has no formatter configuration of its own (no `.editorconfig`, Prettier file or `.vscode`). The user settings of Antigravity and VS Code contain no format-on-save entry. The review folder can be changed by any signed-in user.
- **Inferred:** a whole-file rewrite with indented text, for example when a result is shown as a quoted block, fits better than a formatter, which would not indent only one file this way.
- **Unknown:** the program and the person. A search of editor logs did not finish in time and is not used.

## Prevention (proposed)

1. Mark files read-only as the last step of sealing. This stops accidental saving, not a deliberate change.
2. Compare again right after the final report, not only at sealing.
3. Keep the review folder out of editor workspaces and bulk edits.
4. Stronger, needs the owner: write rights only for one account, or a second copy elsewhere.

No attribute or right of an older package was changed.

## Kept qualifications

`R04_HANDOFF_ENV…` has 7 of 22 changed entries, a living log. `R04_DIAGNOSIS…` and `PUB_R04_PRIVATE_PUSH…` use other index formats and are not verified here. No claim is made that all evidence is intact.
