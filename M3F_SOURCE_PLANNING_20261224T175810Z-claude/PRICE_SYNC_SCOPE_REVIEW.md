# Live prices (CP14-F-01)

**Recommendation: B, in M3F. This is not extra scope.** M3-SYNC-02 is mandatory, P1, assigned to M3F, and says "availability **and price** changes reach open guest and POS menus". CP14-F-01 is the open half of F-NEW-06.

The report was right: `updateItem` stores the new price and an audit entry, but no event. Six other menu actions do the same.

| | A. Leave it, defer | **B. Seven more events** | C. Send menu data in events |
|---|---|---|---|
| Meets the registry | No; M3G only verifies, so the requirement would need your amendment | Yes | Yes |
| Change | None | One call in seven transactions | New contract, versions, merging |
| Second truth about prices | No | No: the event says only "read again" | Yes |

## Design of B

- In the same transaction as the change, as availability does today: rolled back means no event.
- Names: `menu.item.updated`, `menu.category.updated`. The accepted `menu.item.availability_updated` stays. The M3A sketch said `menu.updated`; the prefix `menu.` is what the screens listen to.
- Content: station ids only, for routing. No price, no name.
- A dish that moves names both stations. A category change names the stations of its dishes.
- **Server only.** Both apps already react to every `menu.*` event.

## What happens on the screens

Guest and staff see old and new price and accept by hand; quantity and note stay. Stored orders and bills keep their price. A missed event is repaired on reconnect, and the server still refuses an old price in any case.

**Load:** each change makes every phone in a visit read the menu once. Fine for this restaurant; many changes in a row belong to the M3G load test.

**Not included:** tax changes and switching a station off. They are not menu actions; the server checks both when ordering.
