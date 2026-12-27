# CP16 — Realtime Menu Price & Reconnect Review (R1/R2)

## Source Verification
- **Requirement:** `M3-SYNC-02` is **mandatory P1** in M3F (`REQUIREMENTS_REGISTRY.json`), requiring availability **and price** changes to reach open guest and POS menus. `CP14-F-01` is not optional deferral — it closes here.
- **Confirmed gap (`menu.service.ts:340-425`):** `updateItem` updates `basePriceMinor`, `pricingStatus`, `available`, `stationId`, `categoryId`, `archivedAt`, and `pricingVersion` with **zero** outbox event. Six other menu actions also lack events; only availability (line `633`) emits `menu.item.availability_updated`.
- **Confirmed gap (`GuestTablePage.tsx:118-123`):** `tableQuery` has no `refetchInterval`, so a phone waiting for an open visit never refreshes when a waiter opens the table (`M3-SYNC-03`).

## Recommended Architecture
- Emit outbox events **inside the same DB transaction** as each committed mutation (rolled-back writes emit nothing).
- Event names: `menu.item.updated`, `menu.category.updated` (keep `menu.item.availability_updated` unchanged).
- Payload: **station IDs only** (no prices, no names). When moving an item across stations, include **both** old and new station IDs.
- Event is a **hint to refetch authoritative REST state**, never a price authority. Both apps already react to `menu.*` by invalidating menu/quotation queries (`apps/operations/src/lib/realtime.ts:58-63`).
- Preserve M3E explicit price acceptance, quantities, notes, sold-out refusal, and stable in-flight idempotency payloads.
- Add bounded refetch/recovery for waiting phones without an open visit (`GuestTablePage.tsx`). Full polling/load benchmarking remains in **M3G**.
