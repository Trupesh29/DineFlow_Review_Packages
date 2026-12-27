# Risk and scope

| Checkpoint | Risk | What changed |
|---|---|---|
| CP08 | R1 | One additive migration and the check before it |
| CP09 | R1 | Order numbers from the sequence; the dish lock no longer blocks guests' order lines |
| CP10 | R2 | One rule for notes; own notes and the allergy notice on the phone |
| CP11 | R2 | Sold-out control for a cook's own station; open menus follow |

37 files against b2ae031: 24 changed, 13 new. No dependency, schema.prisma or historical migration change. **Not deployable:** independent acceptance and the real cutover are outstanding.

## Remaining risks

| Risk | Level | Where it goes |
|---|---|---|
| Prisma does not notice a missing sequence | Low: orders answer 503, nothing is stored, the server log says why | Operations |
| Data restored without the sequence position | Low: repeated numbers are refused; the operator procedure is in CP08 `MIGRATION_VERIFICATION.md` | Operations |
| A separate application role needs USAGE on the sequence | Medium for hosting | G06 |
| Menu read once a minute by pages that do not order yet | Low, not measured | M3G |

## Order of a real deployment (needs its own authorization)

Stop every process; full backup; `migrate deploy`; claim-transition preflight of the new version; start. Mixed versions are not supported. Going back means starting M3C again; the sequence stays and nothing is renumbered.

## Obligations carried on unchanged

M3E R04I-C-04 and M3-NOTE-02. M3F R04F-A13, F-NEW-08, C06-F-06. M3G RAM-UPG-F01 / M3-G-REG-04, load and low memory, M3-PH12, D-C02, C06-F-03. M4 G05-REQ-11. CP03-F-03 cutover. G03 and hosting G06. P4 items C07-F-03, C06-F-04 and C06-F-05 stay as accepted.
