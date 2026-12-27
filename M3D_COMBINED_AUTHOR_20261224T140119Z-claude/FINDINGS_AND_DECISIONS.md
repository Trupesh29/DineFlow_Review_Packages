# Findings and decisions of M3D

| ID | Level | Finding | Disposition |
|---|---|---|---|
| F-NEW-04 | P2 | Orders for the same dishes could deadlock | Fixed; reproduced first |
| C10-F-01 | P2 | A note with a NUL character ended in HTTP 500 | Fixed; seen first |
| C10-F-02 | P3 | A double tap on a service request showed an error | Fixed; seen first |
| C10-F-03 | P3 | The guest's list would carry notes staff wrote through the POS API | Withheld by the server |
| C11-F-01 | P3 | Open menus did not learn that a dish had sold out | Fixed |
| C08-F-01 | P4 | Prisma proposes renaming one M2F foreign key with a long name | Existed before; unchanged; open |
| C09-F-01 | P4 | An unknown `status` in `GET /staff/orders` is not validated and ends as 500 (read in the source) | Existed before; unchanged; open |

No P0 or P1 is open.

## Decisions the reviewer should look at

1. The check for taken numbers is called from `prisma.config.ts`, so every `migrate deploy` passes it. The approved SQL is unchanged. Raw SQL or another configuration file goes around it; then two database rules remain.
2. A number that is already used is refused with 503, not skipped.
3. Guests see the notes of all orders sent from the table's phones, not those staff wrote.
4. The staff POS still has no note field: the registry puts it in M3E (M3-NOTE-02). The allergy notice is needed there too.
5. Guest pages that do not order yet read the menu once a minute. This is new load for M3G to measure.
6. New read-only route `GET /kitchen/menu/items`, limited to the cook's own stations.
