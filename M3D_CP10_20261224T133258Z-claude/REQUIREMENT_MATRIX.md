# The ten requirements of CP10

Exact texts: `REQUIREMENTS_REGISTRY.json` of the M3A package.

| Requirement | Before | Change | Proof | Status |
|---|---|---|---|---|
| M3-GST-01 Menu, Orders, Service, Bill; cart, search, categories, photos, details | Worked | None | Browser `@menu`: tabs, search, category, photo loaded, missing photo hidden | AUTHOR_VERIFIED |
| M3-GST-02 Cart bound to QR and visit; only submitted quantities cleared | Worked | None | Guest units (cart privacy, retry, settlement); browser `@turnover`, `@lost` | AUTHOR_VERIFIED |
| M3-GST-03 Server prices; unavailable dishes refused by name | Worked | None | `M3-I-GST-03`; CP09 `M3-S08`, `M3-S09` | AUTHOR_VERIFIED |
| M3-GST-04 No price: staff assistance; only verified dietary data | Worked | None | Guest unit; browser `@states`, `@menu` (tags equal the database) | AUTHOR_VERIFIED |
| M3-GST-05 Progress, further rounds, service without duplicates, bill, receipt | Own notes missing; a double tap showed an error | Notes shown; staff notes withheld; second tap ignored | `M3-GST-05` checks; browser `@states`, `@menu`, `@notes` | AUTHOR_VERIFIED |
| M3-GST-06 Submission safety | Worked | None | Guest units; reconciliation and idempotency suites; browser `@lost`, `@nolocks` | AUTHOR_VERIFIED |
| M3-NOTE-01 Notes cleaned the same way for guest and POS | Only trimmed; a control character ended in HTTP 500 | One shared rule, `normalizeNote` | 20 unit checks; integration for guest and POS | AUTHOR_VERIFIED |
| M3-NOTE-03 Different notes, different lines; part of the payload | Worked for guests | Line key uses the clean note | Guest unit; `M3-I-NOTE-02` | AUTHOR_VERIFIED |
| M3-NOTE-04 Only the assigned station; as text; no price | Worked | None | `M3-S17` by request and socket; browser `@notes` | AUTHOR_VERIFIED |
| M3-NOTE-05 A note is no allergy guarantee | Missing | Text at the field and in the cart | Guest units; browser `@notes` | AUTHOR_VERIFIED |

**Staff POS:** it has no note field. The registry gives "POS staff can enter notes" (M3-NOTE-02) to M3E, so none was added. When M3E adds it, that field needs the same text and the same rule. The server already treats POS notes like guest notes.

**Physical phone checks** (M3-PH06 to PH10, PH14 to PH16) belong to M3-PH12 in M3G and are NOT_RUN.
