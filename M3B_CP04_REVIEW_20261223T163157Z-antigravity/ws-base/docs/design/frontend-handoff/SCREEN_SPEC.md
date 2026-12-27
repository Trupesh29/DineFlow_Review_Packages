# DineFlow — Screen-by-screen visual specification

Use this together with the corresponding PNG and the original blueprint. Each board is a layout and behavior target, not a new scope decision. All board images are static illustrative examples.

## Route / data ownership map

| Workspace | Route/view family | Backend contract family |
|---|---|---|
| Guest | `/guest/table/:qrId` and menu/cart/orders/service/bill/receipt views | `/guest/*` |
| Waiter | `/ops/` waiter tasks/floor/session/orders/POS/serving | `/staff/*`, `/service/*` |
| Kitchen | `/ops/` kitchen station tickets/overview/ready/history | `/kitchen/*`, permitted `/admin/menu/items/:id/availability` |
| Cashier | `/ops/` bills/review/settlement/receipts/transactions | `/billing/*` |
| Owner | `/ops/` management/Pulse/floor/analytics/admin | `/intelligence/*`, `/analytics/*`, `/admin/*`, scoped operational APIs |
| Public | `/` in Guest build, staff sign-in `/ops/login` | No live mutations; isolated demo only |
| Staff login | `/ops/login` | `/auth/*` |

Exact route paths and endpoints must follow the approved blueprint and implementation contracts, not mock labels. API prefix `/api/v1`. No new endpoints implied by this table.

## 13A — Guest experience

**Hybrid Hospitality Menu.** D14 · Hospitality mode · phone first.

### A01-menu — Hybrid Hospitality Menu · QR entry

- Reference: [PNG](screens/A01-menu.png) · [HTML](reference/A01-menu.html)
- Capture viewport: 390 × 844 px; full-page image.
- Priority/gate: P0/P1
- Layout and behavior: Open menu directly from /guest/table/:qrId. Restaurant identity first, table context persistent. Restrained featured cards then compact category rows; sticky cart above four-tab nav. Replace plate illustrations with licensed or restaurant-provided photography.
- Required states: Inactive browse-only; invalid QR; provisional device; sold out; slow network; empty search.

### A02-qr-states — QR entry and credential states

- Reference: [PNG](screens/A02-qr-states.png) · [HTML](reference/A02-qr-states.html)
- Capture viewport: 390 × 844 px; full-page image.
- Priority/gate: P0/G03
- Layout and behavior: Three mutually exclusive state specimens, not one combined screen. No login, PIN or OTP. Provisional access and replacement policy require G03 approval. Never attach an old token to a new visit.
- Required states: Invalid QR, inactive table, provisional access, closed/revoked credential.

### A03-customization — Dish customization bottom sheet

- Reference: [PNG](screens/A03-customization.png) · [HTML](reference/A03-customization.html)
- Capture viewport: 390 × 844 px; full-page image.
- Priority/gate: P1
- Layout and behavior: Mobile sheet overlays menu; keep required choices and price visible. Simple items can add directly. Quantity and modifiers determine quote; distinct customizations remain distinct lines.
- Required states: Missing required option; sold out; stale quote; keyboard open; dismiss/restore focus.

### A04-cart — Family cart and review

- Reference: [PNG](screens/A04-cart.png) · [HTML](reference/A04-cart.html)
- Capture viewport: 390 × 844 px; full-page image.
- Priority/gate: P0
- Layout and behavior: One family representative; quantities, edit/remove, exact server quote. Keep cart on failed submission; reuse idempotency key for same uncertain request. Clear only on confirmed creation.
- Required states: Empty; quote conflict; submitting; unknown outcome; safe retry.

### A05-orders — Live order tracking and partial readiness

- Reference: [PNG](screens/A05-orders.png) · [HTML](reference/A05-orders.html)
- Capture viewport: 390 × 844 px; full-page image.
- Priority/gate: P0/P1
- Layout and behavior: Order decision and derived per-line progress, no invented ETA. Show partial readiness, rejection reason and staff additions only under approved credential. Additional order stays in same visit.
- Required states: Submitted; accepted; rejected reason; partially ready; served; cancelled.

