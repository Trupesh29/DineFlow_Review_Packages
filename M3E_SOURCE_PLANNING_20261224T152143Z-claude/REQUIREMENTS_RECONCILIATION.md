# Requirements reconciliation

Registry: `M3A_20261223T093930Z-claude\REQUIREMENTS_REGISTRY.json`, 58 requirements. **Seven belong to M3E.** The full row for each, with quoted title, pointer, gap and tests, is in `REQUIREMENTS_MATRIX.csv`.

| ID | Priority | Title (exact) | Today | Checkpoint |
|---|---|---|---|---|
| M3-POS-01 | P1 | Each POS cart belongs to a visit id, not a table number, and is independent | Missing: one cart, emptied on every table change | CP12 |
| M3-POS-02 | P1 | The target visit is explicit and can never change under a filled cart | Second half done in M3B; the first open table is still chosen silently | CP12 |
| M3-POS-03 | P1 | A delayed response affects only the visit that sent it | Partly done; one path left | CP12 |
| M3-POS-07 | P1 | A duplicate POS submission creates one order, also from two tabs | Server protects one key; two tabs can make two keys | CP13 |
| M3-POS-05 | P1 | Authorized POS confirmation goes straight to the kitchen under the same rules as guest orders; no overrides | Implemented; named tests missing | CP13 |
| M3-NOTE-02 | P1 | POS staff can enter notes | API ready; no field | CP14 |
| M3-POS-04 | P2 | Fast search, category and quantity entry; unresolved-order warning always visible with the reason | Partly done | CP14 |

## Findings and inherited obligations assigned to M3E

| Item | Kind | Where recorded | Covered by |
|---|---|---|---|
| R04I-C-04 (P3) | Review finding | R04_I `FINDINGS_LEDGER.md:58`; `M3A_R04_FINDINGS.md:22`; carried in M3B, M3C, M3D freezes | M3-POS-03 (registry names it) |
| R04I-C-01 (P3) | Review finding | `M3A_R04_FINDINGS.md:15` | M3-POS-04 (registry names it) |
| F-NEW-01, full carts | Finding | `M3A_DECISION_REGISTER.md:27` | M3-POS-01, 02; the safety part was M3-POS-06 in M3B |
| Allergy notice in the staff field | Obligation | M3D `INHERITED_OBLIGATIONS.md` | M3-NOTE-02, continuing M3-NOTE-05 |

**The freeze lists are shorter than the registry.** They name only R04I-C-04 and M3-NOTE-02; the other five requirements appear in no inherited list. The registry controls, so all seven are planned. This is not a disagreement about allocation.

## Differences between sources (owner decides)

| Topic | M3A architecture note (`M3A_ARCHITECTURE_DELTA.md:77`, `:82-88`) | Other source | Decision |
|---|---|---|---|
| Where carts are kept | "Session storage" | Test M3-S19 wants one order from two tabs; session storage is separate for each tab | OD-E1 |
| No visit chosen | "No visit chosen: no cart and no Confirm" | Three accepted M2 browser files open POS without choosing, with one open visit | OD-E2 |
| Closed visit | "A closed visit's cart is deleted" | M3B accepted: dishes stay, with a notice, until staff discard them | OD-E3 |

## Test milestones

M3-S01 and M3-T04 are listed under M3D in the registry's test table, but requirements of M3E name them. M3-T04 was proven for guests in M3D; its POS part belongs here. No M3D record names M3-S01, so it is planned here. The new requirement count is unchanged.

`ME-01` to `ME-34` are **proposed acceptance IDs**, not registry entries. CP12, CP13 and CP14 are unused so far.
