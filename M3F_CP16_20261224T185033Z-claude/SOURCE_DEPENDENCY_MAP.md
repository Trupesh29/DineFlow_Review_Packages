# The seven paths

| Action | Event | Stations named |
|---|---|---|
| `createCategory` | `menu.category.updated` | none |
| `updateCategory` | `menu.category.updated` | those of its dishes |
| `createItem` | `menu.item.updated` | its own |
| `updateItem` | `menu.item.updated` | old and new |
| `addVariant` | `menu.item.updated` | its own |
| `updateVariant` | `menu.item.updated` | its own |
| `addModifierGroup` | `menu.item.updated` | its own |

`toggleAvailability` keeps its event `menu.item.availability_updated`.

Readers: `apps/operations/src/lib/realtime.ts` and `apps/guest/src/lib/realtime.ts`, both unchanged; rooms in `realtime.gateway.ts`, unchanged. The only screen changed is `GuestTablePage.tsx`: one line for the waiting phone.
