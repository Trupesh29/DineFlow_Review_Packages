# Handoff to CP11

1. The station check exists on the server: `POST /kitchen/menu/items/:id/availability` (`menu.service.ts`, `toggleAvailability`). There is no client method and no screen.
2. M3-I-GST-06 also asks that "open menus learn of it". No event is sent today when availability changes.
3. The kitchen has no list of its dishes yet; check what it may read.
4. Do not weaken the dish lock of CP09: the change must keep waiting for an order that is being written.
