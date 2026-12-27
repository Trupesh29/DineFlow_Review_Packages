# Handoff for the combined independent acceptance

## Try first to disprove

1. **Numbers.** Two application processes, guests and POS at once: every order placed, every number different. Then take the sequence away: 503 and nothing stored.
2. **Shared dishes.** Hold a guest order between its two lines and let staff order the same dishes. On b2ae031 this ends in 40P01; here both succeed. Also check that a price or sold-out change still waits for the order (`shared-dishes.int.test.ts`).
3. **The check before the migration.** Plant `ORD-000005` in another restaurant and run `migrate deploy`: refused, history unchanged. Look for a way around `prisma.config.ts` that the project itself uses.
4. **Going back.** Run the M3C build on a database with new numbers, then the new version again.
5. **Stations.** Call the sold-out route as another station's cook, a manager, a guest, a cook who has left. Listen on another station's socket.
6. **Notes.** Send control and direction characters through both the guest and the POS route. Look for staff notes in the guest's answer.
7. **Retry across versions.** Send an order with a note containing two blanks to M3C, then repeat it with the same key on the new version.

## How to run

- The integration suite and the gate use the shared test server by name, as before. To keep it untouched, copy `tools/`, start a server with `env-up.mjs`, then `source tools/iso.sh <workspace>`.
- Migration checks: `mig-upgrade.mjs`, `mig-sequence.mjs`, `mig-old-app.mjs`, `mig-fresh-seed.mjs`. They need an M3C copy as `M3B_ROOT` and T6 played with it.
- Gate: `node scripts/verification/m3/verify-m3b.mjs` with `M3B_QR_DECODER`.

## What may be reused

| Evidence | While unchanged |
|---|---|
| CP08 migration results | Migration, `prisma.config.ts`, the check, schema, lockfile, seed (`evidence/reuse-cp08.json`) |
| Deliberate breaks (8 + 7 + 9) | The file each one breaks, and its tests |
| Everything else | Rerun; it is author evidence |

## Not covered here

Full M1 and M2 gates, load, slow network and low memory; physical phones; the real cutover (CP03-F-03); hosting (G03, G06).
