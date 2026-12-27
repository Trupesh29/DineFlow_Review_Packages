# M3B CP02: permanent QR management

**Verdict: `M3B CP02 IMPLEMENTATION PASS — READY FOR INDEPENDENT QR MANAGEMENT REVIEW`**

The changes are uncommitted on Trupesh2, based on `95f8ef713cd042d4f56b2e807b2616c0affb8657`. This is not M3B acceptance and not permission to commit.

## The fault, F-NEW-05

An owner could replace a table's QR code while guests were seated. On the original code:

| Step | Original | Candidate |
|---|---|---|
| Owner rotates during an OPEN visit | 200, locator replaced | **409 `TABLE_HAS_ACTIVE_VISIT`**, nothing written |
| Seated guest sends an order | 409 `STALE_VISIT_CONTEXT` | 201 |
| Seated guest reloads the page | 404 | 200 |

The original also allowed it for a CLOSING visit and for a visit whose guest device had expired. When a visit opened just before the rotation, the original refused it only by luck, because opening raises the table's version number.

## What was built

| Part | Behaviour |
|---|---|
| Rotation | The server locks the table row, looks for an OPEN or CLOSING visit, and refuses if there is one. Opening a visit takes the same lock |
| Rotation screen | Warning, required reason, confirmation. The audit record holds the reason but never the locator |
| Guest address | New setting `GUEST_PUBLIC_BASE_URL`. HTTPS only, except on this computer in development. A wrong value stops the API from starting |
| Test mark | Codes say **TEST ONLY** until `GUEST_PUBLIC_ADDRESS_PERMANENT=true`, which needs a public domain name |
| No address set | No code is shown, with an explanation. The staff site's address is never used |
| Owner screen | Preview, copy, PNG, SVG, print one, print all active tables |
| Label | Table number and area under the code, four-module quiet zone, 80 mm wide |

Existing locators were not changed. No schema, permission or guest admission change.

**Contract changes:** tables gain `qrUrl`, the owner configuration gains `guestAddress`, and rotation accepts an optional `reason`. The API keeps the reason optional so existing callers still work; the screen requires it.

## Tests

| Check | Result |
|---|---|
| QR integration tests on original code | 7 of 13 failed, as intended |
| Same tests on the candidate, unchanged | 13 of 13 |
| Full API integration suite | 82 of 82 |
| API unit, operations, guest | 51, 41 and 69, all passed |
| CP01: 26 component, 9 browser | All passed |
| QR browser tests | 7 of 7; the table-state test was extended with checkout and passed again |
| M2 scenarios T1 to T8 | 8 of 8, same amounts as before |
| Older owner and guest QR browser specs | 3 of 3 |
| Types, lint, builds | Clean |
| Verification harness tests | 109 of 109 |

- **Codes were really read.** An independent decoder (`jsqr`, not part of the app) read the PNG, the SVG, the preview and every printed label. Each held exactly the copied address, and the decoded address opened the right table.
- **Races** used a held row lock to force each order. No sleeps, retries or raised limits.
- One harness run failed 5 of 105 tests because my scratch copy lacked `.git`, `.verification-cache` and `docs`. With those added, all pass. Both logs are kept.

## Before you can use it

1. **Run `pnpm install --frozen-lockfile` and `pnpm build` in the repository.** I built and tested in a separate copy, so your `node_modules` and `dist` are untouched. Until then the operations app will not build.
2. **Set `GUEST_PUBLIC_BASE_URL` in `.env`.** Without it the owner screen shows no codes.

## Limits

- **Not done:** scanning with a phone, printing on paper, the real print dialog, and the full M1 and M2 gates.
- Text shrinks for long table and area names by an estimate. Long names were not checked in a browser.
- An old printed code cannot be recalled after a rotation; it simply stops working.
- A copied QR still opens the public page from anywhere. That is the accepted risk.
- The operations bundle grew by about 24 kB before compression.
- Installing for the scratch copy created a pnpm package cache in `C:\Users\trupe\AppData\Local\pnpm\store`. It is outside the project and was left in place.
- Unchanged: RAM-UPG-F01 (M3G), full POS carts (M3E), dimming of disabled buttons (deferred).

## Protected resources

All identical before and after: 95 protected tables, 4 catalogs, 12 historical databases, 1118 earlier untracked files, 120 historical files, Git refs and tags, build output, containers, volumes, networks and earlier packages. The one container, volume and network I created were removed.

CP03 has not been started.
