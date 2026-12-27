# Risk and scope (R2)

| Part | Change |
|---|---|
| Server, reading | New `GET /kitchen/menu/items`: the dishes of the stations the signed-in cook is assigned to. No station is taken from the request |
| Server, changing | The existing `POST /kitchen/menu/items/:id/availability`, unchanged in rights and answers. It now also announces the change |
| Realtime | Event `menu.item.availability_updated` to the dish's own station, waiters, managers, owners and every visit under way. It carries the dish's id and version, nothing else; the station is not named |
| Kitchen screen | Panel "Dishes of (station)", only for a cook at a station of their own |
| Guest page | Menu and open cart follow the event and a reconnect; a phone that does not order yet asks once a minute |
| Staff screens | POS menu, owner's menu and kitchen list follow the event |

No new permission, no schema change, no change to prices, orders or bills. Managers and owners cannot use the kitchen control; the owner keeps the menu page.

**For M3G (load):** open guest pages without an order session now read the menu once a minute while they are visible.
