# M3E Notes, Price Recovery & Permission Review (CP14 — R2; Privacy R1)

- **Staff notes (`M3-NOTE-02`):** Server, schema, `normalizeNote` (240 chars, control/bidi stripped, Indic joiners kept), and guest privacy filter are **already implemented and independently verified in M3D**. Only the operations UI field and line-key inclusion (`buildLineKey` including normalized note) are missing.
- **Empty-note serialization rule:** Omit `instructions` entirely when empty/null so pre-M3E attempt hashes remain compatible (`ME-27`).
- **Allergy notice (verbatim, `OD-E5`):** *"A note is a request to the kitchen, not an allergy guarantee. If the guest has an allergy, speak to the kitchen before you send."* Place immediately under the note input, linked via `aria-describedby`.
- **Price-change recovery (`PF-01`, P2):** Show old vs new price and require explicit operator confirmation to accept updated `pricingVersion` — never silently reprice, never discard items/notes/quantity.
- **Sold-out items (`PF-05`, P3):** Mark unavailable lines by name, disable Confirm with plain reason, recover cleanly when restored.
- **Role permissions (`M3-POS-05`):** Only `ORDERS_CONFIRM` (`WAITER`, `MANAGER`, `OWNER` per server guards) may confirm POS orders; `CASHIER`, `KITCHEN`, `GUEST`, and cross-restaurant IDs remain denied server-side.
