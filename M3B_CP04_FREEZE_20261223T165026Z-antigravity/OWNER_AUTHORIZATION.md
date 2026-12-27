# M3B CP04 — Owner Authorization Record

## Binding Owner Decisions (2026-12-23)
1. Accepted CP04 as an **internal, non-deployable checkpoint** on `Trupesh2`.
2. Explicitly approved **controlled deferral of `CP04-R-01`** (P3 test-isolation defect: `m2c.int.test.ts:639-647` mutates `ram-item-rasam` `+5000n` paise without restoring it; `release-pending-orders.int.test.ts:176` hardcodes `16800n`) to **CP05** as a mandatory verification correction.
3. Accepted **all three author implementation choices**:
   - Floor texts: `'Ordering phone active'`, `'Phone expired, waiting for release'`, `'Not yet verified'` for no phone (including after release).
   - Internal `event_outbox.payload.reason` retained for `guest.revoked` (subject to **M3C privacy restriction**: never forward raw reason to guest rooms or unauthorized staff views).
   - Selecting another table closes an open `ReleasePhoneForm`.
4. Authorized **one local commit** of the exact 10 reviewed files (`feat(m3b): accept CP04 guest release and pending order safety`), using `Trupesh29 <trupeshhingrajiya599@gmail.com>` with no AI co-author trailers, and creation of this external freeze package.

## Explicitly NOT Authorized
No production/test corrections, extra committed files, new tags, pushes, deployment, CP05 planning/implementation, dependency changes, migrations, or unrelated cleanup.
