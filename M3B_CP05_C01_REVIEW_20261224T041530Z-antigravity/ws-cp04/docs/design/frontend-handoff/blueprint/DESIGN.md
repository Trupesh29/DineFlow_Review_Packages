# DineFlow — Design DNA & UX Specification

Draft v0.2 | Confirmed direction: Modern Hospitality. Design system approved in Phase 13G; exact logo, photography, font rendering and final page compositions still require asset/visual QA. See UX_WORKSPACES.md for screen contracts and DESIGN_TOKENS.css for canonical reference tokens. Design first for real tasks, not screenshots. Preserve personal Builder Profile principles: purposeful hierarchy, restrained accent, flat operational surfaces, responsive restructuring, meaningful motion, honest state, evidence-led verification. No generic AI dashboard template.

## Brand and experience modes

DineFlow is the software brand; the configured restaurant identity leads the guest menu. Tagline candidate: Every table. Every order. One flow. No logo/trademark clearance yet.

| Mode | Intended experience | Layout and density |
|---|---|---|
| Hospitality | Warm and effortless | Mobile-first, food-first, editorial headline selectively, readable dish names/options, sticky cart |
| Operations | Fast and precise | Compact, task-led, persistent table context, larger kitchen touch controls, minimal decoration |
| Intelligence | Calm and analytical | Flat hierarchy, consistent chart units, filters, drill-downs, actionable exceptions, no filler cards |

## Approved design-system baseline

Canonical reference tokens: [DESIGN_TOKENS.css](DESIGN_TOKENS.css). The reference is not a compiled app stylesheet. All CSS values below use the `--df-` prefix in implementation; no component-local hex literals outside documented exceptions (e.g. imported licensed assets).

| Semantic token suffix | Value | Usage |
|---|---|---|
| brand-primary / brand-hover / brand-subtle | #7A2E2E / #642424 / #F2E3DF | Primary, hover, selected |
| accent | #C66A3D | Decorative only, not normal white text |
| canvas-hospitality / canvas-workspace | #F9F5EF / #F7F5F2 | Hospitality and staff backgrounds |
| surface / text-primary / text-secondary | #FFFFFF / #292521 / #62574D | Main surfaces and copy |
| border-subtle / border-control / focus-ring | #DED3C8 / #95877B / #7A2E2E | Decorative, essential controls, light focus |
| success-text / success-surface | #405B43 / #E4EDE5 | Completion, availability |
| warning-text / warning-surface | #805414 / #F8ECD7 | Pending, preparation |
| danger-text / danger-surface | #B42318 / #F4E3E0 | Failure, overdue |
| info-text / info-surface | #345B80 / #E6EDF4 | Informational, dining |
| checkout-text / checkout-surface | #5F456F / #EEE7F3 | Checkout phase |
| neutral-text / neutral-surface | #62574D / #EAE8E5 | Cleaning, inactive |

Sage #52765C is positive accent, not the only success foreground. Separate selection, severity and domain state; never encode them only with color. Contrast calculations in REVIEW.md. Use strong control border for essential outlines and focus on light surfaces; inverse surfaces need separately validated focus treatment.

Typography: Manrope for functional copy, Playfair Display for selective guest/public headlines, fallback system sans/serif. Size/line-height/weight: display 64/1.10/600, mobile display 38/1.15/600, H1 32/1.25/700, H2 24/1.30/700, H3 20/1.35/600, body large 16/1.60/400, body 14/1.50/400, label 13/1.45/600, caption 12/1.50/500. Kitchen dish names 20–24+ px, validate viewing distance. Tabular numerals where supported. Use rem for text, allow text resize and font fallback. Spacing 4/8/12/16/20/24/32/40/48/64/96 px, controls radius 4/8 px, panels 12 px, editorial up to 16 px. Section spacing 96–120 desktop and 48–64 mobile; avoid nested cards and gratuitous shadows.

Buttons 32 compact desktop, 40 standard, 44–48 mobile, 48–56 kitchen; mobile target 44×44 internal standard. Primary action specific verb; secondary, outline, destructive, disabled, submitting and focus states. Tooltips supplement, never replace critical text. Lucide consistent stroke icons. Food imagery 4:3 or square, optimized sizes and alt where informative; licensed/restaurant-provided, demo assets labeled.

## Information architecture

