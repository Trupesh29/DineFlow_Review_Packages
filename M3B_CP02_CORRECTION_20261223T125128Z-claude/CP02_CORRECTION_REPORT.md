# M3B CP02 targeted correction: CP02-R-01

**Verdict: `M3B CP02 TARGETED CORRECTION PASS — READY FOR INDEPENDENT RETEST`**

One test file changed. No application file changed, and the tracked CP02 diff is still `65297125…e797`. Nothing is staged or committed.

## Cause: confirmed, with one addition

**The reviewer was right.** I forced the failure with the old helper and the real dispatcher:

| Step | `event_outbox` in the old comparison |
|---|---|
| Rotation refused (409) | No column changed |
| Dispatcher delivers the earlier `session.opened` event | Hash changed, still 1 row |

Only `status`, `updated_at` and `published_at` moved. The dispatcher polls every 250 ms, so whether it ran between the two snapshots was chance. **The product is not at fault.**

**The addition:** the old comparison was also too weak. An event's type and payload are stored in `operational_events`, which it never read. I changed both on purpose and it noticed nothing.

## Correction

File: `apps/api/src/modules/restaurant/tests/qr-management.int.test.ts`

1. **Events are now compared whole**, by adding `operational_events`.
2. **Delivery rows are compared without 8 columns** that the dispatcher writes: `status`, `attempts`, `next_attempt_at`, `lease_until`, `lease_owner`, `published_at`, `last_error`, `updated_at`. The row id, event link and creation time stay. Any column added later is compared by default.
3. **Visit-first race:** more database checks. Only the opening touched the table, with one visit, one event and no rotation record.

No sleep, retry, longer limit or removed assertion. In three control tests the background delivery is held back with the dispatcher's own test switch, so the order is fixed; the real dispatcher then does the work.

## Controls

| Control | Proves |
|---|---|
| Delivery between the two snapshots | The exact failure no longer occurs |
| Claim, retry, lost lease, delivery, giving up | Each step is tolerated. The columns written equal the list of 8 **exactly**, so the list can be neither too long nor too short |
| 17 real changes | Each is noticed in the right table |

The 17 include an added, deleted, replaced (same count) and re-linked event, a changed type, payload, subject, version and actor, and changes to locator, table version, visit, bill and audit.

## Results

| Check | Result |
|---|---|
| Corrected file on the original service | 8 of 16 fail, for the right reasons |
| Corrected file on the candidate | 16 of 16 (13 existing, 3 new) |
| Independent repeats, each with its own database | **12 of 12 runs**, 16 of 16 each |
| Full API integration suite | 85 of 85 (82 existing, 3 new) |
| API unit, types, lint | 51 of 51, clean, clean |
| Verification harness | 109 of 109 |

**Both race orders** are forced with a held row lock and checked in the database. Visit first: rotation gets 409 and the table keeps its locator. Rotation first: the visit opens on the new locator, and the old one gives 404.

## Long names on labels (fresh check)

Every PNG, SVG and printed code read back correctly in all six cases.

| Names | Text clipped? | Printed size, table and area |
|---|---|---|
| 20 and 49 ordinary characters | No | 3.0 and 1.6 mm |
| 20 and 80 widest letters | No | 3.0 and 1.0 mm |
| HTML characters, Hindi, Chinese | No | 1.0 mm or more |
| Only emoji, at full length | **Yes**, at both edges | 4.8 and 1.9 mm |

**Two small observations, not changed:**
- Emoji-only names lose text at the edges.
- Very long area names print too small to read comfortably. The table name stays readable. Hindi names also lose their vowel signs in the download file name.

I suggest P3 for both. Neither affects scanning.

## Evidence reused, not run again

The 7 QR browser tests, 9 CP01 browser tests, 41 component tests and 8 M2 scenarios come from `M3B_CP02_20261223T115635Z-claude`. They remain valid because all 15 other candidate files are byte-identical.

## Resources

Identical before and after: 95 protected tables, 4 catalogs, 12 historical databases, 1118 earlier untracked files, 120 historical files, refs, tags, build output, Docker resources and earlier packages.

**One naming slip:** my copied tool found a leftover state file from the reviewer's run, so my isolated container carried the same name and label (`fd49c166`). Their resources had been gone for 12 minutes, so nothing was mixed, and mine were removed. The tool in this package now keeps its state per package.

## Owner decisions recorded

`GUEST_PUBLIC_ADDRESS_PERMANENT` is approved. The rotation reason stays optional in the API and required on the screen.

## Still open

Phone scan, paper print, full M1 and M2 gates, RAM-UPG-F01 (M3G), full POS carts (M3E), disabled button dimming. CP03 has not been started.
