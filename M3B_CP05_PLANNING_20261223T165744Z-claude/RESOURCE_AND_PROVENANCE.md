# Baseline, resources and provenance

## Identical before and after

| Item | Value |
|---|---|
| Branch / HEAD | `Trupesh2` / `d4c46dd31eadd984859d4cf5938c61ce4b09edf3` |
| Tree / parent | `0fe43f00b7d94b92fa05879f87a01b89659bd9c2` / `397f6091f7710143020a668afdac48d2c8800f4c` |
| Tracked changes / staged | 0 / 0 |
| Tags / refs | 11 / 26, same objects |
| Untracked paths | 1,118, hash `6944461c0855610e5806decabffce10fa41881d30da9f612da4967bbb6fa28f2` |
| Containers | dev, test and m1a databases running; r04env, r04k and local-proxy stopped |
| Volumes / networks | 19 / 6 |

Raw output: `evidence/provenance-before.txt`, `provenance-after.txt`. The hash covers paths, not a fresh hash of the files' contents.

## 11 sealed packages: 1,644 of 1,644 files match, before and after

M3A 45, 7 and 6; CP03 865, 213 and 7; CP04 planning 11, blueprint review 7, implementation 346, review 129, freeze 8. Raw: `evidence/packages-before.txt`, `packages-after.txt`.

The CP04 review package also holds private server logs and two working copies that its index does not list. I did not count them as evidence.

**CP04 fingerprints**, taken from the freeze record, not recomputed: candidate `9d86342f…`, committed blobs `6ac0d85f…`, tracked diff `a3276e7f…`. Nine files are byte-identical; `order-acceptance.service.ts` differs only in line endings.

## Databases

**No connection was made. No new fingerprint is claimed.** The last evidence is the CP04 freeze: `evidence/db-after.json`, 2026-12-23T16:51:30Z, 95 tables, 12 historical databases, 10 migrations, no differences.

## Disk, free MiB

| Drive | Before | After |
|---|---|---|
| C | 54,619 | 54,623 |
| D | 58,311 | 58,311 |
| F | 50,829 | 50,806 |

All above the minimum of 8, 5 and 10 GiB.

## What I read outside the package

Git objects, sealed packages, installed package source (Vitest, TypeScript), and the runner cache in my own scratch copy from CP04; a copy is in `evidence/author-runner-cache.json`.

## What I wrote

Only this package, helper scripts included. No code, test, document, migration, dependency, commit, tag, push, deployment, container or database change. **No test was run.** The scripts parse source; they do not start the application.

## Fresh or historical

| Fresh, read-only | Historical, cited |
|---|---|
| Git, Docker list, disk, package hashes, caller counts, citations | Every test result, database fingerprint and review verdict |

## Checks on this package

12 long quotations compared with their sources and 31 code citations opened at the base commit; every check named in the documents exists in the matrix (`evidence/citations.txt`).
