# IR06 — Cross-Version Review (M3C / M3D / M3E)

## Assessment: ACCEPTED (with cutover obligation `CP03-F-03`)
- `toItems()` in `posSubmission.ts` appends `...(c.note ? { instructions: c.note } : {})` last and **omits** `instructions` when empty so payloads without notes match M3C/M3D byte-for-byte.
- Author cross-version evidence (`M3E_COMBINED_AUTHOR_20261224T165922Z-claude/evidence/across/across-versions.json`) verified **30/30** checks across `M3D → M3E`, `M3C → M3E`, and `M3E → M3D` (both repeat and check modes).
- Independent `@old` test in `pos-tabs.spec.ts` confirmed a pre-M3E record left in `localStorage` is honored with its exact original key (`key-from-before-m3e`) and payload — **PASS**.
- **Retained cutover obligation (`CP12-L-01` / `CP03-F-03`):** Any browser tab still running M3D does not participate in M3E IndexedDB coordination; all staff tabs must be reloaded at cutover.
