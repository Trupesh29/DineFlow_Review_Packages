# CP02 source audit

Line numbers refer to commit `95f8ef7`.

| Subject | Finding |
|---|---|
| Locator | `tbl_` plus 96 random bits, unique in the database, made once at table creation (`restaurant.service.ts:35-37`, `:322`) |
| Rotation | No row lock and no visit check; only the version was compared (`restaurant.service.ts:488-544`) |
| Similar action done right | Updating a table locks the row and checks for OPEN or CLOSING (`restaurant.service.ts:375-409`). Rotation now follows it |
| Opening a visit | Locks the same table row, sets OCCUPIED and raises the version (`sessions.service.ts`, `openSession`) |
| Guest ordering | Compares the scanned locator with the table's current one (`orders.service.ts:300`, `:503`), which is why rotation broke seated guests |
| Owner screen | Showed the staff site's own address as the QR destination, and no code (`TablesAndAreasPanel.tsx:248`) |
| Configuration | No guest address setting existed (`env.ts:40-73`) |
| Permission | `admin:manage`, held by the Owner only. Unchanged |
| Events | Rotation sends no realtime event, before or after. With no active visit, no guest is affected |

**Lock order:** table row, then the visit check. Rotation takes no other lock, so it adds no deadlock path with opening, closing or cleaning.
