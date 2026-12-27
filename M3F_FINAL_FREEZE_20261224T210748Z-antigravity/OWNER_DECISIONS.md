# Owner Decisions & Ratifications (M3F Final Freeze)

- **OD-M3F-01–OD-M3F-08:** Approved as implemented and independently verified.
- **Retry-only recovery after unconfirmed logout (no `"Back to work"`):** Explicitly ratified by owner as safer for shared terminals; never present an unrevoked session as safely signed out.
- **`M3F-N-07` (`reconcileStaffPosOrder`, `orders.service.ts:399, 456-464`):** Explicitly accepted as **safe P4** (generic `NOT_COMMITTED` anti-enumeration response for foreign-restaurant visits, zero data leakage, zero mutation).
- **Six author-defined negative controls:** `MF-12`, `MF-14`, `MF-33`, `MF-37`, `MF-38`, `NC-41` explicitly ratified as non-vacuous complements to the 35 blueprint-named controls.
- **`M3F-N-06` (UTC receipt date):** Retained as **P4** backlog per owner decision.
