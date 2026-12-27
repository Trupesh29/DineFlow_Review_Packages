# Findings & Owner Decisions

## Accepted Without Changes
- **IndexedDB-only cross-tab coordination (`IR01`):** Web Locks omitted; IndexedDB `durability: 'strict'` + dual `TURN` counter + `crypto.getRandomValues` passes 20-round simultaneous two-tab Confirm on genuine non-secure HTTP LAN `192.168.56.1`.

## Non-Blocking Retained Findings
| ID | Description | Owner Target |
|---|---|---|
| `CP14-F-01` | Server emits no `menu.*` live event when a menu item price changes (`menu.service.ts:350` vs `:700`). Staff see updated prices on next quote or `409` refusal. | M3F / M3G |
| `CP12-F-03` | Non-POS flows using `crypto.randomUUID` fail on plain HTTP LAN; Staff POS uses `crypto.getRandomValues`. | Hosting `G03` / `G06` / M3G |
| `CP12-F-04` | Production sign-in cookies are `Secure`-only; plain HTTP cannot be used for production sign-in. | Hosting `G03` / `G06` |
| `CP12-L-01` | Any browser tab still running M3D does not participate in M3E IndexedDB coordination. Reload all staff tabs at cutover. | Cutover (`CP03-F-03`) |
| `CP12-L-02` | Idempotency keys must be retained while a visit is open in any future cleanup job. | Future retention job |

## No Automatic Freeze
Owner must separately authorize any controlled local freeze commit on `Trupesh2` (`Trupesh29`, no AI trailers).
