# M3A theme inventory (A11)

Exact values from `repo:packages/design-tokens/tokens.css`. This plan is functional only: no redesign, layout, typography or animation change.

## Findings

- **There is one palette for everyone.** Guest and every staff role use brick red `#7a2e2e`. No role token or role selector exists.
- `data-experience` changes only the page canvas and content gap.
- **Manager has no theme of its own.** Manager and Owner share one workspace component (`ops:workspaces/owner/OwnerWorkspace.tsx:54`). "Preserve the Manager theme" therefore means keeping today's brick red for Manager while Owner changes.
- F-NEW-11: `--df-brand-secondary` (`ops:workspaces/kitchen/KitchenWorkspace.tsx:206`) and `--df-surface-card` (`ops:features/cashier-billing/CashierBillingFeature.tsx:588`, `gst:features/service/GuestServiceView.tsx:122`) are used but not defined.
- A few white values are written directly instead of using tokens, for example `gst:features/guest-access/pages/GuestTablePage.tsx:568`.

## Current values

| Group | Tokens |
|---|---|
| Brand | primary `#7a2e2e`, hover `#642424`, subtle `#f2e3df`, accent `#c66a3d`, sage `#52765c`, focus ring `#7a2e2e` |
| Surfaces | surface `#ffffff`, hospitality canvas `#f9f5ef`, workspace canvas `#f7f5f2` |
| Text and borders | `#292521`, `#62574d`; borders `#ded3c8`, `#95877b` |
| Success | `#405b43` on `#e4ede5` |
| Warning | `#805414` on `#f8ecd7` |
| Danger | `#b42318` on `#f4e3e0` |
| Info | `#345b80` on `#e6edf4` |
| Checkout | `#5f456f` on `#eee7f3` |
| Neutral | `#62574d` on `#eae8e5` |

## Mapping the approved contract

White is `--df-surface` `#ffffff`. Ivory is `--df-canvas-hospitality` `#f9f5ef`. Staff screens use a slightly greyer `#f7f5f2` today; sharing ivory means pointing them at `#f9f5ef`.

The owner supplied approximate colours on 2026-12-23. Contrast is computed; 4.5:1 is the minimum for normal text.

| Role | Supplied | White text | Dark text `#292521` | Proposed use |
|---|---|---|---|---|
| Guest | `#883224` | 8.31 | 1.83 | Keep existing `#7a2e2e` (9.30). Existing tokens take precedence |
| Kitchen | `#604731` | 8.60 | 1.77 | Accent and buttons, white text |
| Cashier | `#244238` | 10.99 | 1.38 | Accent and buttons, white text |
| Waiter | `#D9E1CA` | **1.35** | 11.28 | Tint for headers and selection, dark text. Buttons use the existing sage `#52765c` (5.12) |
| Owner | `#EFDFD2` | **1.30** | 11.70 | Tint and buttons, dark text, with a visible border |
| Manager | Existing | 9.30 | 1.64 | No change |

- **Ivory:** keep `#f9f5ef`. The supplied `#F7F3E9` is almost identical (1.02:1).
- Waiter and Owner colours nearly vanish against white or ivory (1.35:1 or less). They need a border and must never be the only sign of a state or of keyboard focus.
- Cashier green differs from the success colour, so identity and status stay apart.

> **Approved for M3F as a colour-only change** (Q-01, option B, in the [decision register](M3A_DECISION_REGISTER.md)). No layout, typography, spacing or animation change.

## Functional change proposed for M3F

1. Add role overrides for brand primary, hover, subtle and focus ring, under a `data-role` attribute.
2. Set `data-role` in the workspace frame from the **signed-in role**, not the route, so Manager and Owner differ in the shared workspace.
3. Leave semantic colours alone. Waiter green and cashier green must stay distinguishable from "success", so status always keeps its label or icon.
4. Define the two missing tokens.
5. Check text and focus contrast for each role. Tests M3-U-THM-01 and M3-E-THM-02.

Components already read brand tokens, so most screens need no edit. The sign-in page has no role yet and keeps brick red.