### A06-service — Table service and active requests

- Reference: [PNG](screens/A06-service.png) · [HTML](reference/A06-service.html)
- Capture viewport: 390 × 844 px; full-page image.
- Priority/gate: P1
- Layout and behavior: Initial types WATER, NAPKINS, ASSISTANCE, BILL; no duplicate open request. BILL enters cashier queue, does not finalize. Extra cutlery/clear table from chat are optional, not initial API types.
- Required states: Requested, claimed, in progress, completed, cancelled, connection lost.

### A07-bill — Consolidated bill and checkout

- Reference: [PNG](screens/A07-bill.png) · [HTML](reference/A07-bill.html)
- Capture viewport: 390 × 844 px; full-page image.
- Priority/gate: P0/G03/G04
- Layout and behavior: Consolidated accepted charges across QR/POS after full access approval. No Pay Now or gateway. Request bill creates one BILL request; settlement only after cashier verification.
- Required states: Bill requested; review; finalized unpaid; settled; restricted access.

### A08-receipt — Guest receipt

- Reference: [PNG](screens/A08-receipt.png) · [HTML](reference/A08-receipt.html)
- Capture viewport: 390 × 844 px; full-page image.
- Priority/gate: P0/G04
- Layout and behavior: Receipt is immutable snapshot. Show before closure under approved access; post-close receipt grant deferred. Browser printing. No real fiscal invoice until G04.
- Required states: Restricted/expired grant; print view; payment pending.

### A09-conflicts — Order and cart conflict states

- Reference: [PNG](screens/A09-conflicts.png) · [HTML](reference/A09-conflicts.html)
- Capture viewport: 390 × 844 px; full-page image.
- Priority/gate: P0
- Layout and behavior: Mutually exclusive specimens. Preserve cart, show actual rejection reason; price change requires explicit review. Unknown outcome read then safe same-key retry. No silent repricing.
- Required states: Price conflict, sold out, rejected, unknown outcome.

## 13B — Waiter experience

**Adaptive Hybrid Workspace.** D15 · Operations mode · phone/task-first and desktop/floor + tasks.

### B01-tasks-mobile — Waiter My Tasks · phone

- Reference: [PNG](screens/B01-tasks-mobile.png) · [HTML](reference/B01-tasks-mobile.html)
- Capture viewport: 390 × 844 px; full-page image.
- Priority/gate: P1
- Layout and behavior: Mobile default: prioritized work, table/source/age visible. Group by order, service and serving; shared assistance distinct. Priority is rules + age, not fabricated AI score.
- Required states: All caught up; overdue; claimed elsewhere; disconnect; role revoked.

### B02-adaptive-desktop — Adaptive waiter workspace · desktop