Independent apps: Guest build serves `/` public route and `/guest/` QR routes; Operations `/ops/`. Public demo optional and isolated. See ARCHITECTURE.md for fallback and asset routing. Actual views may be drawers/bottom sheets instead of separate routes.

| Workspace | Main routes/views | Critical task |
|---|---|---|
| Guest | table/:qrId, menu, cart, orders, service, bill/receipt | submit correct family order |
| Waiter | tasks, floor, session detail, order inbox, POS, serving queue | resolve next actionable work |
| Kitchen | station queue, active tickets, completed | start/ready correct line |
| Cashier | active bills, review, settlement, receipts | verify and record exact payment |
| Management | overview, pulse, floor, analytics | investigate current exceptions and trends |
| Admin | menu, tables/QR, staff, stations, settings | safely configure operations |

Staff login redirects to permitted role home. Role switch only when authorized, not a demo bypass. Navigation groups Operations, Business and Administration; kitchen uses station header rather than large sidebar; mobile waiter bottom nav Tasks/Floor/Orders/POS (Orders groups inbox and serving queue). Owner analytics desktop navigation collapses to rail/tablet and drawer/mobile, retaining labels and accessible names. Guest never sees staff navigation or analytics bundle.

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

Approved motion baseline: 120 ms feedback, 160 ms hover/focus, 200 ms selection, 240 ms drawer, 320 ms reveal, 500 ms landing flow; reduced-motion disables nonessential transitions. No automatic decorative movement on kitchen/POS. Respect prefers-reduced-motion; avoid animation-only feedback. Notification sound opt-in and never sole channel.

## Responsive and accessibility gates

Test 320, 360, 390, 640, 768, 1024, 1280, 1440 and 1920 widths; portrait/landscape, safe areas, keyboard-open cart, long dish names and rupee amounts. Desktop tables may transform into stacked rows/intentional internal scrolling on mobile; no global horizontal overflow. Touch targets aim >=44 px especially high-frequency actions, focus visible, meaningful labels, keyboard navigation, modal focus trap/return, contrast checks WCAG 2.2 AA target, no color-only states. Announce significant asynchronous state changes via polite live region; don't repeatedly announce timers. Support text zoom and empty/no-data/error/offline/stale/permission-denied states. Test with real phone/tablet where possible, not screenshot only.

## Visual QA acceptance

For each milestone capture screenshots at representative widths plus actual interaction recording; check hierarchy, spacing, token use, clipping, long content, loading/errors, keyboard and backend consistency. Distinguish design prototype data from live persisted data. No fabricated screenshots or assertions of visual review. Logo and final visual approval remain G07.


## Canonical display-state mapping

| Domain | Presentation | Important rule |
|---|---|---|
| Table AVAILABLE / OCCUPIED / CLEANING | Available / Occupied / Cleaning | Physical lifecycle, never overwritten by order state |
| Derived occupied dining phase | Checkout if session CLOSING (paid may still be occupied); otherwise Ordering if pending decision, Preparing if accepted unfinished lines, Dining otherwise; separate alerts and paid text | Precedence only for summary tile; show concurrent counts and detail |
| Order decision SUBMITTED / REJECTED / CANCELLED | Awaiting confirmation / Rejected / Cancelled | Reason visible to authorized users |
| Accepted order progress | Accepted / Preparing / Ready / Served / Cancelled per TRD; partial readiness counts separate | Never imply all ready from one ready line |
| Kitchen task | Queued / Preparing / Ready / Served / Cancelled | Ready != served; kitchen has no serve action |
| Service request | Requested / Claimed / In progress / Completed / Cancelled | Escalated is separate visibility flag |
| Bill | Draft / Finalized (awaiting payment) / Settled | Checkout request is a service task, not bill status; paid != departed |
| Alert | Open / Acknowledged / Resolved | Acknowledge does not resolve |

Component ownership: shared `ui` contains primitives, navigation, overlays, feedback, data display and chart frames; `restaurant-ui` may be created once multiple workspaces reuse typed domain components. No premature sharing. Charts lazy-loaded in Operations only. Domain state comes from server contracts; frontend mapping is presentation only.

Breakpoints: <640 single column; 640–767 expanded mobile; 768–1023 tablet; 1024–1279 compact desktop; 1280–1535 full multi-panel; 1536+ expanded. Container width may override composition. Actual component and typography validation is mandatory. See UX_WORKSPACES.md for exact directional screen plans.
