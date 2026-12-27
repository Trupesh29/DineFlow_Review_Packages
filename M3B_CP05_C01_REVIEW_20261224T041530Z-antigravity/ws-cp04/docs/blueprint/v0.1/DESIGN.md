# DineFlow — Design DNA & UX Specification

Draft v0.1 | Confirmed direction: Modern Hospitality. Exact tokens, typography, logo and photography are proposed, not final assets. Design first for real tasks, not screenshots. Preserve personal Builder Profile principles: purposeful hierarchy, restrained accent, flat operational surfaces, responsive restructuring, meaningful motion, honest state, evidence-led verification. No generic AI dashboard template.

## Brand and experience modes

DineFlow is the software brand; the configured restaurant identity leads the guest menu. Tagline candidate: Every table. Every order. One flow. No logo/trademark clearance yet.

| Mode | Intended experience | Layout and density |
|---|---|---|
| Hospitality | Warm and effortless | Mobile-first, food-first, editorial headline selectively, readable dish names/options, sticky cart |
| Operations | Fast and precise | Compact, task-led, persistent table context, larger kitchen touch controls, minimal decoration |
| Intelligence | Calm and analytical | Flat hierarchy, consistent chart units, filters, drill-downs, actionable exceptions, no filler cards |

## Proposed tokens

Use semantic CSS variables in shared design-tokens package; no component-specific raw color values except reviewed charts/assets. Test each foreground/background combination before approval. These values are starting points, not a certified WCAG palette.

| Token | Candidate | Purpose |
|---|---|---|
| --brand-primary | #7A2E2E | primary actions and brand |
| --brand-accent | #C66A3D | restrained terracotta accent; do not assume white text contrast |
| --bg-hospitality | #F9F5EF | guest surfaces |
| --bg-workspace | #F4F1ED | operational background |
| --surface | #FFFFFF | primary work surface |
| --text | #292521 | primary text |
| --text-muted | #62574D | secondary text |
| --border | #DED3C8 | decorative separators; stronger token for interactive boundaries |
| --selected-bg | #F2E3DF | selected state |
| --selected-text | #7A2E2E | selected foreground |
| --success | #52765C | positive status, paired with text/icon |
| --warning | #80520B | waiting/attention foreground |
| --danger | #A43131 | error/critical foreground |
| --info | #345A80 | informative status |

Manrope candidate for functional text; Playfair Display selectively for guest/marketing titles; fallback system sans/serif. Tabular numerals for money/timers. Base body 16 px guest, 14–16 px staff; kitchen ticket content 18–24 px at expected viewing distance, validate physically. Spacing scale 4/8/12/16/24/32/48. Radius 6–8 px controls, 10–14 px cards/drawers; avoid nesting many rounded cards. Flat surfaces with quiet borders, shadows only where elevation explains layering. Use consistent Lucide stroke icons and text for critical actions. Food imagery ratio 4:3 or square depending context, optimized sizes, explicit dimensions, useful alt if informative; use authorized photographs. No generic stock image substituted for actual dish without labeling. No decorative gradients, unnecessary glassmorphism or chart clutter.

## Information architecture

Independent apps and route bases `/guest/` and `/ops/`. Actual views may be drawers/bottom sheets instead of separate routes.

| Workspace | Main routes/views | Critical task |
|---|---|---|
| Guest | table/:qrId, menu, cart, orders, service, bill/receipt | submit correct family order |
| Waiter | tasks, floor, session detail, order inbox, POS, serving queue | resolve next actionable work |
| Kitchen | station queue, active tickets, completed | start/ready correct line |
| Cashier | active bills, review, settlement, receipts | verify and record exact payment |
| Management | overview, pulse, floor, analytics | investigate current exceptions and trends |
| Admin | menu, tables/QR, staff, stations, settings | safely configure operations |

Staff login redirects to permitted role home. Role switch only when authorized, not a demo bypass. Navigation groups Operations, Business and Administration; kitchen uses station header rather than large sidebar; mobile waiter bottom nav Tasks/Tables/POS/Profile candidate. Owner analytics desktop navigation collapses to rail/tablet and drawer/mobile, retaining labels and accessible names. Guest never sees staff navigation or analytics bundle.

## Page-level UX contracts

### Guest menu, cart, tracking

- Table identity and restaurant name visible; no mandatory account. Inactive table browse-only notice and ask staff. Provisional credential shows own submitted order; no session-wide data until staff verifies. Copy concise and hospitality-friendly, not alarming. No PIN.
- Menu: category navigation, search, dietary info only verified by restaurant, clear sold-out state; show price and add control without needing detail. Optional promotional hero only if it helps discovery, never push menu below fold unnecessarily.
- Dish bottom sheet: image/name, description, required portion/options, optional instructions, clear incremental price and quantity. Validation inline; close/back preserves selections when appropriate. Sticky cart shows exact quoted subtotal and count, safe-area padding.
- Cart: edit/remove lines, correct variant/modifiers, table label, price conflict resolution, confirmation action. Disable only while submission uncertain or invalid; distinguish submitting from confirmed. Keep unsent cart on failed request; retry unchanged with same idempotency key. Successful submission clears submitted cart only after authoritative confirmation of creation, not optimistic payment/order acceptance.
- Orders: Awaiting staff confirmation first, then derived preparation/ready/served states, per-line partial progress, rejection reason and next action. No false countdown. Additional order starts separate cart in same visit. Distinguish QR and staff additions for approved guest.
- Service: named request buttons, active status, prevent repeat taps, clear completion. Bill request separate from bill finalization. Guest bill shows subtotal, configured charges, status and instructions to pay cashier; no fake Pay Now. Receipt access follows security policy.

