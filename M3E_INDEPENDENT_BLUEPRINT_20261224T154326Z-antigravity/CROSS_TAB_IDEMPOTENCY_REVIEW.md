# M3E Cross-Tab Idempotency & Capability Matrix (CP13 — R1)

## Browser Capability Matrix
| Environment | `localStorage` | Web Locks (`navigator.locks`) | Cross-Tab Guarantee |
|---|---|---|---|
| **HTTPS (production / TLS LAN)** | Available | Available (Secure Context) | **Full `M3-S19` atomic mutual exclusion** per visit |
| **`http://localhost` / `http://127.0.0.1`** | Available | Available (localhost exception) | **Full `M3-S19` atomic mutual exclusion** per visit |
| **Plain `http://<LAN-IP>`** | Available | **Unavailable (non-secure context)** | **Best-effort only** (shared `localStorage` + server idempotency narrows race; **no atomic guarantee claimed**) |
| **Private browsing / disabled storage** | Restricted/throws | May vary | Fail-closed single-tab warning; never silently drop attempt |

## Failure-State Rules
- Persist `attempt` (with stable `Idempotency-Key` and exact canonical payload) **before** sending.
- Changed cart payload while an attempt is unresolved must **block sending** until resolved via `reconcileStaffPosOrder`.
- Deliberate second order after resolution allocates a **fresh `Idempotency-Key`** and succeeds even with identical dishes.
- **Cross-version safety:** Lines **without** notes MUST omit the `instructions` key completely (never send `null`) so pre-M3E/M3D retry hashes remain identical.
- **No new API/DB table needed**; existing server `ORDERS_CONFIRM` guard, idempotency advisory lock, and `dining_sessions FOR UPDATE` remain authoritative.