- Reference: [PNG](screens/B02-adaptive-desktop.png) · [HTML](reference/B02-adaptive-desktop.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P1
- Layout and behavior: Desktop combines floor, tasks and table inspector; one selected context. Actual floor physical state independent from derived phase; alerts separate. No hover-only action.
- Required states: No selected table; floor filters; stale state; mobile task fallback.

### B03-floor-mobile — Live floor · phone

- Reference: [PNG](screens/B03-floor-mobile.png) · [HTML](reference/B03-floor-mobile.html)
- Capture viewport: 390 × 844 px; full-page image.
- Priority/gate: P1
- Layout and behavior: Configured simple grid; capacity and party count, state label + attention icon. Tap tile opens context. Grid must reflow without overflow; accessible list alternative.
- Required states: Available, occupied, cleaning, independent alerts; selected table.

### B04-activate — Open dining session

- Reference: [PNG](screens/B04-activate.png) · [HTML](reference/B04-activate.html)
- Capture viewport: 390 × 844 px; full-page image.
- Priority/gate: P0
- Layout and behavior: Party size and primary waiter. Atomic create; one active session per physical table. Do not ask guest PII.
- Required states: Concurrent activation, capacity validation, already occupied, inactive table.

### B05-inbox — Order confirmation inbox

- Reference: [PNG](screens/B05-inbox.png) · [HTML](reference/B05-inbox.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P0/G03
- Layout and behavior: Review full lines, modifiers, price and routing. Accept atomically or reject with reason. No silent edits. Explicit verification gate before full guest access.
- Required states: Already confirmed, stale quote, sold out, reject reason, unknown outcome.

### B06-pos — Staff POS · desktop

- Reference: [PNG](screens/B06-pos.png) · [HTML](reference/B06-pos.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P0
- Layout and behavior: Persistent table context; catalog left, cart right. No food images needed in POS. Direct staff dispatch P06 is not confirmed; if rejected, use normal acceptance policy.
- Required states: Empty cart, customizations, unavailable, stale quote, closed session.

### B07-pos-mobile — Staff POS · phone

- Reference: [PNG](screens/B07-pos-mobile.png) · [HTML](reference/B07-pos-mobile.html)
- Capture viewport: 390 × 844 px; full-page image.
- Priority/gate: P0/P1
- Layout and behavior: Mobile catalog + contextual cart; review opens sheet or separate view. Keep table locked to active session.
- Required states: Keyboard open, long item names, cart review, session changed.

### B08-serving — Serving queue

- Reference: [PNG](screens/B08-serving.png) · [HTML](reference/B08-serving.html)
- Capture viewport: 390 × 844 px; full-page image.
- Priority/gate: P0
- Layout and behavior: Group by destination table, preserve station. Only authorized waiter marks served; ready is not served.
- Required states: Already served, cancelled line, stale state, empty queue.

### B09-session — Dining session detail and timeline

- Reference: [PNG](screens/B09-session.png) · [HTML](reference/B09-session.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P1
- Layout and behavior: Orders / Service / Bill / Timeline tabs; timeline rendered from actual events. Other tabs shown as reference summary, not extra dashboard filler. Departure separate from settlement.
- Required states: Paid but occupied; cleaning; assigned waiter changed; restricted resource.

### B10-assistance — Shared staff assistance

- Reference: [PNG](screens/B10-assistance.png) · [HTML](reference/B10-assistance.html)
- Capture viewport: 390 × 844 px; full-page image.
- Priority/gate: P1
- Layout and behavior: Claim atomic; task owner differs from table owner. Escalation changes visibility, not automatic reassignment.
- Required states: Already claimed, completed elsewhere, revoked assignment, no requests.

### B11-close-clean — Departure and table cleaning

- Reference: [PNG](screens/B11-close-clean.png) · [HTML](reference/B11-close-clean.html)
- Capture viewport: 390 × 844 px; full-page image.
- Priority/gate: P0
- Layout and behavior: Three successive visual states, not simultaneous. Close only after authorized checks, settlement and departure; then cleaning → available. Abnormal visits gated G05.
- Required states: Unpaid, pending tasks, closed credential, cleaning completion.

## 13C — Kitchen experience

**Hybrid Station Ticket System.** D16 · Operations mode · landscape first.

### C01-kds — Hybrid Station Ticket System · landscape

- Reference: [PNG](screens/C01-kds.png) · [HTML](reference/C01-kds.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P0/P1
- Layout and behavior: Confirmed hybrid: order/table station tickets, independent line actions, distinct modifier lines. Large labels and touch controls; no prices. FIFO + overdue highlight; default assigned station. All-station switch only authorized.
- Required states: Queued, preparing, ready, cancellation notice, disconnected, stale action.

### C02-ticket-mobile — Kitchen ticket · compact device

- Reference: [PNG](screens/C02-ticket-mobile.png) · [HTML](reference/C02-ticket-mobile.html)
- Capture viewport: 390 × 844 px; full-page image.
- Priority/gate: P1
- Layout and behavior: Compact single-column ticket; actions disabled while disconnected. Timer uses backend timestamps and displays last known value while stale.
- Required states: Reconnect snapshot; disabled actions; long instructions; contrast/readability.

### C03-stations — Station overview and workload

- Reference: [PNG](screens/C03-stations.png) · [HTML](reference/C03-stations.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P1
- Layout and behavior: Task counts and configurable threshold only; no measured utilization. Cross-station navigation permission-scoped.
- Required states: No active stations, unassigned user, threshold exceeded, stale data.

### C04-coordination — Cross-station order and ready queue

- Reference: [PNG](screens/C04-coordination.png) · [HTML](reference/C04-coordination.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P1
- Layout and behavior: Separate queue, prep and serving duration; served counts as prepared. Ready queue not a kitchen serve action. Order status derived from eligible lines.
- Required states: Partial readiness, cancellation, no ready dishes, completed history.

### C05-availability — Kitchen manual availability and history

- Reference: [PNG](screens/C05-availability.png) · [HTML](reference/C05-availability.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P0/P1
- Layout and behavior: Availability change authorized, sync menu/POS. No automatic cancellation; no reverse state or post-start cancellation until G05. History preserves records.
- Required states: Permission denied, sold-out conflict, cancellation acknowledgement.

## 13D — Cashier experience

**Adaptive Financial Command Center.** D17 · Operations mode · desktop first.

### D01-cashier-desktop — Adaptive Financial Command Center

- Reference: [PNG](screens/D01-cashier-desktop.png) · [HTML](reference/D01-cashier-desktop.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P0/P1
- Layout and behavior: Desktop queue / inspector / settlement, three panels where width allows. Right pane represents next state, not simultaneous draft and finalized state in production. Actual action is disabled until finalization and verified payment. Tablet 2 panels + drawer; phone sequential.
- Required states: Requested is a BILL service task; Draft / Finalized / Settled; unknown payment outcome.

### D02-settlement-mobile — Settlement · sequential phone

- Reference: [PNG](screens/D02-settlement-mobile.png) · [HTML](reference/D02-settlement-mobile.html)
- Capture viewport: 390 × 844 px; full-page image.
- Priority/gate: P0/G04/G05
- Layout and behavior: Specimen of one sequential step; cashier phone uses its own navigation. Cash tender/change separate; UPI/card reference per policy. No partial/mixed payment.
- Required states: Insufficient cash; stale revision; pending outcome; already settled; external failed.

### D03-bill-review — Bill review and unresolved issues

- Reference: [PNG](screens/D03-bill-review.png) · [HTML](reference/D03-bill-review.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P0/G04/G05
- Layout and behavior: Checkout review locks new orders; BILL task resolved atomically. Pending submissions and unfinished eligible items block finalization. No unapproved discount, void, or correction control.
- Required states: Blocked finalization, authorized reopen, revised bill, zero-total/abandoned exception.

### D04-receipt — Cashier receipt and print view

- Reference: [PNG](screens/D04-receipt.png) · [HTML](reference/D04-receipt.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P0/G04
- Layout and behavior: Immutable receipt snapshot. Demo label until fiscal approval. No editing settled charges. Printer format and actual tax rules not verified.
- Required states: Receipt lookup, print, unavailable receipt.

### D05-transactions — Transaction history

- Reference: [PNG](screens/D05-transactions.png) · [HTML](reference/D05-transactions.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P1
- Layout and behavior: Date/method/table/receipt filters; identity and reference inspection permission scoped. Export only if implemented. All totals from eligible settlements.
- Required states: No results; empty date range; loading; unauthorized export.

### D06-reconciliation — Daily reconciliation · gated extension

- Reference: [PNG](screens/D06-reconciliation.png) · [HTML](reference/D06-reconciliation.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P2/G04/G05
- Layout and behavior: P2 only; not required for first release. No auto write-off. Actual reconciliation policies must precede implementation.
- Required states: Unmatched, unavailable statement, correction pending.

### D07-external-settlement — External UPI / card settlement

- Reference: [PNG](screens/D07-external-settlement.png) · [HTML](reference/D07-external-settlement.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P0/G04/G05
- Layout and behavior: External payment recording, not payment gateway. Explicit verification and revision check, idempotency. Reference policy G04; no card secrets.
- Required states: External failure, unknown response, duplicate settlement, stale revision.

## 13E — Owner experience

**Hybrid Intelligence Workspace.** D18 · Intelligence mode · desktop and remote monitoring.

### E01-overview — Hybrid Intelligence Workspace · desktop

- Reference: [PNG](screens/E01-overview.png) · [HTML](reference/E01-overview.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P1
- Layout and behavior: Hybrid owner home: essential financial and current operational indicators, attention panel, drill-downs. No all-chart dashboard, no unsupported shifts/profit. Historical comparison only if comparable.
- Required states: Zero vs missing, stale snapshot, permission-scoped metrics, no alerts.

### E02-pulse — Restaurant Pulse · exception investigation

- Reference: [PNG](screens/E02-pulse.png) · [HTML](reference/E02-pulse.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P1
- Layout and behavior: Explainable rule evidence, elapsed time, entity, scope and action. Acknowledgement not resolution. Drill-down to authorized entity; no fake cause.
- Required states: All clear, resolved, acknowledged, permission denied, stale, duplicate rule.

### E03-overview-mobile — Owner mobile · urgent visibility

- Reference: [PNG](screens/E03-overview-mobile.png) · [HTML](reference/E03-overview-mobile.html)
- Capture viewport: 390 × 844 px; full-page image.
- Priority/gate: P1
- Layout and behavior: Mobile urgent visibility and concise financial summary; owner-specific navigation drawer in production. No dense desktop charts forced onto phone.
- Required states: Stale, empty, alert detail, long numbers.

### E04-live-floor — Owner live operations and floor

- Reference: [PNG](screens/E04-live-floor.png) · [HTML](reference/E04-live-floor.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P1
- Layout and behavior: Owner shares same floor domain as waiter, broader context and permitted drill-down. This fixture uses 12 tables separately from 24-table overview. Physical status and phase separate.
- Required states: Empty area, inactive tables, live disconnected, multiple dining areas.

### E05-sales — Sales analytics

- Reference: [PNG](screens/E05-sales.png) · [HTML](reference/E05-sales.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P1
- Layout and behavior: Date range, metric definition, units and drill-down records; no profit without costs. Use actual collected amounts, not quoted order value. Chart includes accessible data alternative in production.
- Required states: No data, genuine zero, partial period, stale, permissions.

### E06-menu-analytics — Menu performance intelligence

- Reference: [PNG](screens/E06-menu-analytics.png) · [HTML](reference/E06-menu-analytics.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P1
- Layout and behavior: Rank by chosen measure; document time basis and cancelled quantity exclusions. Distinct gross item sales vs settled collections; no profitability.
- Required states: No sold items, archived items, sold-out duration if data exists.

### E07-occupancy — Occupancy and dining intelligence

- Reference: [PNG](screens/E07-occupancy.png) · [HTML](reference/E07-occupancy.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P1
- Layout and behavior: Heatmap requires complete table history; duration measured from session open/close; explicit denominator. Accessible detail table alternative.
- Required states: Missing history, closed periods, no sessions, genuine zero.

### E08-kitchen-analytics — Kitchen efficiency analytics

- Reference: [PNG](screens/E08-kitchen-analytics.png) · [HTML](reference/E08-kitchen-analytics.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P1
- Layout and behavior: Use common eligible cohort for stacked durations and clearly label sample count. Separate queue/cooking/serving. No invented capacity or causal claim.
- Required states: No completed cohort, outliers, missing timestamp, station inactive.

### E09-service-analytics — Service and staff workload analytics

- Reference: [PNG](screens/E09-service-analytics.png) · [HTML](reference/E09-service-analytics.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P1
- Layout and behavior: Measure request acknowledgement/resolution, escalation and assistance from records. No shift tracking/payroll or employee ranking.
- Required states: No tasks, incomplete timing, scoped staff details.

### E10-briefing — Daily intelligence briefing · optional

- Reference: [PNG](screens/E10-briefing.png) · [HTML](reference/E10-briefing.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P2
- Layout and behavior: P2 deterministic template from measured records, with direct metric provenance. No LLM, causal claim or invented insight.
- Required states: No qualifying data; incomplete business day; missing target.

### E11-day-close — Restaurant Day Close · optional

- Reference: [PNG](screens/E11-day-close.png) · [HTML](reference/E11-day-close.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P2/G04/G05
- Layout and behavior: P2 requires approved exception and reconciliation policy. Auto checks, review blockers, authorized closure only.
- Required states: Unpaid departure, abandoned session, mismatch, manager exception.

### E12-menu-admin — Menu administration

- Reference: [PNG](screens/E12-menu-admin.png) · [HTML](reference/E12-menu-admin.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P0/P1
- Layout and behavior: Catalog table + item editor; category, descriptions, variants/modifiers, verified allergens, photo and station. Manual availability. Do not delete history.
- Required states: Validation, upload failure, stale edit, archive conflict.

### E13-tables-admin — Tables, floor configuration and QR

- Reference: [PNG](screens/E13-tables-admin.png) · [HTML](reference/E13-tables-admin.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P0/P1
- Layout and behavior: Simple grid coordinates, permanent unique QR, printable only when actual link exists. No drag/resize architectural editor in core. Active session cannot be silently removed.
- Required states: Duplicate QR/table label, active session conflict, invalid grid position.

### E14-staff-admin — Staff and permission administration

- Reference: [PNG](screens/E14-staff-admin.png) · [HTML](reference/E14-staff-admin.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P0/P1
- Layout and behavior: Staff identity, role and permission management; station assignment and revocation. No fake role switch or arbitrary access.
- Required states: Disabled account, permission change, last owner protection, scope conflict.

### E15-stations-rules — Kitchen stations and operational rules

- Reference: [PNG](screens/E15-stations-rules.png) · [HTML](reference/E15-stations-rules.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P1
- Layout and behavior: Structured station settings and rule thresholds; permissions and audit. Thresholds not industry benchmarks; no arbitrary code execution.
- Required states: Invalid target, disabled station with assigned items, rule change audit.

### E16-settings-audit — Restaurant profile, financial settings and audit

- Reference: [PNG](screens/E16-settings-audit.png) · [HTML](reference/E16-settings-audit.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P0/P1
- Layout and behavior: Profile branding/hours/timezone, financial settings gated, audit history. Asset licensing/name clearance G07. Scope admin access to authorized users.
- Required states: Validation, unauthorized changes, fiscal gate, no audit rows.

## 13F — Public website

**Connected Hospitality Intelligence.** D19 · Hospitality mode · P2.

### F01-hero — Landing hero and navigation

- Reference: [PNG](screens/F01-hero.png) · [HTML](reference/F01-hero.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P2
- Layout and behavior: Connected Hospitality Intelligence: two-column editorial story and product composition, no generic SaaS gradient or fake traction. Restaurant photo/actual product captures replace illustrations after build. QR bypass, staff login /ops/login.
- Required states: Mobile reflow, real links, reduced motion, loading assets.

### F02-story — Landing · problem and connected journey

- Reference: [PNG](screens/F02-story.png) · [HTML](reference/F02-story.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P2
- Layout and behavior: Sections 03–04: fair fragmented vs connected comparison; seven-step manually controlled product story, no forced scroll. Use actual product captures; do not claim measured outcomes.
- Required states: Keyboard navigation, step change, reduced motion, mobile rail.

### F03-roles-pulse — Landing · role explorer and Restaurant Pulse

- Reference: [PNG](screens/F03-roles-pulse.png) · [HTML](reference/F03-roles-pulse.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P2
- Layout and behavior: Sections 05–06: role rail and preview; deliberate dark editorial Pulse section, clear rule-based language. Do not invent live data on public site.
- Required states: Role switch, mobile selector, contrast on inverse surface.

### F04-engineering-lab-footer — Landing · engineering, Experience Lab, CTA/footer

- Reference: [PNG](screens/F04-engineering-lab-footer.png) · [HTML](reference/F04-engineering-lab-footer.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P2
- Layout and behavior: Sections 07–09: evidence-backed claims, optional isolated lab, real CTA destinations only. Lab P2 after core; hide CTA until available. No fake commercial SaaS claims.
- Required states: Unavailable lab, reduced motion, accessible footer, no live mutation.

### F05-landing-full — Complete landing page · desktop

- Reference: [PNG](screens/F05-landing-full.png) · [HTML](reference/F05-landing-full.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P2
- Layout and behavior: Full nine-section narrative in canonical order. Reference board is long and uses static preview components; implement as semantic route with isolated assets and no staff bundle. Basic landing before optional lab only after P0/P1.
- Required states: Responsive, link integrity, actual captures, motion and loading.

### F06-hero-mobile — Landing hero · phone

- Reference: [PNG](screens/F06-hero-mobile.png) · [HTML](reference/F06-hero-mobile.html)
- Capture viewport: 390 × 844 px; full-page image.
- Priority/gate: P2
- Layout and behavior: Headline and primary CTA first, preview stacked below. Mobile nav drawer must replace hidden links in production; avoid overflow and heavy animation.
- Required states: 320px, 390px, keyboard/menu, image loading.

## 13G — Shared design system

**Modern Hospitality × Operational Precision.** D20 · Shared foundations.

### G00-login — Staff sign-in · shared authentication

- Reference: [PNG](screens/G00-login.png) · [HTML](reference/G00-login.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P0
- Layout and behavior: New supplemental visual default: staff login needed by core; no guest login or open registration. No mock role bypass. Use actual auth contract and approved role redirect.
- Required states: Invalid credentials, submitting, disabled account, revoked session, no access.

### G01-foundations — Design tokens, typography and spacing

- Reference: [PNG](screens/G01-foundations.png) · [HTML](reference/G01-foundations.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P0/P1
- Layout and behavior: Canonical values from blueprint/DESIGN_TOKENS.css. Reference uses installed fallback fonts; Manrope and Playfair Display runtime/asset validation pending. Terracotta decorative only. No component-local hex in production except documented assets.
- Required states: Contrast, font fallback, zoom, long text.

### G02-components — Shared components and domain patterns

- Reference: [PNG](screens/G02-components.png) · [HTML](reference/G02-components.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P0/P1
- Layout and behavior: Reference components are static; use real accessible primitives (Radix/selectively adapted shadcn) and Lucide, not copied nonsemantic HTML. Domain state mapping centralized; server decides actions.
- Required states: Focus, hover, disabled, busy, validation, permissions.

### G03-states — Loading, empty, error, disconnected and denied

- Reference: [PNG](screens/G03-states.png) · [HTML](reference/G03-states.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P0/P1
- Layout and behavior: State specimens apply to every relevant view; retain prior data during background refetch. Unknown mutation outcome requires read/retry, not false failure/success. No fake control functionality.
- Required states: All six states; keyboard focus return; reduced motion.

### G04-responsive — Responsive workspace composition · tablet

- Reference: [PNG](screens/G04-responsive.png) · [HTML](reference/G04-responsive.html)
- Capture viewport: 960 × 768 px; full-page image.
- Priority/gate: P1
- Layout and behavior: Tablet example at 960×768 with compact rail. At phone use B01 task-first; desktop B02 multi-panel. Layout based on available width, not scaled screenshots.
- Required states: 320/360/390/768/1024/1280/1440/1920, text zoom, safe area.

## 13H — Final verification

**Scope, consistency and cross-role flow.** Planning review · runtime tests pending.

### H01-review — Design verification and release gates

- Reference: [PNG](screens/H01-review.png) · [HTML](reference/H01-review.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: M0
- Layout and behavior: Review reconciles chat concepts to v0.2. No production-ready claim. M0 must resolve relevant gates; M1 foundation only after explicit authorization.
- Required states: Runtime QA not run; actual restaurant validation not run.

### H02-flow — End-to-end cross-role flow map

- Reference: [PNG](screens/H02-flow.png) · [HTML](reference/H02-flow.html)
- Capture viewport: 1440 × 900 px; full-page image.
- Priority/gate: P0/M0
- Layout and behavior: Trace every UI command to the authorized backend action and all affected role updates. Preserve independent states. Use API_CONTRACTS and TRD rather than inventing endpoints.
- Required states: Cross-device recovery and authorization tests pending.