### Waiter / POS / live floor

- My tasks: separate order confirmation, ready-to-serve and service requests; urgency based on configured elapsed targets, not arbitrary AI scores. Visible table and order IDs, ownership, age, action. Shared assistance queue distinct from primary table assignment.
- Incoming order detail: quantity, modifiers, quote, notes, table, elapsed time, accept/reject reason. Staff verifies party/device when required. No silent modifications. Reject/change conflict with clear explanation. Duplicate/stale action refreshes authoritative state.
- POS: search/category list with menu availability, persistent table identity and cart summary; desktop/tablet split catalog/summary; mobile catalog plus sticky cart and full review. Same pricing/validation as guest.
- Live floor: available/occupied/cleaning labels and separate alert indicators; capacity and current party count; tap table opens session detail with orders, kitchen status, service, bill, timeline. No dependence on color alone. Start simple grid; custom spatial editor optional. Manager can reassign primary waiter without silently moving claimed tasks.

### Kitchen display

- Station selector scoped to permission; large readable tickets sorted by queued time unless explicit configurable priority. Show table, order number, quantities, options, instructions, elapsed queue/prep separately. Actions Start / Mark ready; serving performed by waiter, not kitchen. One line = one task; show all quantity together. Avoid animations that obscure queue or continuous timers announced to screen readers every second. Keep screen awake only if supported/authorized. Disconnected banner visible, last refresh shown, no fake success.

### Cashier

- Queue unpaid sessions; review all accepted chargeable lines, cancelled lines and unresolved work. Begin checkout freezes new orders; review pending issues, finalize only when valid. Show revision/total, authorized discount policy if approved, method cash/external UPI/card, explicit confirmation of externally completed payment. Confirm dialog with table and exact amount, duplicate-safe request; settled receipt not editable. No payment gateway or split collection.

### Manager / owner

- Restaurant Pulse prioritizes open exceptions with affected table/station, waiting time, rule and action. Separate alert acknowledgement from resolution. Filters by station/severity, empty all-clear state, freshness indicator. Live floor/session detail links.
- Analytics: date range, definition tooltip, units and denominators, accurate time basis, comparison only with available comparable data. Trend + supporting detail table. Zero/no data distinguished. No claimed food cost or profit without data. Historical occupancy only if table history available. Daily briefing optional deterministic summary. Staff metrics contextualized by task volume/shift; no employee performance score.
- Admin: catalog list/search, safe image upload, availability toggle with actual mutation feedback; archive instead of delete; edit station and price with clear impact. QR preview printable/exportable only when implemented, valid URL verified. Confirm destructive/high-risk actions. Permission changes audited.

## Interaction system

Buttons, inputs, tabs, dropdown, dialogs, drawers, bottom sheets, badges, data tables, alerts, toasts, skeletons, empty/error states, connection banner, date filters, menu item cards, cart rows, kitchen tickets, floor tiles and session timeline. Shared primitives accessible; variants keyed by semantic intent. Every interactive element must work or be absent, not decorative. Destructive action uses confirmation and reason if relevant. Do not make every card clickable; use explicit affordances. Loading placeholders mirror real structure, not full-screen blocking animation for routine refetch. Preserve focus/scroll on updates.

Motion candidate: 120–180 ms feedback, 180–260 ms drawer/sheet, 200–300 ms meaningful transition; adjust through testing. No automatic decorative movement on kitchen/POS. Respect prefers-reduced-motion; avoid animation-only feedback. Notification sound opt-in and never sole channel.

## Responsive and accessibility gates

Test 360/375/390, 768, 1024 and 1280+ widths; portrait/landscape, safe areas, keyboard-open cart, long dish names and rupee amounts. Desktop tables may transform into stacked rows/intentional internal scrolling on mobile; no global horizontal overflow. Touch targets aim >=44 px especially high-frequency actions, focus visible, meaningful labels, keyboard navigation, modal focus trap/return, contrast checks WCAG 2.2 AA target, no color-only states. Announce significant asynchronous state changes via polite live region; don't repeatedly announce timers. Support text zoom and empty/no-data/error/offline/stale/permission-denied states. Test with real phone/tablet where possible, not screenshot only.

## Visual QA acceptance

For each milestone capture screenshots at representative widths plus actual interaction recording; check hierarchy, spacing, token use, clipping, long content, loading/errors, keyboard and backend consistency. Distinguish design prototype data from live persisted data. No fabricated screenshots or assertions of visual review. Logo and final visual approval remain G07.
